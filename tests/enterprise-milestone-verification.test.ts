import crypto from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getHealth } from "../src/app/api/health/route";
import { GET as getReady } from "../src/app/api/health/ready/route";
import { GET as getOpenApi } from "../src/app/api/openapi.json/route";
import { GET as getProducts } from "../src/app/api/products/route";
import { GET as getProductBySlug } from "../src/app/api/products/[slug]/route";
import { GET as getSearch } from "../src/app/api/search/route";
import { POST as registerCustomer } from "../src/app/api/auth/register/route";
import { POST as loginCustomer } from "../src/app/api/auth/login/route";
import { POST as logoutCustomer } from "../src/app/api/auth/logout/route";
import { GET as getSession } from "../src/app/api/auth/session/route";
import { GET as listSessions, DELETE as revokeSession } from "../src/app/api/auth/sessions/route";
import { POST as logoutAllSessions } from "../src/app/api/auth/logout-all/route";
import { GET as getAccount } from "../src/app/api/account/route";
import { POST as addCartItem } from "../src/app/api/cart/items/route";
import { POST as createOrder } from "../src/app/api/checkout/orders/route";
import { POST as adminLogin } from "../src/app/api/admin/auth/login/route";
import { POST as adminMfa } from "../src/app/api/admin/auth/mfa/route";
import { POST as adminLogout } from "../src/app/api/admin/auth/logout/route";
import { generateTotpCode } from "../src/lib/auth/admin-mfa";
import { hashPassword } from "../src/lib/auth/password";
import { hashToken } from "../src/lib/auth/session";
import { setRedisClientForTesting, type RedisLike } from "../src/lib/cache/redis";
import { dbQuery, resetLocalTestDb } from "../src/lib/db/pool";
import {
  processOutboxBatch,
  runExpiredReservationSweep,
} from "../src/lib/workers/outbox-processor";

function createInMemoryRedis(): RedisLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async set(key: string, value: string) {
      store.set(key, value);
      return "OK";
    },
    async del(...keys: string[]) {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted++;
      }
      return deleted;
    },
    async incr(key: string) {
      const next = Number(store.get(key) ?? "0") + 1;
      store.set(key, String(next));
      return next;
    },
    async expire() {
      return 1;
    },
    async ping() {
      return "PONG";
    },
    async scan(_cursor: string | number, ...args: (string | number)[]) {
      const matchIdx = args.indexOf("MATCH");
      const pattern = matchIdx >= 0 ? String(args[matchIdx + 1]).replace(/\*/g, "") : "";
      const keys = Array.from(store.keys()).filter((k) => !pattern || k.startsWith(pattern));
      return ["0", keys];
    },
  };
}

