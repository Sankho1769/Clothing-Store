import crypto from "crypto";
import { dbQuery, shutdownDatabasePools, withTransaction } from "@/lib/db/pool";
import { dispatchOutboxDomainEvent } from "@/lib/notifications/email";
import { shutdownRedisClient } from "@/lib/cache/redis";
import { logStructured } from "@/lib/observability/logger";

/**
 * ============================================================================
 * ZEQUEE — DURABLE TRANSACTIONAL OUTBOX & EXPIRATION WORKER
 * - Claims pending/expired-lease rows with FOR UPDATE SKIP LOCKED
 * - Enforces cryptographic `lease_token` fencing on every update so stalled
 *   workers whose lease expired can NEVER overwrite a newer worker's result
 * - Supports explicit lease renewal (`renewOutboxLease`), exponential backoff
 *   retries, `dead_letter` transitions, and managed polling worker lifecycle
 * ============================================================================
 */

export interface OutboxBatchResult {
  claimed: number;
  published: number;
  retried: number;
  deadLettered: number;
  fencedOut: number;
}

export interface ClaimedOutboxEvent {
  id: string;
  eventType: string;
  aggregateId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  leaseToken: string;
}

export async function renewOutboxLease(
  eventId: string,
  leaseToken: string,
  extendSeconds = 60
): Promise<boolean> {
  const res = await dbQuery<{ id: string }>(
    `UPDATE commerce.outbox_event
     SET locked_until = NOW() + ($3 || ' seconds')::INTERVAL
     WHERE id = $1
       AND status = 'processing'
       AND lease_token = $2
     RETURNING id;`,
    [eventId, leaseToken, extendSeconds],
    { retryTransient: false, role: "worker" }
  );
  return res.rows.length > 0;
}

