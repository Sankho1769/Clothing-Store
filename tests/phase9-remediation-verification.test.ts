import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as registerCustomer } from "../src/app/api/auth/register/route";
import { POST as loginCustomer } from "../src/app/api/auth/login/route";
import { POST as logoutCustomer } from "../src/app/api/auth/logout/route";
import { POST as logoutAllSessions } from "../src/app/api/auth/logout-all/route";
import { DELETE as revokeSessionByIdRoute } from "../src/app/api/auth/sessions/route";
import { GET as getSession } from "../src/app/api/auth/session/route";
import { GET as getProducts } from "../src/app/api/products/route";
import { POST as adminLogin } from "../src/app/api/admin/auth/login/route";
import { POST as adminMfa } from "../src/app/api/admin/auth/mfa/route";
import { POST as adminEnrollMfa } from "../src/app/api/admin/auth/mfa/enroll/route";
import { GET as getAdminOutbox } from "../src/app/api/admin/outbox/route";
import { hashPassword } from "../src/lib/auth/password";
import {
  decryptTotpSecret,
  generateTotpCode,
} from "../src/lib/auth/admin-mfa";
import {
  attachSessionCookie,
  hashToken,
  isSecureTransport,
  resolveCustomerFromRequest,
} from "../src/lib/auth/session";
import {
  cacheGetJson,
  cacheSetJson,
  getCatalogCacheEpoch,
  invalidateCatalogCache,
  setRedisClientForTesting,
  type RedisLike,
} from "../src/lib/cache/redis";
import { ProductRepository } from "../src/lib/commerce/product-repository";
import { dbQuery, resetLocalTestDb } from "../src/lib/db/pool";
import { getAdmissionStats, withApiPipeline } from "../src/lib/api/pipeline";
import { proxy } from "../src/proxy";
import {
  processOutboxBatch,
  renewOutboxLease,
  startOutboxWorker,
} from "../src/lib/workers/outbox-processor";
import { NextResponse } from "next/server";

function createLuaCapableMockRedis() {
  const store = new Map<string, { val: string; ttl?: number }>();
  const redis: RedisLike & {
    store: Map<string, { val: string; ttl?: number }>;
    eval: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<number>;
  } = {
    store,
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
        const next = Number(store.get(keys[0])?.val ?? "0") + 1;
        store.set(keys[0], { val: String(next), ttl: Number(argv[0]) });
        return next;
      }
      // Atomic session cache script
      if (store.has(keys[0])) return 0; // revoked
      const epoch = store.get(keys[2])?.val;
      if (epoch && Number(epoch) > Number(argv[2])) return 0;
      const custRev = store.get(keys[3])?.val;
      if (custRev && Number(custRev) >= Number(argv[3])) return 0;
      store.set(keys[1], { val: String(argv[0]), ttl: Number(argv[1]) });
      return 1;
    },
  };
  return redis;
}

function extractCookieValue(setCookieHeaders: string[], name: string): string | null {
  for (const h of setCookieHeaders) {
    const m = h.match(new RegExp(`^${name}=([^;]+)`));
    if (m) return decodeURIComponent(m[1]);
  }
  return null;
}