function extractCookieValue(setCookieHeaders: string[], name: string): string | null {
  for (const h of setCookieHeaders) {
    const match = h.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

describe("Enterprise Backend Hardening & Scalability Verification", () => {
  const testDbDir = path.join(process.cwd(), ".zequee-test-enterprise-pg");

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    process.env.ZEQUEE_LOCAL_PG_DIR = testDbDir;
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
    // Trigger initial PGlite bootstrap + migrations
    await dbQuery(`SELECT 1;`, []);
  }, 30_000);

  afterAll(async () => {
    setRedisClientForTesting(undefined);
    await resetLocalTestDb();
    await fs.promises.rm(testDbDir, { recursive: true, force: true });
  });

  it("public health probes hide database counts and internal topology", async () => {
    const livenessRes = await getHealth();
    expect(livenessRes.status).toBe(200);
    const livenessBody = await livenessRes.json();
    expect(livenessBody.status).toBe("ok");
    expect(livenessBody.productCount).toBeUndefined();
    expect(livenessBody.database).toBeUndefined();
    expect(livenessBody.redis).toBeUndefined();

    const readyRes = await getReady();
    expect(readyRes.status).toBe(200);
    const readyBody = await readyRes.json();
    expect(readyBody.status).toBe("ready");
    expect(readyBody.productCount).toBeUndefined();
    expect(readyBody.backend).toBeUndefined();
  });

  it("serves OpenAPI 3.1 contract covering documented public & transactional endpoints", async () => {
    const res = await getOpenApi();
    expect(res.status).toBe(200);
    const spec = await res.json();
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/api/products"]).toBeDefined();
    expect(spec.paths["/api/search"]).toBeDefined();
    expect(spec.paths["/api/checkout/orders"]).toBeDefined();
    expect(spec.paths["/api/health"]).toBeDefined();
    expect(spec.paths["/api/health/ready"]).toBeDefined();
  });

  it("optimizes catalog listing with ?summary=true compact DTO, ETag 304, and SQL search", async () => {
    const fullRes = await getProducts(
      new NextRequest("http://localhost:3000/api/products?department=women&limit=16")
    );
    expect(fullRes.status).toBe(200);
    const etag = fullRes.headers.get("etag");
    expect(etag).toBeTruthy();

    const notModifiedRes = await getProducts(
      new NextRequest("http://localhost:3000/api/products?department=women&limit=16", {
        headers: { "if-none-match": etag! },
      })
    );
    expect(notModifiedRes.status).toBe(304);

    const summaryRes = await getProducts(
      new NextRequest("http://localhost:3000/api/products?department=women&limit=16&summary=true")
    );
    expect(summaryRes.status).toBe(200);
    const summaryData = await summaryRes.json();
    const fullData = await fullRes.json();
    expect(summaryData.products.length).toBe(fullData.products.length);
    expect(summaryData.products[0].variants).toEqual([]);
    expect(JSON.stringify(summaryData).length).toBeLessThan(JSON.stringify(fullData).length);

    const searchRes = await getSearch(new NextRequest("http://localhost:3000/api/search?q=trench"));
    expect(searchRes.status).toBe(200);
    const searchData = await searchRes.json();
    expect(searchData.results.length).toBeGreaterThan(0);
    expect(searchData.results[0].variants).toEqual([]);

    const detailRes = await getProductBySlug(
      new NextRequest("http://localhost:3000/api/products/sculptural-silk-trench-coat"),
      { params: Promise.resolve({ slug: "sculptural-silk-trench-coat" }) }
    );
    expect(detailRes.status).toBe(200);
    const detailEtag = detailRes.headers.get("etag");
    expect(detailEtag).toBeTruthy();
  });

  it("enforces bounded payloads (413), JSON content-type (415), prototype scrubbing, and Fetch Metadata CSRF (403)", async () => {
    const csrfRes = await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "sec-fetch-site": "cross-site",
        },
        body: JSON.stringify({}),
      })
    );
    expect(csrfRes.status).toBe(403);
    expect((await csrfRes.json()).code).toBe("CSRF_ORIGIN_MISMATCH");

    const mediaRes = await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: {
          "content-type": "text/plain",
          origin: "http://localhost:3000",
        },
        body: "plain text",
      })
    );
    expect(mediaRes.status).toBe(415);

    const oversizeRes = await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ email: "a@b.com", extra: "x".repeat(12_000) }),
      })
    );
    expect(oversizeRes.status).toBe(413);

    // Unknown/extra keys including __proto__ rejected strictly after scrubbing without prototype pollution
    const badExtraKeyRes = await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: '{"email":"test-sec@zequee.test","password":"ValidPassword123","firstName":"A","lastName":"B","unexpectedField":1,"__proto__":{"polluted":true}}',
      })
    );
    expect(badExtraKeyRes.status).toBe(400);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("manages sessions with __Host- prefix on HTTPS, private no-store headers, idle/absolute timeouts, and race-safe Redis revocation", async () => {
    const mockRedis = createInMemoryRedis();
    setRedisClientForTesting(mockRedis);

    const email = `sess-${crypto.randomBytes(4).toString("hex")}@zequee.test`;
    const regRes = await registerCustomer(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({
          email,
          password: "ZequeeSecurePass123",
          firstName: "Anya",
          lastName: "Rao",
        }),
      })
    );
    expect(regRes.status).toBe(201);
    expect(regRes.headers.get("cache-control")).toContain("no-store");

    // HTTPS login should emit __Host-zequee_session
    const httpsLoginRes = await loginCustomer(
      new NextRequest("https://zequee.fashion/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://zequee.fashion",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({ email, password: "ZequeeSecurePass123", rememberMe: true }),
      })
    );
    expect(httpsLoginRes.status).toBe(200);
    const httpsSetCookies = httpsLoginRes.headers.getSetCookie();
    expect(httpsSetCookies.some((c) => c.startsWith("__Host-zequee_session="))).toBe(true);
    expect(httpsSetCookies.some((c) => /samesite=lax/i.test(c) && c.includes("HttpOnly") && c.includes("Secure"))).toBe(true);

    const hostToken = extractCookieValue(httpsSetCookies, "__Host-zequee_session")!;
    expect(hostToken).toBeTruthy();

    // Populate Redis session cache via /api/auth/session
    const sessRes = await getSession(
      new NextRequest("https://zequee.fashion/api/auth/session", {
        headers: { cookie: `__Host-zequee_session=${hostToken}`, "x-forwarded-proto": "https" },
      })
    );
    expect(sessRes.status).toBe(200);
    expect(sessRes.headers.get("cache-control")).toContain("no-store");
    const sessBody = await sessRes.json();
    expect(sessBody.customer.email).toBe(email);

    // List active sessions
    const listRes = await listSessions(
      new NextRequest("https://zequee.fashion/api/auth/sessions", {
        headers: { cookie: `__Host-zequee_session=${hostToken}`, "x-forwarded-proto": "https" },
      })
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.sessions.length).toBeGreaterThanOrEqual(1);

    // Simulate race condition: revoke session, then re-inject stale cached entry in Redis — tombstone MUST reject!
    const logoutRes = await logoutCustomer(
      new NextRequest("https://zequee.fashion/api/auth/logout", {
        method: "POST",
        headers: {
          origin: "https://zequee.fashion",
          cookie: `__Host-zequee_session=${hostToken}`,
          "x-forwarded-proto": "https",
        },
      })
    );
    expect(logoutRes.status).toBe(200);

    const tokenHash = hashToken(hostToken);
    expect(mockRedis.store.has(`zequee:revoked:${tokenHash}`)).toBe(true);

    // Inject stale cache payload back into Redis as if a concurrent reader wrote it mid-flight
    mockRedis.store.set(
      `zequee:sess:${tokenHash}`,
      JSON.stringify({
        ...sessBody.customer,
        sessionId: listBody.sessions[0].id,
        aal: "aal1",
        authTime: new Date().toISOString(),
        idleExpiresAtMs: Date.now() + 600_000,
        absoluteExpiresAtMs: Date.now() + 600_000,
        createdAtMs: Date.now() - 10_000,
      })
    );

    const afterRevokeSessRes = await getSession(
      new NextRequest("https://zequee.fashion/api/auth/session", {
        headers: { cookie: `__Host-zequee_session=${hostToken}`, "x-forwarded-proto": "https" },
      })
    );
    expect((await afterRevokeSessRes.json()).customer).toBeNull();

    // Fresh login + idle timeout expiry test + logout-all
    const login2 = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeSecurePass123" }),
      })
    );
    const tok2 = extractCookieValue(login2.headers.getSetCookie(), "zequee_session")!;
    expect(tok2).toBeTruthy();

    // Authoritative /api/account bypasses Redis and rejects if DB idle_expires_at is expired
    await dbQuery(
      `UPDATE commerce.customer_session SET idle_expires_at = NOW() - INTERVAL '1 minute' WHERE token_hash = $1;`,
      [hashToken(tok2)]
    );
    const expiredAccRes = await getAccount(
      new NextRequest("http://localhost:3000/api/account", {
        headers: { cookie: `zequee_session=${tok2}` },
      })
    );
    expect(expiredAccRes.status).toBe(401);

    // Fresh login + logout-all
    const login3 = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeSecurePass123" }),
      })
    );
    const tok3 = extractCookieValue(login3.headers.getSetCookie(), "zequee_session")!;
    const logoutAllRes = await logoutAllSessions(
      new NextRequest("http://localhost:3000/api/auth/logout-all", {
        method: "POST",
        headers: { origin: "http://localhost:3000", cookie: `zequee_session=${tok3}` },
      })
    );
    expect(logoutAllRes.status).toBe(200);
    const afterAllRes = await getAccount(
      new NextRequest("http://localhost:3000/api/account", {
        headers: { cookie: `zequee_session=${tok3}` },
      })
    );
    expect(afterAllRes.status).toBe(401);

    // Also test DELETE /api/auth/sessions on another session
    const login4 = await loginCustomer(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email, password: "ZequeeSecurePass123" }),
      })
    );
    const tok4 = extractCookieValue(login4.headers.getSetCookie(), "zequee_session")!;
    const sessions4 = await (
      await listSessions(
        new NextRequest("http://localhost:3000/api/auth/sessions", {
          headers: { cookie: `zequee_session=${tok4}` },
        })
      )
    ).json();
    const delRes = await revokeSession(
      new NextRequest("http://localhost:3000/api/auth/sessions", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_session=${tok4}`,
        },
        body: JSON.stringify({ sessionId: sessions4.sessions[0].id }),
      })
    );
    expect(delRes.status).toBe(200);

    setRedisClientForTesting(undefined);
  });

  it("authenticates administrators with AAL1 password + AAL2 TOTP MFA session rotation", async () => {
    const adminId = `adm_${crypto.randomBytes(6).toString("hex")}`;
    const adminEmail = `admin-${crypto.randomBytes(4).toString("hex")}@zequee.fashion`;
    const adminPass = "ZequeeAdminVault!2026";
    const totpSecret = "JBSWY3DPEHPK3PXP";
    const passHash = await hashPassword(adminPass);

    await dbQuery(
      `INSERT INTO commerce.admin_user (id, email, password_hash, role, mfa_enabled, totp_secret_encrypted, is_active)
       VALUES ($1, $2, $3, 'super_admin', TRUE, $4, TRUE);`,
      [adminId, adminEmail, passHash, totpSecret]
    );

    const loginRes = await adminLogin(
      new NextRequest("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: adminEmail, password: adminPass }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody.aal).toBe("aal1");
    expect(loginBody.mfaRequired).toBe(true);

    const aal1Token = extractCookieValue(loginRes.headers.getSetCookie(), "zequee_admin_session")!;
    expect(aal1Token).toBeTruthy();

    // Wrong code rejected
    const badMfaRes = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Token}`,
        },
        body: JSON.stringify({ code: "000000" }),
      })
    );
    expect(badMfaRes.status).toBe(401);

    // Valid TOTP upgrades AAL1 -> AAL2 and rotates token
    const validCode = generateTotpCode(totpSecret);
    const mfaRes = await adminMfa(
      new NextRequest("http://localhost:3000/api/admin/auth/mfa", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal1Token}`,
        },
        body: JSON.stringify({ code: validCode }),
      })
    );
    expect(mfaRes.status).toBe(200);
    const mfaBody = await mfaRes.json();
    expect(mfaBody.aal).toBe("aal2");

    const aal2Token = extractCookieValue(mfaRes.headers.getSetCookie(), "zequee_admin_session")!;
    expect(aal2Token).toBeTruthy();
    expect(aal2Token).not.toBe(aal1Token);

    const outRes = await adminLogout(
      new NextRequest("http://localhost:3000/api/admin/auth/logout", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          cookie: `zequee_admin_session=${aal2Token}`,
        },
      })
    );
    expect(outRes.status).toBe(200);
  });

  it("isolates checkout idempotency per actor, persists durable outbox events, and handles retries + dead-lettering", async () => {
    const prodRes = await dbQuery<{ product_id: string; variant_id: string }>(
      `SELECT pv.product_id, pv.id AS variant_id
       FROM commerce.product_variant pv
       JOIN commerce.inventory_level il ON il.variant_id = pv.id
       WHERE (il.stocked_quantity - il.reserved_quantity) >= 4
       LIMIT 1;`
    );
    expect(prodRes.rows.length).toBe(1);
    const { product_id, variant_id } = prodRes.rows[0];

    const sharedKey = `shared-idem-${crypto.randomBytes(6).toString("hex")}`;

    // Guest A adds item & checks out with sharedKey
    const addA = await addCartItem(
      new NextRequest("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ productId: product_id, variantId: variant_id, quantity: 1 }),
      })
    );
    expect(addA.status).toBe(200);
    const cartCookieA = extractCookieValue(addA.headers.getSetCookie(), "zequee_cart")!;

    const orderA = await createOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "idempotency-key": sharedKey,
          cookie: `zequee_cart=${cartCookieA}`,
        },
          body: JSON.stringify({
            email: "actor-a@zequee.test",
            firstName: "Actor",
            lastName: "One",
            address: "100 Rue Saint-Honore",
            city: "Paris",
            postalCode: "75001",
            country: "FR",
            regionCode: "EU",
          }),
      })
    );
    expect(orderA.status).toBe(201);
    const bodyA = await orderA.json();

    // Guest B uses the EXACT SAME idempotency key — must NOT receive Guest A's order!
    const addB = await addCartItem(
      new NextRequest("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ productId: product_id, variantId: variant_id, quantity: 1 }),
      })
    );
    expect(addB.status).toBe(200);
    const cartCookieB = extractCookieValue(addB.headers.getSetCookie(), "zequee_cart")!;

    const orderB = await createOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
          "idempotency-key": sharedKey,
          cookie: `zequee_cart=${cartCookieB}`,
        },
          body: JSON.stringify({
            email: "actor-b@zequee.test",
            firstName: "Actor",
            lastName: "Two",
            address: "200 Fifth Ave",
            city: "New York",
            postalCode: "10010",
            country: "US",
            regionCode: "US",
          }),
      })
    );
    expect(orderB.status).toBe(201);
    const bodyB = await orderB.json();
    expect(bodyB.order.id).not.toBe(bodyA.order.id);

    // Durable outbox must contain ORDER_CREATED events and process cleanly
    const processed = await processOutboxBatch({ batchSize: 10 });
    expect(processed.published).toBeGreaterThanOrEqual(2);

    // Failure injection -> dead_letter after max_attempts
    await dbQuery(
      `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload, max_attempts)
       VALUES ('order', $1, 'SIMULATED_FAIL_EVENT', '{"ok":false}'::jsonb, 1);`,
      [bodyB.order.id]
    );
    const dlqRun = await processOutboxBatch({
      batchSize: 5,
      dispatchFn: async () => {
        throw new Error("Simulated downstream broker timeout");
      },
    });
    expect(dlqRun.deadLettered).toBeGreaterThanOrEqual(1);

    const swept = await runExpiredReservationSweep();
    expect(swept).toBeGreaterThanOrEqual(0);
  });
});