export async function processOutboxBatch(
  options: {
    batchSize?: number;
    workerId?: string;
    leaseSeconds?: number;
    dispatchFn?: (event: ClaimedOutboxEvent) => Promise<void>;
  } = {}
): Promise<OutboxBatchResult> {
  const batchSize = Math.min(100, Math.max(1, options.batchSize ?? 25));
  const workerId =
    options.workerId ?? `worker_${process.pid}_${crypto.randomBytes(4).toString("hex")}`;
  const leaseSeconds = Math.max(5, options.leaseSeconds ?? 60);
  const claimLeaseToken = `lease_${crypto.randomBytes(12).toString("hex")}`;

  const claimedRows = await withTransaction(async (tx) => {
    const res = await tx.query<{
      id: string;
      aggregate_id: string;
      event_type: string;
      payload: Record<string, unknown>;
      attempts: number;
      max_attempts: number;
    }>(
      `SELECT id, aggregate_id, event_type, payload, attempts, max_attempts
       FROM commerce.outbox_event
       WHERE status IN ('pending', 'processing')
         AND next_attempt_at <= NOW()
         AND (locked_until IS NULL OR locked_until < NOW())
       ORDER BY created_at ASC
       LIMIT $1
       FOR UPDATE SKIP LOCKED;`,
      [batchSize]
    );

    if (res.rows.length > 0) {
      const ids = res.rows.map((r) => r.id);
      await tx.query(
        `UPDATE commerce.outbox_event
         SET status = 'processing',
             locked_until = NOW() + ($2 || ' seconds')::INTERVAL,
             lease_token = $3,
             locked_by = $4
         WHERE id = ANY($1::uuid[]);`,
        [ids, leaseSeconds, claimLeaseToken, workerId]
      );
    }

    return res.rows;
  }, { role: "worker" });

  let published = 0;
  let retried = 0;
  let deadLettered = 0;
  let fencedOut = 0;

  for (const evt of claimedRows) {
    try {
      const claimEvt: ClaimedOutboxEvent = {
        id: evt.id,
        aggregateId: evt.aggregate_id,
        eventType: evt.event_type,
        idempotencyKey: `outbox:${evt.id}:${evt.event_type}`,
        payload: evt.payload,
        leaseToken: claimLeaseToken,
      };
      if (options.dispatchFn) {
        await options.dispatchFn(claimEvt);
      } else {
        await dispatchOutboxDomainEvent(claimEvt);
      }

      // Fenced UPDATE: only succeeds if this worker still holds active claimLeaseToken
      const ackRes = await dbQuery<{ id: string }>(
        `UPDATE commerce.outbox_event
         SET status = 'published',
             published_at = NOW(),
             locked_until = NULL,
             lease_token = NULL,
             locked_by = NULL,
             last_error = NULL
         WHERE id = $1
           AND status = 'processing'
           AND lease_token = $2
         RETURNING id;`,
        [evt.id, claimLeaseToken],
        { retryTransient: false, role: "worker" }
      );

      if (ackRes.rows.length > 0) {
        published++;
      } else {
        fencedOut++;
        logStructured("warn", "outbox_lease_fenced_ack", {
          eventId: evt.id,
          workerId,
        });
      }
    } catch (err) {
      const nextAttempt = Number(evt.attempts) + 1;
      const errMsg = err instanceof Error ? err.message.slice(0, 300) : "Dispatch failure";

      if (nextAttempt >= Number(evt.max_attempts)) {
        const dlqRes = await dbQuery<{ id: string }>(
          `UPDATE commerce.outbox_event
           SET status = 'dead_letter',
               attempts = $2,
               locked_until = NULL,
               lease_token = NULL,
               locked_by = NULL,
               last_error = $3
           WHERE id = $1
             AND status = 'processing'
             AND lease_token = $4
           RETURNING id;`,
          [evt.id, nextAttempt, errMsg, claimLeaseToken],
          { retryTransient: false, role: "worker" }
        );
        if (dlqRes.rows.length > 0) {
          deadLettered++;
          logStructured("error", "outbox_event_dead_letter", {
            eventId: evt.id,
            eventType: evt.event_type,
            attempts: nextAttempt,
          });
        } else {
          fencedOut++;
        }
      } else {
        const backoffSeconds = Math.min(3600, Math.pow(2, nextAttempt) * 10);
        const retryRes = await dbQuery<{ id: string }>(
          `UPDATE commerce.outbox_event
           SET status = 'pending',
               attempts = $2,
               locked_until = NULL,
               lease_token = NULL,
               locked_by = NULL,
               next_attempt_at = NOW() + ($3 || ' seconds')::INTERVAL,
               last_error = $4
           WHERE id = $1
             AND status = 'processing'
             AND lease_token = $5
           RETURNING id;`,
          [evt.id, nextAttempt, backoffSeconds, errMsg, claimLeaseToken],
          { retryTransient: false, role: "worker" }
        );
        if (retryRes.rows.length > 0) {
          retried++;
        } else {
          fencedOut++;
        }
      }
    }
  }

  return {
    claimed: claimedRows.length,
    published,
    retried,
    deadLettered,
    fencedOut,
  };
}

export async function runExpiredReservationSweep(): Promise<number> {
  const res = await dbQuery<{ released: number }>(
    `SELECT commerce.release_expired_reservations() AS released;`,
    [],
    { retryTransient: false, role: "worker" }
  );
  return Number(res.rows[0]?.released ?? 0);
}

/**
 * Cancels unpaid 'pending_payment' orders older than `olderThanMinutes` (default 30m)
 * and restores committed stock once via restore_order_inventory_atomic (SEC-013).
 */
export async function runExpiredPendingOrdersSweep(
  olderThanMinutes = 30,
  maxBatches = 5
): Promise<number> {
  const minutes = Math.min(10080, Math.max(1, Math.floor(olderThanMinutes)));
  const safeBatches = Math.min(20, Math.max(1, Math.floor(maxBatches)));
  let totalExpired = 0;

  for (let i = 0; i < safeBatches; i++) {
    const res = await dbQuery<{ expired: number }>(
      `SELECT commerce.expire_unpaid_pending_orders($1) AS expired;`,
      [minutes],
      { retryTransient: false, role: "worker" }
    );
    const expired = Number(res.rows[0]?.expired ?? 0);
    totalExpired += expired;
    if (expired < 50) {
      break;
    }
  }

  return totalExpired;
}