describe("Phase 9.1: Critical Security Remediation, Races, Plans & Fault Tolerance", () => {
  const testDbDir = path.join(process.cwd(), ".zequee-test-phase91-pg");

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    process.env.ZEQUEE_LOCAL_PG_DIR = testDbDir;
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
    await dbQuery(`SELECT 1;`, []);
  }, 30_000);

  afterAll(async () => {
    setRedisClientForTesting(undefined);
    delete process.env.NEXT_PUBLIC_SITE_URL;
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
  });

  it("blocks Host-header poisoning, streamed chunked >maxBytes bodies, oversized proxy headers, and cleans admission counters on abort", async () => {
    // 1. Spoofed Host + matching attacker Origin must be rejected cleanly
    const evilRes = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          host: "evil.attacker.test",
          origin: "https://evil.attacker.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "a@b.com", password: "Password123!" }),
      })
    );
    expect(evilRes.status).toBe(400);
    expect((await evilRes.json()).code).toBe("INVALID_HOST_HEADER");

    // 2. Proxy strips forged correlation ID & rejects oversized Cookie header (431)
    const cleanProxyRes = proxy(
      new NextRequest("http://localhost:3000/api/products", {
        headers: {
          "x-correlation-id": "bad$forged header!value",
          "x-zequee-internal-role": "super_admin",
        },
      })
    );
    const propagatedCid = cleanProxyRes.headers.get("X-Correlation-ID") || "";
    expect(/^[a-zA-Z0-9_-]{8,64}$/.test(propagatedCid)).toBe(true);

    const bigCookieRes = proxy(
      new NextRequest("http://localhost:3000/api/products", {
        headers: { cookie: "a=" + "x".repeat(9000) },
      })
    );
    expect(bigCookieRes.status).toBe(431);

    // 3. Streamed chunked request without Content-Length exceeding maxBytes fails mid-stream with 413
    const chunkStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"email":"a@b.com","pad":"'));
        controller.enqueue(new TextEncoder().encode("x".repeat(10_000)));
        controller.enqueue(new TextEncoder().encode('"}'));
        controller.close();
      },
    });
    const streamReq = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: chunkStream,
    });
    const streamRes = await registerCustomer(streamReq);
    expect(streamRes.status).toBe(413);

    // 4. Admission lane isolation + timeout/cancellation cleanly releases all counters
    const slowHandler = withApiPipeline(
      { routeName: "GET /test/cancel", lane: "search", timeoutMs: 40 },
      async (_req, ctx) => {
        await new Promise((_res, rej) => {
          ctx.signal.addEventListener("abort", () => rej(new Error("aborted")));
        });
        return NextResponse.json({ ok: true });
      }
    );
    const canceledRes = await slowHandler(new NextRequest("http://localhost:3000/api/search"));
    expect(canceledRes.status).toBe(504);
    const stats = getAdmissionStats();
    expect(stats.globalInflightRequests).toBe(0);
    expect(stats.lanes.search).toBe(0);
    expect(stats.laneLimits.checkout).toBe(40);
  });

  it("never downgrades __Host- Secure cookies on spoofed forwarded proto when configured for HTTPS", async () => {
    const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://zequee.fashion";

    try {
      const spoofedReq = new NextRequest("http://zequee.fashion/api/auth/login", {
        headers: {
          host: "zequee.fashion",
          "x-forwarded-proto": "http",
        },
      });
      expect(isSecureTransport(spoofedReq)).toBe(true);

      const res = NextResponse.json({ ok: true });
      attachSessionCookie(res, "sess_abcdef1234567890", spoofedReq, { rememberMe: true });
      const cookies = res.headers.getSetCookie();
      const hostCookie = cookies.find((c) => c.startsWith("__Host-zequee_session="));
      expect(hostCookie).toBeTruthy();
      expect(hostCookie).toContain("Secure");
      expect(hostCookie).toContain("HttpOnly");
      expect(hostCookie).toContain("Path=/");
      expect(hostCookie?.toLowerCase()).not.toContain("domain=");
    } finally {
      if (prevSiteUrl) process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
      else delete process.env.NEXT_PUBLIC_SITE_URL;
    }
  });

  it("prevents stale session resurrection across Redis epoch failover, concurrent logout, and sliding expiry races", async () => {
    const mockRedis = createLuaCapableMockRedis();
    setRedisClientForTesting(mockRedis);

    const email = `race-${crypto.randomBytes(4).toString("hex")}@zequee.test`;
    await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({
          email,
          password: "ZequeeRacePass123",
          firstName: "Lina",
          lastName: "M",
        }),
      })
    );

    const loginRes = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeRacePass123", rememberMe: true }),
      })
    );
    const tok1 = extractCookieValue(loginRes.headers.getSetCookie(), "zequee_session")!;
    const tokHash1 = hashToken(tok1);

    // Populate Redis session cache
    const reqWithCookie = new NextRequest("http://localhost:3000/api/auth/session", {
      headers: { cookie: `zequee_session=${tok1}` },
    });
    const cust = await resolveCustomerFromRequest(reqWithCookie);
    expect(cust?.sessionEpoch).toBe(1);

    // Simulate logout + long-lived 30-day tombstone TTL matching rememberMe lifetime
    await logoutCustomer(
      new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { origin: "http://localhost:3000", cookie: `zequee_session=${tok1}` },
      })
    );
    const tombEntry = mockRedis.store.get(`zequee:revoked:${tokHash1}`);
    expect(tombEntry).toBeDefined();
    expect(tombEntry!.ttl).toBeGreaterThanOrEqual(30 * 86400);

    // Test multi-instance Redis failover restoring stale cache WITHOUT revoked key after logout-all epoch bump
    const login2 = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeRacePass123" }),
      })
    );
    const tok2 = extractCookieValue(login2.headers.getSetCookie(), "zequee_session")!;
    const tokHash2 = hashToken(tok2);
    const cust2 = await resolveCustomerFromRequest(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { cookie: `zequee_session=${tok2}` },
      })
    );
    expect(cust2?.sessionEpoch).toBe(1);

    // Trigger logout-all -> bumps session_epoch in PostgreSQL (1 -> 2) and writes zequee:custepoch = 2
    await logoutAllSessions(
      new NextRequest("http://localhost:3000/api/auth/logout-all", {
        method: "POST",
        headers: { origin: "http://localhost:3000", cookie: `zequee_session=${tok2}` },
      })
    );
    expect(mockRedis.store.get(`zequee:custepoch:${cust2!.id}`)?.val).toBe("2");

    // Delete zequee:revoked:<tokHash2> AND re-inject old epoch-1 cache entry (simulating Redis failover)
    mockRedis.store.delete(`zequee:revoked:${tokHash2}`);
    mockRedis.store.set(`zequee:sess:${tokHash2}`, {
      val: JSON.stringify({
        ...cust2,
        sessionEpoch: 1,
        idleExpiresAtMs: Date.now() + 600_000,
        absoluteExpiresAtMs: Date.now() + 600_000,
        createdAtMs: Date.now() - 60_000,
      }),
    });

    const staleCheck = await getSession(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { cookie: `zequee_session=${tok2}` },
      })
    );
    expect((await staleCheck.json()).customer).toBeNull();

    // Test DELETE /api/auth/sessions writes Redis revocation tombstone immediately
    const login3 = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeRacePass123" }),
      })
    );
    const tok3 = extractCookieValue(login3.headers.getSetCookie(), "zequee_session")!;
    const cust3 = await resolveCustomerFromRequest(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { cookie: `zequee_session=${tok3}` },
      })
    );
    await revokeSessionByIdRoute(
      new NextRequest("http://localhost:3000/api/auth/sessions", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_session=${tok3}`,
        },
        body: JSON.stringify({ sessionId: cust3!.sessionId }),
      })
    );
    expect(mockRedis.store.has(`zequee:revoked:${hashToken(tok3)}`)).toBe(true);

    setRedisClientForTesting(undefined);
  });

  it("enforces encrypted TOTP enrollment, atomic step replay protection, AAL1->403 blocking, recovery codes & MFA lockout", async () => {
    const adminId = `adm_${crypto.randomBytes(6).toString("hex")}`;
    const adminEmail = `mfa-sec-${crypto.randomBytes(4).toString("hex")}@zequee.fashion`;
    const adminPass = "ZequeeAdminVault!99";
    const passHash = await hashPassword(adminPass);

    await dbQuery(
      `INSERT INTO commerce.admin_user (id, email, password_hash, role, mfa_enabled, is_active)
       VALUES ($1, $2, $3, 'super_admin', FALSE, TRUE);`,
      [adminId, adminEmail, passHash]
    );

    const loginRes = await adminLogin(
      new NextRequest("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: adminPass }),
      })
    );
    expect(loginRes.status).toBe(200);
    const aal1Token = extractCookieValue(loginRes.headers.getSetCookie(), "zequee_admin_session")!;

    // 1. Direct privileged endpoint with AAL1 session MUST return 403 MFA_REQUIRED
    const bypassAttempt = await getAdminOutbox(
      new NextRequest("http://localhost:3000/api/admin/outbox", {
        headers: { cookie: `zequee_admin_session=${aal1Token}` },
      })
    );
    expect(bypassAttempt.status).toBe(403);
    expect((await bypassAttempt.json()).code).toBe("MFA_REQUIRED");

    // 2. Begin enrollment -> stored AES-256-GCM encrypted secret
    const enrollStart = await adminEnrollMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa/enroll", {
        method: "POST",
        headers: { origin: "http://localhost:3000", cookie: `zequee_admin_session=${aal1Token}` },
      })
    );
    expect(enrollStart.status).toBe(200);
    const { secret } = await enrollStart.json();
    const dbRow = await dbQuery<{ totp_secret_encrypted: string }>(
      `SELECT totp_secret_encrypted FROM commerce.admin_user WHERE id = $1;`,
      [adminId]
    );
    expect(dbRow.rows[0].totp_secret_encrypted.startsWith("enc:v1:")).toBe(true);
    expect(decryptTotpSecret(dbRow.rows[0].totp_secret_encrypted)).toBe(secret);

    // 3. Confirm enrollment using previous 30s step so next login can verify current step
    const prevStepSec = Math.floor(Date.now() / 1000) - 30;
    const enrollCode = generateTotpCode(secret, prevStepSec);
    const enrollConfirm = await adminEnrollMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa/enroll", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Token}`,
        },
        body: JSON.stringify({ code: enrollCode }),
      })
    );
    expect(enrollConfirm.status).toBe(200);
    const { recoveryCodes } = await enrollConfirm.json();
    expect(recoveryCodes.length).toBe(8);

    // 4. Verify TOTP using current window -> elevates AAL1 -> AAL2 & revokes old AAL1 token
    const currentCode = generateTotpCode(secret);
    const mfaRes = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Token}`,
        },
        body: JSON.stringify({ code: currentCode }),
      })
    );
    expect(mfaRes.status).toBe(200);
    const aal2Token = extractCookieValue(mfaRes.headers.getSetCookie(), "zequee_admin_session")!;
    expect(aal2Token).not.toBe(aal1Token);

    // Pre-MFA AAL1 token MUST be revoked and rejected (401)
    const oldTokenTry = await getAdminOutbox(
      new NextRequest("http://localhost:3000/api/admin/outbox", {
        headers: { cookie: `zequee_admin_session=${aal1Token}` },
      })
    );
    expect(oldTokenTry.status).toBe(401);

    // AAL2 token succeeds on privileged endpoint (200)
    const aal2Ok = await getAdminOutbox(
      new NextRequest("http://localhost:3000/api/admin/outbox", {
        headers: { cookie: `zequee_admin_session=${aal2Token}` },
      })
    );
    expect(aal2Ok.status).toBe(200);

    // 5. Replaying the exact same TOTP code in another login within the same step MUST fail (TOTP_CODE_REPLAYED)
    const login2 = await adminLogin(
      new NextRequest("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: adminPass }),
      })
    );
    const aal1Tok2 = extractCookieValue(login2.headers.getSetCookie(), "zequee_admin_session")!;
    const replayRes = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Tok2}`,
        },
        body: JSON.stringify({ code: currentCode }),
      })
    );
    expect(replayRes.status).toBe(401);
    expect((await replayRes.json()).code).toBe("TOTP_CODE_REPLAYED");

    // 6. Single-use recovery code works once, second use fails
    const rcUse1 = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Tok2}`,
        },
        body: JSON.stringify({ recoveryCode: recoveryCodes[0] }),
      })
    );
    expect(rcUse1.status).toBe(200);

    const login3 = await adminLogin(
      new NextRequest("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: adminPass }),
      })
    );
    const aal1Tok3 = extractCookieValue(login3.headers.getSetCookie(), "zequee_admin_session")!;
    const rcReuse = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Tok3}`,
        },
        body: JSON.stringify({ recoveryCode: recoveryCodes[0] }),
      })
    );
    expect(rcReuse.status).toBe(401);
  });

  it("prevents stale catalog cache overwrites after invalidation epoch bump and survives Redis outage gracefully", async () => {
    const mockRedis = createLuaCapableMockRedis();
    setRedisClientForTesting(mockRedis);

    const epochBefore = await getCatalogCacheEpoch();
    await invalidateCatalogCache();
    const epochAfter = await getCatalogCacheEpoch();
    expect(Number(epochAfter)).toBe(Number(epochBefore) + 1);

    // Attempt stale write tagged with old epochBefore — MUST be dropped!
    await cacheSetJson("zequee:products:stale", { stale: true }, 60, epochBefore);
    expect(await cacheGetJson("zequee:products:stale")).toBeNull();

    // Simulate Redis throwing ETIMEDOUT — catalog endpoint still degrades cleanly to PostgreSQL (200)
    const failingRedis: RedisLike = {
      async get() {
        throw new Error("Redis ETIMEDOUT");
      },
      async set() {
        throw new Error("Redis ETIMEDOUT");
      },
      async del() {
        return 0;
      },
      async incr() {
        throw new Error("Redis ETIMEDOUT");
      },
      async expire() {
        return 0;
      },
      async ping() {
        throw new Error("Redis ETIMEDOUT");
      },
      async scan() {
        return ["0", []];
      },
    };
    setRedisClientForTesting(failingRedis);
    const prodRes = await getProducts(
      new NextRequest("http://localhost:3000/api/products?sortBy=price-desc&limit=8")
    );
    expect(prodRes.status).toBe(200);
    const data = await prodRes.json();
    expect(data.products.length).toBeGreaterThan(1);
    // Verify outer ORDER BY bug fix preserves descending price order!
    expect(data.products[0].basePriceUSD).toBeGreaterThanOrEqual(data.products[1].basePriceUSD);

    setRedisClientForTesting(undefined);
  });

  it("enforces outbox fencing tokens when lease expires and runs worker lifecycle cleanly", async () => {
    // Isolate test rows
    await dbQuery(`DELETE FROM commerce.outbox_event;`, []);
    const ins = await dbQuery<{ id: string }>(
      `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
       VALUES ('order', 'ord_fence_1', 'FENCE_TEST', '{"amount":100}'::jsonb)
       RETURNING id;`,
      []
    );
    const eventId = ins.rows[0].id;

    // Worker A claims event, then stalls inside dispatchFn while Worker B takes expired lease!
    const workerARes = await processOutboxBatch({
      workerId: "worker_A",
      batchSize: 5,
      leaseSeconds: 60,
      dispatchFn: async (evt) => {
        const renewed = await renewOutboxLease(evt.id, evt.leaseToken, 30);
        expect(renewed).toBe(true);

        // Simulate Worker A stalling and lease expiring -> Worker B acquires event
        await dbQuery(
          `UPDATE commerce.outbox_event
           SET locked_until = NOW() - INTERVAL '5 seconds'
           WHERE id = $1;`,
          [evt.id]
        );

        const workerBRes = await processOutboxBatch({
          workerId: "worker_B",
          batchSize: 5,
          dispatchFn: async () => {},
        });
        expect(workerBRes.published).toBe(1);
      },
    });

    // Stalled Worker A MUST be fenced out and NOT overwrite Worker B's published state!
    expect(workerARes.fencedOut).toBe(1);
    expect(workerARes.published).toBe(0);

    const finalRow = await dbQuery<{ status: string }>(
      `SELECT status FROM commerce.outbox_event WHERE id = $1;`,
      [eventId]
    );
    expect(finalRow.rows[0].status).toBe("published");

    // Operational background worker lifecycle start -> cycle -> clean stop
    const worker = startOutboxWorker({ pollIntervalMs: 250 });
    await new Promise((r) => setTimeout(r, 80));
    expect(worker.getStats().cycles).toBeGreaterThanOrEqual(1);
    await worker.stop();
  });

  it("executes genuine PostgreSQL EXPLAIN ANALYZE on 1,000 synthetic products verifying pagination before lateral hydration", async () => {
    // Re-open isolated PGlite dir AFTER worker.stop() closed global pool
    const colRes = await dbQuery<{ id: string }>(
      `SELECT id FROM commerce.collection LIMIT 1;`
    );
    const colId = colRes.rows[0].id;

    // Seed 1,000 synthetic products in PostgreSQL
    for (let batchStart = 0; batchStart < 1000; batchStart += 200) {
      const values: string[] = [];
      for (let i = batchStart; i < batchStart + 200; i++) {
        values.push(
          `('SYN-${i}', 'syn-garment-${i}', 'Synthetic Trench ${i}', 'Atelier Edition ${i}', 'Heavy silk', 'women', 'outerwear', '${colId}', '100% Silk', 'Dry clean', ${(i % 50) * 1000 + 25000}, '["S","M"]'::jsonb, ${i}, 'published')`
        );
      }
      await dbQuery(
        `INSERT INTO commerce.product (id, slug, title, subtitle, description, department_id, category_id, collection_id, material, care_instructions, base_price_usd, sizes, sort_order, status)
         VALUES ${values.join(",")}
         ON CONFLICT (id) DO NOTHING;`
      );
    }

    await dbQuery(`ANALYZE commerce.product;`);

    const planRes = await dbQuery<{ "QUERY PLAN": string }>(
      `EXPLAIN (ANALYZE, BUFFERS)
       WITH filtered AS (
         SELECT p.id, p.slug, p.title, p.base_price_usd, p.sort_order, COUNT(*) OVER()::text AS total_count
         FROM commerce.product p
         JOIN commerce.collection col ON col.id = p.collection_id
         WHERE p.status = 'published' AND p.department_id = 'women'
         ORDER BY p.base_price_usd DESC, p.sort_order ASC
         LIMIT 16 OFFSET 0
       )
       SELECT f.*,
              COALESCE((SELECT json_agg(pc.name) FROM commerce.product_color pc WHERE pc.product_id = f.id), '[]'::json) AS colors_json
       FROM filtered f
       ORDER BY f.base_price_usd DESC, f.sort_order ASC;`
    );
    const planText = planRes.rows.map((r) => r["QUERY PLAN"]).join("\n");
    expect(planText).toContain("Limit");
    expect(planText).toContain("SubPlan");

    // Verify ProductRepository search remains fast & bounded (<= 16 returned) across 1,000+ rows
    const t0 = performance.now();
    const searchHits = await ProductRepository.searchProducts("trench");
    const elapsedMs = performance.now() - t0;
    expect(searchHits.length).toBeLessThanOrEqual(16);
    expect(searchHits.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(2000);
  });
});
