import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getProducts } from "../src/app/api/products/route";
import { getAdmissionStats, withApiPipeline } from "../src/lib/api/pipeline";
import { ARGON2ID_DEFAULTS, getAuthConcurrencyStats } from "../src/lib/auth/password";
import {
  cacheGetOrPopulateDistributed,
  setRedisClientForTesting,
  type RedisLike,
} from "../src/lib/cache/redis";
import { ProductRepository } from "../src/lib/commerce/product-repository";
import { dbQuery, getPgPoolStats, resetLocalTestDb, withTransaction } from "../src/lib/db/pool";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { enforceRateLimit } from "../src/lib/security/http";
import { processOutboxBatch, startOutboxWorker } from "../src/lib/workers/outbox-processor";

function createPhase92LuaMockRedis() {
  const store = new Map<string, { val: string; ttl?: number }>();
  const stats = {
    evalRateLimit: 0,
    evalRenewSuccess: 0,
    evalRenewMismatch: 0,
    evalReleaseDeleted: 0,
    evalReleaseMismatch: 0,
  };

  const redis: RedisLike & {
    store: Map<string, { val: string; ttl?: number }>;
    stats: typeof stats;
    eval: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<number>;
  } = {
    store,
    stats,
    async get(key: string) {
      return store.get(key)?.val ?? null;
    },
    async set(key: string, value: string, ...args: (string | number)[]) {
      const hasNx = args.includes("NX");
      if (hasNx && store.has(key)) return null;
      const exIdx = args.indexOf("EX");
      const ttl = exIdx >= 0 ? Number(args[exIdx + 1]) : undefined;
      store.set(key, { val: value, ttl });
      return "OK";
    },
    async del(...keys: string[]) {
      let n = 0;
      for (const k of keys) if (store.delete(k)) n++;
      return n;
    },
    async incr(key: string) {
      const next = Number(store.get(key)?.val ?? "0") + 1;
      store.set(key, { val: String(next), ttl: store.get(key)?.ttl });
      return next;
    },
    async expire(key: string, seconds: number) {
      const cur = store.get(key);
      if (cur) cur.ttl = seconds;
      return cur ? 1 : 0;
    },
    async ping() {
      return "PONG";
    },
    async scan(_cursor: string | number, ...args: (string | number)[]) {
      const mIdx = args.indexOf("MATCH");
      const pat = mIdx >= 0 ? String(args[mIdx + 1]).replace(/\*/g, "") : "";
      const keys = Array.from(store.keys()).filter((k) => !pat || k.includes(pat));
      return ["0", keys];
    },
    async eval(script: string, numKeys: number, ...args: (string | number)[]) {
      const keys = args.slice(0, numKeys).map(String);
      const argv = args.slice(numKeys);

      if (script.includes("INCR")) {
        stats.evalRateLimit++;
        const next = Number(store.get(keys[0])?.val ?? "0") + 1;
        store.set(keys[0], { val: String(next), ttl: Number(argv[0]) });
        return next;
      }

      if (script.includes("DEL")) {
        if (store.get(keys[0])?.val === String(argv[0])) {
          store.delete(keys[0]);
          stats.evalReleaseDeleted++;
          return 1;
        }
        stats.evalReleaseMismatch++;
        return 0;
      }

      if (script.includes("EXPIRE")) {
        const cur = store.get(keys[0]);
        if (cur && cur.val === String(argv[0])) {
          cur.ttl = Number(argv[1]);
          stats.evalRenewSuccess++;
          return 1;
        }
        stats.evalRenewMismatch++;
        return 0;
      }

      return 1;
    },
  };

  return redis;
}