/**
 * Hard SLA sweeper so unresolved gateway intents (provider_intent_id IS NOT NULL)
 * older than `olderThanMinutes` (default 120m) cannot lock inventory indefinitely.
 * Transitions payment_record to 'void_pending' or 'reconciliation_required' and emits durable outbox events.
 */
export async function runExpiredUnresolvedOrdersSweep(
  olderThanMinutes = 120,
  maxBatches = 5
): Promise<number> {
  const minutes = Math.min(20160, Math.max(5, Math.floor(olderThanMinutes)));
  const safeBatches = Math.min(20, Math.max(1, Math.floor(maxBatches)));
  let totalReconciled = 0;

  for (let i = 0; i < safeBatches; i++) {
    const res = await dbQuery<{ expired: number }>(
      `SELECT commerce.expire_stale_unresolved_orders($1) AS expired;`,
      [minutes],
      { retryTransient: false, role: "worker" }
    );
    const expired = Number(res.rows[0]?.expired ?? 0);
    totalReconciled += expired;
    if (expired < 50) {
      break;
    }
  }

  return totalReconciled;
}

export interface ManagedOutboxWorker {
  workerId: string;
  stop: () => Promise<void>;
  getStats: () => { cycles: number; totalPublished: number; totalSwept: number };
}

/**
 * Operational background polling worker runner supporting graceful stop & drain.
 */
export function startOutboxWorker(
  options: {
    workerId?: string;
    pollIntervalMs?: number;
    batchSize?: number;
    shutdownOnStop?: boolean;
    dispatchFn?: (event: ClaimedOutboxEvent) => Promise<void>;
  } = {}
): ManagedOutboxWorker {
  const workerId =
    options.workerId ?? `worker_${process.pid}_${crypto.randomBytes(4).toString("hex")}`;
  const pollIntervalMs = Math.max(30, options.pollIntervalMs ?? 2000);
  const shutdownOnStop = options.shutdownOnStop !== false;
  let stopped = false;
  let runningCycle: Promise<void> | null = null;
  let timer: NodeJS.Timeout | undefined;
  let cycles = 0;
  let totalPublished = 0;
  let totalSwept = 0;

  const tick = async () => {
    if (stopped) return;
    runningCycle = (async () => {
      try {
        cycles++;
        const batch = await processOutboxBatch({
          workerId,
          batchSize: options.batchSize ?? 25,
          dispatchFn: options.dispatchFn,
        });
        totalPublished += batch.published;
        totalSwept += await runExpiredReservationSweep();
        totalSwept += await runExpiredPendingOrdersSweep(
          Number(process.env.UNPAID_ORDER_TIMEOUT_MINUTES || 30)
        );
        totalSwept += await runExpiredUnresolvedOrdersSweep(
          Number(process.env.UNRESOLVED_ORDER_TIMEOUT_MINUTES || 120)
        );
      } catch (err) {
        logStructured("error", "outbox_worker_cycle_failed", {
          workerId,
          error: err instanceof Error ? err.message : "Unknown worker error",
        });
      } finally {
        runningCycle = null;
        if (!stopped) {
          timer = setTimeout(tick, pollIntervalMs);
        }
      }
    })();
    await runningCycle;
  };

  timer = setTimeout(tick, 10);

  return {
    workerId,
    getStats: () => ({ cycles, totalPublished, totalSwept }),
    stop: async () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (runningCycle) {
        await runningCycle.catch(() => {});
      }
      if (shutdownOnStop) {
        await shutdownRedisClient().catch(() => {});
        await shutdownDatabasePools().catch(() => {});
      }
    },
  };
}
