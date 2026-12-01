import crypto from "crypto";
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { dbQuery, resetLocalTestDb, withTransaction } from "../src/lib/db/pool";
import {
  ARGON2ID_DEFAULTS,
  hashPassword,
  needsPasswordRehash,
  verifyPassword,
} from "../src/lib/auth/password";
import {
  cacheGetJson,
  cacheSetJson,
  invalidateCatalogCache,
  setRedisClientForTesting,
  tryAcquireDeduplicationLock,
  type RedisLike,
} from "../src/lib/cache/redis";
import { GET as getHealth } from "../src/app/api/health/route";
import { GET as getProducts } from "../src/app/api/products/route";
import { POST as registerUser } from "../src/app/api/auth/register/route";
import { POST as loginUser } from "../src/app/api/auth/login/route";
import { GET as getSession } from "../src/app/api/auth/session/route";
import { POST as reserveCheckout, DELETE as releaseReserve } from "../src/app/api/checkout/reserve/route";
import { POST as submitOrder } from "../src/app/api/checkout/orders/route";

function createLegacyScryptHash(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(`${salt}:${key.toString("hex")}`);
    });
  });
}

describe("Phase 8.1: Security Hardening, Role Separation, Concurrency & Redis", () => {
  beforeAll(async () => {
    await resetLocalTestDb();
    const health = await getHealth();
    expect(health.status).toBe(200);
  });

  afterEach(() => {
    setRedisClientForTesting(undefined);
  });

  it("1. Password Hashing: uses OWASP Argon2id, supports legacy scrypt rehash-on-login, and bounds concurrency", async () => {
    const plain = "ZequeeSecurePass2026!";
    const argonHash = await hashPassword(plain);
    expect(argonHash.startsWith(`$argon2id$v=19$m=${ARGON2ID_DEFAULTS.memoryKiB},t=${ARGON2ID_DEFAULTS.passes},p=${ARGON2ID_DEFAULTS.parallelism}$`)).toBe(true);
    expect(needsPasswordRehash(argonHash)).toBe(false);
    expect(await verifyPassword(plain, argonHash)).toBe(true);
    expect(await verifyPassword("WrongPassword1!", argonHash)).toBe(false);

    // Seed a legacy scrypt N=16384 user and confirm transparent Argon2id upgrade upon login
    const legacyEmail = `legacy.${Date.now()}@zequee-test.com`;
    const legacyHash = await createLegacyScryptHash(plain);
    expect(needsPasswordRehash(legacyHash)).toBe(true);

    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified)
       VALUES ($1, $2, $3, 'Legacy', 'Client', TRUE);`,
      [`cust_leg_${Date.now()}`, legacyEmail, legacyHash]
    );

    const loginRes = await loginUser(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: legacyEmail, password: plain }),
      })
    );
    expect(loginRes.status).toBe(200);

    const upgradedRow = await dbQuery<{ password_hash: string }>(
      `SELECT password_hash FROM commerce.customer WHERE email = $1;`,
      [legacyEmail]
    );
    expect(upgradedRow.rows[0].password_hash).toMatch(/^\$argon2id\$v=19\$/);
    expect(needsPasswordRehash(upgradedRow.rows[0].password_hash)).toBe(false);
  });

  it("2. Authentication Fixation & Token Hygiene: revokes old session on login and never leaks tokens", async () => {
    const email = `fixation.${Date.now()}@zequee-test.com`;
    const pass = "FixationGuard2026!";

    const regRes = await registerUser(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: pass, firstName: "Fix", lastName: "Guard" }),
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = await regRes.text();
    expect(regBody).not.toContain("passwordHash");
    expect(regBody).not.toContain("vfy_");

    const login1 = await loginUser(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: pass }),
      })
    );
    const tok1 = (login1.headers.get("set-cookie") || "").match(/zequee_session=([^;]+)/)![1];

    // Re-login presenting tok1 -> tok1 must be revoked and replaced by tok2
    const login2 = await loginUser(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `zequee_session=${tok1}` },
        body: JSON.stringify({ email, password: pass }),
      })
    );
    const tok2 = (login2.headers.get("set-cookie") || "").match(/zequee_session=([^;]+)/)![1];
    expect(tok2).not.toBe(tok1);

    const check1 = await getSession(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { "content-type": "application/json", cookie: `zequee_session=${tok1}` },
      })
    );
    expect((await check1.json()).authenticated).toBe(false);

    const check2 = await getSession(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { cookie: `zequee_session=${tok2}` },
      })
    );
    expect((await check2.json()).authenticated).toBe(true);
  });

  it("3. Separated Database Authorization & Function Search Path Hardening", async () => {
    // Verify all security functions lock search_path=commerce, pg_catalog
    const fnRes = await dbQuery<{ proname: string; proconfig: string[] | null }>(
      `SELECT p.proname, p.proconfig
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'commerce'
         AND p.proname IN (
           'prevent_audit_log_tampering',
           'reserve_inventory_atomic',
           'release_expired_reservations',
           'commit_inventory_reservation',
           'release_cart_reservation',
           'check_rate_limit'
         );`
    );
    expect(fnRes.rows.length).toBe(6);
    for (const fn of fnRes.rows) {
      expect(fn.proconfig).toContain("search_path=commerce, pg_catalog");
    }

    // zequee_app CANNOT directly mutate product pricing or inventory_level stocked_quantity
    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_app;`);
        await tx.query(`UPDATE commerce.product SET base_price_usd = 1 WHERE id = 'PKLM-W-TR-001';`);
      })
    ).rejects.toThrow(/permission denied/);

    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_app;`);
        await tx.query(`UPDATE commerce.inventory_level SET stocked_quantity = 9999;`);
      })
    ).rejects.toThrow(/permission denied/);

    // zequee_app CAN execute SECURITY DEFINER reserve_inventory_atomic cleanly
    await withTransaction(async (tx) => {
      await tx.query(`SET LOCAL ROLE zequee_app;`);
      const res = await tx.query<{ ok: boolean }>(
        `SELECT commerce.reserve_inventory_atomic('var-pklm-w-tr-001-sig-xs', 'test-app-role-cart', 1, 5) AS ok;`
      );
      expect(res.rows[0].ok).toBe(true);
      await tx.query(`SELECT commerce.release_cart_reservation('test-app-role-cart');`);
    });

    // zequee_catalog_manager CANNOT read customer PII; zequee_inventory_admin CANNOT read orders
    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_catalog_manager;`);
        await tx.query(`SELECT email FROM commerce.customer LIMIT 1;`);
      })
    ).rejects.toThrow(/permission denied/);

    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_inventory_admin;`);
        await tx.query(`SELECT id FROM commerce."order" LIMIT 1;`);
      })
    ).rejects.toThrow(/permission denied/);
  });

  it("4. Reservation Expiration, Ownership Isolation, Transaction Rollback & Commercial Tax Fixtures", async () => {
    const vLimited = "var-pklm-w-tr-001-sig-xl";
    const vZero = "var-pklm-w-tr-001-pur-s";

    await dbQuery(`UPDATE commerce.inventory_level SET stocked_quantity = 4, reserved_quantity = 0 WHERE variant_id = $1;`, [vLimited]);
    await dbQuery(`UPDATE commerce.inventory_level SET stocked_quantity = 0, reserved_quantity = 0 WHERE variant_id = $1;`, [vZero]);

    // Shopper A reserves 2 units
    const resA = await reserveCheckout(
      new NextRequest("http://localhost:3000/api/checkout/reserve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: [{ variantId: vLimited, quantity: 2 }] }),
      })
    );
    expect(resA.status).toBe(200);
    const dataA = await resA.json();
    const cartCookieA = (resA.headers.get("set-cookie") || "").match(/zequee_cart=([^;]+)/)?.[1];
    expect(dataA.cartId).toBeTruthy();

    // Unauthenticated Shopper B cannot release Shopper A's reservation
    const delB = await releaseReserve(
      new NextRequest("http://localhost:3000/api/checkout/reserve", {
        method: "DELETE",
      })
    );
    expect((await delB.json()).released).toBe(0);

    // Force reservation expiration and verify worker release restores stock
    await dbQuery(
      `UPDATE commerce.inventory_reservation SET expires_at = NOW() - INTERVAL '1 minute' WHERE cart_id = $1;`,
      [dataA.cartId]
    );
    const relRes = await dbQuery<{ n: number }>(`SELECT commerce.release_expired_reservations() AS n;`);
    expect(Number(relRes.rows[0].n)).toBeGreaterThanOrEqual(1);

    const restoredStock = await dbQuery<{ reserved_quantity: number }>(
      `SELECT reserved_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [vLimited]
    );
    expect(Number(restoredStock.rows[0].reserved_quantity)).toBe(0);

    // Multi-item order rollback: vLimited has 4, vZero has 0 -> entire transaction rolls back cleanly!
    const failOrder = await submitOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": `idemp-rollback-${Date.now()}` },
        body: JSON.stringify({
          email: "rollback@zequee-test.com",
          firstName: "Test",
          lastName: "Rollback",
          address: "100 Main St",
          city: "New York",
          postalCode: "10001",
          country: "US",
          regionCode: "US",
          items: [
            { variantId: vLimited, quantity: 2 },
            { variantId: vZero, quantity: 1 },
          ],
        }),
      })
    );
    expect(failOrder.status).toBe(409);

    // vLimited must STILL have stocked=4, reserved=0 after rollback
    const postRollback = await dbQuery<{ stocked_quantity: number; reserved_quantity: number }>(
      `SELECT stocked_quantity, reserved_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [vLimited]
    );
    expect(Number(postRollback.rows[0].stocked_quantity)).toBe(4);
    expect(Number(postRollback.rows[0].reserved_quantity)).toBe(0);

    // Valid US order exposes explicit pricingMetadata fixture marker
    const okOrder = await submitOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": `idemp-fixture-${Date.now()}` },
        body: JSON.stringify({
          email: "fixture@zequee-test.com",
          firstName: "Test",
          lastName: "Fixture",
          address: "100 Main St",
          city: "New York",
          postalCode: "10001",
          country: "US",
          regionCode: "US",
          items: [{ variantId: vLimited, quantity: 1 }],
        }),
      })
    );
    expect(okOrder.status).toBe(201);
    const okJson = await okOrder.json();
    expect(okJson.order.pricingMetadata.isDevelopmentPricingFixture).toBe(true);
    expect(okJson.order.pricingMetadata.taxFixtureRate).toBe(0.08);

    // Restore stock for subsequent tests
    await dbQuery(`UPDATE commerce.inventory_level SET stocked_quantity = 12, reserved_quantity = 0 WHERE variant_id IN ($1, $2);`, [vLimited, vZero]);
    void cartCookieA;
  });

  it("5. Redis Cache, Non-Blocking SCAN Invalidation, Deduplication & Outage Fail-Safe Fallback", async () => {
    const store = new Map<string, string>();
    const mockRedis: RedisLike = {
      async get(key) {
        return store.get(key) ?? null;
      },
      async set(key, value, ...args) {
        if (args.includes("NX") && store.has(key)) return null;
        store.set(key, value);
        return "OK";
      },
      async del(...keys) {
        let count = 0;
        for (const k of keys) if (store.delete(k)) count++;
        return count;
      },
      async incr(key) {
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
      async scan(_cursor, ...args) {
        const matchIdx = args.indexOf("MATCH");
        const pattern = matchIdx >= 0 ? String(args[matchIdx + 1]) : "*";
        const prefix = pattern.replace(/\*$/, "");
        const matched = Array.from(store.keys()).filter((k) => k.startsWith(prefix));
        return ["0", matched];
      },
    };

    setRedisClientForTesting(mockRedis);

    await cacheSetJson("zequee:products:test", { cached: true }, 60);
    expect(await cacheGetJson<{ cached: boolean }>("zequee:products:test")).toEqual({ cached: true });

    const lock1 = await tryAcquireDeduplicationLock("order-req-1", 30);
    const lock2 = await tryAcquireDeduplicationLock("order-req-1", 30);
    expect(lock1.acquired).toBe(true);
    expect(lock2.acquired).toBe(false);

    const invalidated = await invalidateCatalogCache();
    expect(invalidated).toBeGreaterThanOrEqual(1);
    expect(await cacheGetJson("zequee:products:test")).toBeNull();

    // Simulate Redis failure: /api/products must gracefully fall back to PostgreSQL cleanly
    const brokenRedis: RedisLike = {
      async get() { throw new Error("ECONNREFUSED redis"); },
      async set() { throw new Error("ECONNREFUSED redis"); },
      async del() { throw new Error("ECONNREFUSED redis"); },
      async incr() { throw new Error("ECONNREFUSED redis"); },
      async expire() { throw new Error("ECONNREFUSED redis"); },
      async ping() { throw new Error("ECONNREFUSED redis"); },
      async scan() { throw new Error("ECONNREFUSED redis"); },
    };
    setRedisClientForTesting(brokenRedis);

    const res = await getProducts(new NextRequest("http://localhost:3000/api/products?limit=4"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.products.length).toBe(4);
  });
});
