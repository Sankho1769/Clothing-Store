import { dbQuery, withTransaction } from "@/lib/db/pool";
import { invalidateCatalogCache } from "@/lib/cache/redis";
import { logStructured } from "@/lib/observability/logger";

/**
 * ============================================================================
 * ZEQUEE — DURABLE TRANSACTIONAL OUTBOX & EXPIRATION WORKER
 * - Processes commerce.outbox_event rows with FOR UPDATE SKIP LOCKED
 * - Enforces bounded batches, exponential backoff retries, and dead-lettering
 * - Releases expired checkout inventory holds safely
 * ============================================================================
 */

export interface OutboxBatchResult {
  claimed: number;
  published: number;
  retried: number;
  deadLettered: number;
}

export async function processOutboxBatch(
  options: {
    batchSize?: number;
    dispatchFn?: (event: { id: string; eventType: string; payload: Record<string, unknown> }) => Promise<void>;
  } = {}
): Promise<OutboxBatchResult> {
  const batchSize = Math.min(100, Math.max(1, options.batchSize ?? 25));

  const claimedRows = await withTransaction(async (tx) => {
    const res = await tx.query<{
      id: string;
      event_type: string;
      payload: Record<string, unknown>;
      attempts: number;
      max_attempts: number;
    }>(
      `SELECT id, event_type, payload, attempts, max_attempts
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
             locked_until = NOW() + INTERVAL '60 seconds'
         WHERE id = ANY($1::uuid[]);`,
        [ids]
      );
    }

    return res.rows;
  });

  let published = 0;
  let retried = 0;
  let deadLettered = 0;

  for (const evt of claimedRows) {
    try {
      if (options.dispatchFn) {
        await options.dispatchFn({
          id: evt.id,
          eventType: evt.event_type,
          payload: evt.payload,
        });
      } else if (evt.event_type === "CATALOGUE_UPDATED") {
        await invalidateCatalogCache();
      }

      await dbQuery(
        `UPDATE commerce.outbox_event
         SET status = 'published',
             published_at = NOW(),
             locked_until = NULL,
             last_error = NULL
         WHERE id = $1;`,
        [evt.id],
        { retryTransient: false }
      );
      published++;
    } catch (err) {
      const nextAttempt = Number(evt.attempts) + 1;
      const errMsg = err instanceof Error ? err.message.slice(0, 300) : "Dispatch failure";

      if (nextAttempt >= Number(evt.max_attempts)) {
        await dbQuery(
          `UPDATE commerce.outbox_event
           SET status = 'dead_letter',
               attempts = $2,
               locked_until = NULL,
               last_error = $3
           WHERE id = $1;`,
          [evt.id, nextAttempt, errMsg],
          { retryTransient: false }
        );
        deadLettered++;
        logStructured("error", "outbox_event_dead_letter", {
          eventId: evt.id,
          eventType: evt.event_type,
          attempts: nextAttempt,
        });
      } else {
        const backoffSeconds = Math.min(3600, Math.pow(2, nextAttempt) * 10);
        await dbQuery(
          `UPDATE commerce.outbox_event
           SET status = 'pending',
               attempts = $2,
               locked_until = NULL,
               next_attempt_at = NOW() + ($3 || ' seconds')::INTERVAL,
               last_error = $4
           WHERE id = $1;`,
          [evt.id, nextAttempt, backoffSeconds, errMsg],
          { retryTransient: false }
        );
        retried++;
      }
    }
  }

  return {
    claimed: claimedRows.length,
    published,
    retried,
    deadLettered,
  };
}

export async function runExpiredReservationSweep(): Promise<number> {
  const res = await dbQuery<{ released: number }>(
    `SELECT commerce.release_expired_reservations() AS released;`,
    [],
    { retryTransient: false }
  );
  return Number(res.rows[0]?.released ?? 0);
}