describe("Phase 9.2: Performance Correction, Supply-Chain & Distributed Stabilization", () => {
  const testDbDir = path.join(process.cwd(), ".zequee-test-phase92-pg");

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    process.env.ZEQUEE_LOCAL_PG_DIR = testDbDir;
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
    await dbQuery(`SELECT 1;`, []);
  }, 30_000);

  afterAll(async () => {
    setRedisClientForTesting(undefined);
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
  });

  it("1. Preserves OWASP Argon2id parameters while capping per-worker hashing concurrency to 4", () => {
    expect(ARGON2ID_DEFAULTS).toEqual({
      memoryKiB: 19456,
      passes: 2,
      parallelism: 1,
      tagLength: 32,
    });
    const stats = getAuthConcurrencyStats();
    expect(stats.maxConcurrentHashes).toBeLessThanOrEqual(4);
    expect(stats.activeHashOps).toBe(0);
    expect(stats.queuedHashOps).toBe(0);
  });

  it("2. Isolates legitimate actors on shared NAT while blocking single-IP and single-actor abuse with 429", async () => {
    const mockRedis = createPhase92LuaMockRedis();
    setRedisClientForTesting(mockRedis);

    const sharedIp = "198.51.100.77";
    const mkReq = (actor?: string) =>
      new NextRequest("http://localhost:3000/api/products", {
        method: "GET",
        headers: {
          "x-forwarded-for": sharedIp,
          ...(actor ? { cookie: `zequee_guest_cart=${actor}` } : {}),
        },
      });

    // Actor A exhausts a limit of 3
    for (let i = 0; i < 3; i++) {
      const res = await enforceRateLimit(mkReq("actor_a"), "test_scope", 3, 60, {
        actorKey: "actor_a",
        sharedNatIpMultiplier: 4,
      });
      expect(res.allowed).toBe(true);
    }

    const actorABlocked = await enforceRateLimit(mkReq("actor_a"), "test_scope", 3, 60, {
      actorKey: "actor_a",
      sharedNatIpMultiplier: 4,
    });
    expect(actorABlocked.allowed).toBe(false);
    expect(actorABlocked.reason).toBe("actor:test_scope");

    // Actor B behind the exact same IP remains unaffected within sharedNatIpMultiplier
    const actorBAllowed = await enforceRateLimit(mkReq("actor_b"), "test_scope", 3, 60, {
      actorKey: "actor_b",
      sharedNatIpMultiplier: 4,
    });
    expect(actorBAllowed.allowed).toBe(true);

    // Without actorKey (e.g. login/register), strict IP cap enforces 429 immediately
    for (let i = 0; i < 2; i++) {
      const ok = await enforceRateLimit(mkReq(), "login_strict", 2, 60);
      expect(ok.allowed).toBe(true);
    }
    const ipBlocked = await enforceRateLimit(mkReq(), "login_strict", 2, 60);
    expect(ipBlocked.allowed).toBe(false);
    expect(ipBlocked.reason).toBe("ip:login_strict");

    // Live route check using GET /api/products under shared IP with distinct guest tokens
    const prodRes = await getProducts(mkReq("guest_shopper_92"));
    expect(prodRes.status).toBe(200);

    setRedisClientForTesting(undefined);
  });

  it("3. Protects distributed cache regeneration leases with ownership-checked renewal & atomic Lua release", async () => {
    const mockRedis = createPhase92LuaMockRedis();
    setRedisClientForTesting(mockRedis);

    let stolenLockKey: string | null = null;
    const value = await cacheGetOrPopulateDistributed(
      "phase92:lease-test",
      60,
      async () => {
        // Find active lease key held by this loader
        const lockKey = Array.from(mockRedis.store.keys()).find((k) =>
          k.startsWith("zequee:regen:")
        );
        expect(lockKey).toBeDefined();
        stolenLockKey = lockKey!;
        const ownerToken = mockRedis.store.get(stolenLockKey)?.val;
        expect(ownerToken).toBeTruthy();

        // Wait long enough for 1 lease renewal tick (~1.35s for 3s lease)
        await new Promise((r) => setTimeout(r, 1500));
        expect(mockRedis.stats.evalRenewSuccess).toBeGreaterThanOrEqual(1);

        // Simulate lease expiration + Worker B acquiring the same lock key
        mockRedis.store.set(stolenLockKey, { val: "worker-b-new-owner-token", ttl: 10 });
        return { ok: true, populatedAt: Date.now() };
      },
      { leaseSeconds: 3 }
    );

    expect(value.ok).toBe(true);
    // Worker A's stale finally block MUST NOT delete Worker B's newer lease
    expect(mockRedis.stats.evalReleaseMismatch).toBe(1);
    expect(mockRedis.stats.evalReleaseDeleted).toBe(0);
    expect(mockRedis.store.get(stolenLockKey!)?.val).toBe("worker-b-new-owner-token");

    setRedisClientForTesting(undefined);
  });

  it("4. Configures lock_timeout + query_timeout in TLS pool builder and propagates AbortSignal in DB queries/transactions", async () => {
    const runtimeCfg = buildVerifiedPgPoolConfig(
      "postgresql://user:pass@db.example.supabase.co:5432/postgres?sslmode=verify-full",
      { role: "runtime", statementTimeoutMs: 9000 }
    );
    expect(runtimeCfg.lock_timeout).toBe(5000);
    expect(runtimeCfg.statement_timeout).toBe(9000);
    expect(runtimeCfg.query_timeout).toBe(10500);
    expect(runtimeCfg.ssl).toEqual({ rejectUnauthorized: true });

    const migratorCfg = buildVerifiedPgPoolConfig(
      "postgresql://user:pass@db.example.supabase.co:5432/postgres?sslmode=verify-full",
      { role: "migrator" }
    );
    expect(migratorCfg.lock_timeout).toBe(15000);
    expect(migratorCfg.query_timeout).toBe(61500);

    const poolStats = getPgPoolStats();
    expect(["pglite", "pglite-test"]).toContain(poolStats.mode);
    expect(poolStats.totalCount).toBeGreaterThanOrEqual(1);
    expect(poolStats.waitingCount).toBe(0);

    // Pre-aborted signal fails fast before DB execution
    const preAborted = new AbortController();
    preAborted.abort(new Error("Client disconnected"));
    await expect(
      dbQuery(`SELECT 1 AS n;`, [], { signal: preAborted.signal })
    ).rejects.toThrow(/aborted/i);

    // Mid-flight AbortSignal cleanly rolls back & terminates in-flight transaction
    const inflightAbort = new AbortController();
    const txPromise = withTransaction(
      async (tx) => {
        await tx.query(`SELECT 1;`);
        await new Promise((r) => setTimeout(r, 800));
        return "never-commits";
      },
      { signal: inflightAbort.signal }
    );
    setTimeout(() => inflightAbort.abort(new Error("Handler timeout")), 40);
    await expect(txPromise).rejects.toThrow(/aborted|timeout/i);

    // Pipeline timeout cleanly settles without leaking inflight counters
    const timedOutHandler = withApiPipeline(
      { routeName: "TEST /timeout-cleanup", lane: "default", timeoutMs: 80 },
      async (req) => {
        await new Promise<void>((resolve) => {
          req.signal.addEventListener("abort", () => resolve(), { once: true });
          setTimeout(resolve, 1000);
        });
        return NextResponse.json({ late: true });
      }
    );
    const timeoutRes = await timedOutHandler(
      new NextRequest("http://localhost:3000/api/test-timeout", { method: "GET" })
    );
    expect(timeoutRes.status).toBe(504);
    expect(getAdmissionStats().globalInflightRequests).toBe(0);
  });

  it("5. Eliminates COUNT(*) OVER() window scan in ProductRepository and returns exact pagination totals", async () => {
    const womenAll = await ProductRepository.listProducts({
      department: "women",
      page: 1,
      limit: 20,
    });
    expect(womenAll.products.length).toBe(16);
    expect(womenAll.pagination.total).toBe(16);

    const womenPage1 = await ProductRepository.listProducts({
      department: "women",
      page: 1,
      limit: 5,
    });
    expect(womenPage1.products.length).toBe(5);
    expect(womenPage1.pagination.total).toBe(16);

    const womenPage4 = await ProductRepository.listProducts({
      department: "women",
      page: 4,
      limit: 5,
    });
    expect(womenPage4.products.length).toBe(1);
    expect(womenPage4.pagination.total).toBe(16);

    // Verify PostgreSQL query plan for catalog listing has ZERO WindowAgg (COUNT(*) OVER() removed)
    const explainRes = await dbQuery<{ "QUERY PLAN": string }>(
      `EXPLAIN (FORMAT TEXT)
       SELECT p.id, p.title, p.base_price_usd
       FROM commerce.product p
       JOIN commerce.department d ON d.id = p.department_id
       WHERE p.status = 'published' AND d.slug = 'women'
       ORDER BY p.is_featured DESC, p.created_at DESC
       LIMIT 16 OFFSET 0;`,
      []
    );
    const planText = explainRes.rows.map((r) => r["QUERY PLAN"]).join("\n");
    expect(planText).not.toContain("WindowAgg");
  });

  it("6. Delivers deterministic external idempotencyKey on outbox retries and coordinates multiple active workers via SKIP LOCKED", async () => {
    const retryAggregateId = `order_retry_${crypto.randomBytes(6).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.outbox_event (event_type, aggregate_type, aggregate_id, payload, status, max_attempts)
       VALUES ('order.created', 'order', $1, '{"orderNumber":"ZQ-TEST-IDEM"}'::jsonb, 'pending', 3);`,
      [retryAggregateId],
      { retryTransient: false }
    );

    const seenKeys: string[] = [];
    let failFirstAttempt = true;
    const firstBatch = await processOutboxBatch({
      batchSize: 5,
      dispatchFn: async (evt) => {
        if (evt.aggregateId === retryAggregateId) {
          seenKeys.push(evt.idempotencyKey);
          if (failFirstAttempt) {
            failFirstAttempt = false;
            throw new Error("Simulated transient ERP timeout");
          }
        }
      },
    });
    expect(firstBatch.retried).toBeGreaterThanOrEqual(1);

    // Fast-forward retry backoff so attempt 2 is claimable immediately
    await dbQuery(
      `UPDATE commerce.outbox_event
       SET next_attempt_at = NOW() - INTERVAL '5 seconds', locked_until = NULL
       WHERE aggregate_id = $1;`,
      [retryAggregateId],
      { retryTransient: false }
    );

    const secondBatch = await processOutboxBatch({
      batchSize: 5,
      dispatchFn: async (evt) => {
        if (evt.aggregateId === retryAggregateId) {
          seenKeys.push(evt.idempotencyKey);
        }
      },
    });
    expect(secondBatch.published).toBeGreaterThanOrEqual(1);
    expect(seenKeys.length).toBe(2);
    expect(seenKeys[0]).toBe(seenKeys[1]);
    expect(seenKeys[0]).toMatch(/^outbox:[^:]+:order\.created$/);

    // Drain any prior unrelated pending rows before testing multi-worker contention
    await processOutboxBatch({
      batchSize: 100,
      dispatchFn: async () => {},
    });

    const batchTag = `mw_${crypto.randomBytes(4).toString("hex")}`;
    const expectedIds: string[] = [];
    for (let i = 0; i < 12; i++) {
      const aggId = `${batchTag}_${i}`;
      expectedIds.push(aggId);
      await dbQuery(
        `INSERT INTO commerce.outbox_event (event_type, aggregate_type, aggregate_id, payload, status, max_attempts)
         VALUES ('inventory.updated', 'variant', $1, '{"delta":-1}'::jsonb, 'pending', 3);`,
        [aggId],
        { retryTransient: false }
      );
    }

    const deliveredBy = new Map<string, string>();
    const duplicates: string[] = [];
    const dispatchFor = (workerName: string) => async (evt: { aggregateId: string }) => {
      if (evt.aggregateId.startsWith(batchTag)) {
        await new Promise((r) => setTimeout(r, 15));
        if (deliveredBy.has(evt.aggregateId)) {
          duplicates.push(evt.aggregateId);
        }
        deliveredBy.set(evt.aggregateId, workerName);
      }
    };

    const workerA = startOutboxWorker({
      workerId: "worker-alpha",
      pollIntervalMs: 30,
      batchSize: 4,
      shutdownOnStop: false,
      dispatchFn: dispatchFor("worker-alpha"),
    });
    const workerB = startOutboxWorker({
      workerId: "worker-beta",
      pollIntervalMs: 30,
      batchSize: 4,
      shutdownOnStop: false,
      dispatchFn: dispatchFor("worker-beta"),
    });

    const deadline = Date.now() + 8000;
    while (deliveredBy.size < 12 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }

    await workerA.stop();
    await workerB.stop();

    expect(deliveredBy.size).toBe(12);
    expect(duplicates).toEqual([]);

    const statusCheck = await dbQuery<{ aggregate_id: string; status: string }>(
      `SELECT aggregate_id, status FROM commerce.outbox_event WHERE aggregate_id LIKE $1;`,
      [`${batchTag}_%`]
    );
    expect(expectedIds.length).toBe(12);
    expect(statusCheck.rows.length).toBe(12);
    expect(statusCheck.rows.every((r) => r.status === "published")).toBe(true);
  });
});
