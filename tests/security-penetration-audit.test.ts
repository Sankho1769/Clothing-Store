import crypto from "crypto";
import fs from "fs";
import path from "path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import * as dbPool from "../src/lib/db/pool";
import { dbQuery, resetLocalTestDb, withTransaction } from "../src/lib/db/pool";
import { generateTotpBase32Secret, generateTotpCode, encryptTotpSecret } from "../src/lib/auth/admin-mfa";
import { createCustomerSession, hashToken, resolveCustomerFromRequest } from "../src/lib/auth/session";
import { hashPassword } from "../src/lib/auth/password";
import { setRedisClientForTesting, type RedisLike } from "../src/lib/cache/redis";
import { enforceRateLimit } from "../src/lib/security/http";
import { proxy } from "../src/proxy";
import robots from "../src/app/robots";
import { ProductJsonLd } from "../src/components/seo/JsonLd";
import { POST as registerCustomer } from "../src/app/api/auth/register/route";
import { POST as loginCustomer } from "../src/app/api/auth/login/route";
import { DELETE as deleteAccount } from "../src/app/api/account/route";
import { PATCH as adminPatchCustomer } from "../src/app/api/admin/customers/route";
import { POST as adminLogin } from "../src/app/api/admin/auth/login/route";
import { POST as adminMfaEnroll } from "../src/app/api/admin/auth/mfa/enroll/route";
import { PATCH as adminPatchStaff } from "../src/app/api/admin/staff/route";
import { POST as adminCreateProduct } from "../src/app/api/admin/products/route";
import { POST as adminValidateMedia } from "../src/app/api/admin/media/validate/route";
import { POST as addCartItem } from "../src/app/api/cart/items/route";
import { POST as submitOrder } from "../src/app/api/checkout/orders/route";
import { POST as cancelOrder } from "../src/app/api/orders/[id]/cancel/route";
import { POST as createPaymentIntent } from "../src/app/api/payments/intent/route";
import { POST as paymentWebhook } from "../src/app/api/webhooks/payment/route";

function createInMemoryRedis(): RedisLike {
  const store = new Map<string, string>();
  return {
    async get(k: string) {
      return store.get(k) ?? null;
    },
    async set(k: string, v: string) {
      store.set(k, v);
      return "OK";
    },
    async del(...keys: string[]) {
      let n = 0;
      for (const k of keys) if (store.delete(k)) n++;
      return n;
    },
    async incr(k: string) {
      const next = Number(store.get(k) || "0") + 1;
      store.set(k, String(next));
      return next;
    },
    async expire() {
      return 1;
    },
    async scan() {
      return ["0", Array.from(store.keys())];
    },
    async ping() {
      return "PONG";
    },
    async quit() {
      return "OK";
    },
  };
}

function makeReq(
  url: string,
  opts: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  } = {}
): NextRequest {
  const headers: Record<string, string> = {
    origin: "http://localhost:3000",
    ...(opts.headers ?? {}),
  };
  if (opts.body !== undefined && !headers["content-type"]) {
    headers["content-type"] = "application/json";
  }
  if (opts.cookies && Object.keys(opts.cookies).length > 0) {
    headers.cookie = Object.entries(opts.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

async function seedAdmin(
  role: string,
  opts: { mfaEnabled?: boolean; aal?: "aal1" | "aal2"; password?: string } = {}
) {
  const adminId = `adm_${crypto.randomBytes(6).toString("hex")}`;
  const email = `${role}.${adminId}@zequee.fashion`;
  const passwordHash = await hashPassword(opts.password ?? "AdminStrongPass123!");
  const secret = generateTotpBase32Secret();
  await dbQuery(
    `INSERT INTO commerce.admin_user (id, email, password_hash, role, mfa_enabled, totp_secret_encrypted, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, TRUE);`,
    [adminId, email, passwordHash, role, opts.mfaEnabled ?? true, encryptTotpSecret(secret)]
  );
  const rawToken = `adms_${crypto.randomBytes(24).toString("hex")}`;
  await dbQuery(
    `INSERT INTO commerce.admin_session (
       id, admin_id, token_hash, aal, idle_expires_at, absolute_expires_at
     ) VALUES ($1, $2, $3, $4, NOW() + INTERVAL '30 minutes', NOW() + INTERVAL '4 hours');`,
    [`asid_${crypto.randomBytes(8).toString("hex")}`, adminId, hashToken(rawToken), opts.aal ?? "aal2"]
  );
  return { adminId, email, rawToken, secret };
}

describe("Enterprise Security Audit & Penetration Regression Suite", () => {
  beforeEach(async () => {
    setRedisClientForTesting(undefined);
    await resetLocalTestDb();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setRedisClientForTesting(undefined);
  });

  it("SEC-001: verifies Node 24+ Dockerfile parity, .dockerignore secret exclusion, and pinned GitHub Actions SHAs", () => {
    const dockerfile = fs.readFileSync(path.resolve(process.cwd(), "Dockerfile"), "utf8");
    expect(dockerfile).toContain("FROM node:24-alpine AS deps");
    expect(dockerfile).toContain("FROM node:24-alpine AS builder");
    expect(dockerfile).toContain("FROM node:24-alpine AS runner");
    expect(dockerfile).not.toContain("node:22-alpine");
    expect(dockerfile).toContain("USER nextjs");

    const dockerignore = fs.readFileSync(path.resolve(process.cwd(), ".dockerignore"), "utf8");
    expect(dockerignore).toContain(".env.*");
    expect(dockerignore).toContain(".git");
    expect(dockerignore).toContain(".certs");

    const ciYml = fs.readFileSync(path.resolve(process.cwd(), ".github/workflows/ci.yml"), "utf8");
    const actionUses = Array.from(ciYml.matchAll(/uses:\s*([^\s]+)/g)).map((m) => m[1]);
    expect(actionUses.length).toBeGreaterThanOrEqual(3);
    for (const ref of actionUses) {
      expect(ref).toMatch(/@[0-9a-f]{40}$/);
    }
  });

  it("SEC-002: immediately blocks login and cached Redis sessions when a customer is suspended or deleted", async () => {
    const redis = createInMemoryRedis();
    setRedisClientForTesting(redis);

    const password = "CustomerPass123!";
    const custId = `cust_${crypto.randomBytes(6).toString("hex")}`;
    const email = `sus.${custId}@zequee-test.com`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified)
       VALUES ($1, $2, $3, 'Nadia', 'V', TRUE);`,
      [custId, email, await hashPassword(password)]
    );

    const { rawToken } = await createCustomerSession(
      custId,
      makeReq("http://localhost:3000/api/auth/login")
    );
    const warmResolved = await resolveCustomerFromRequest(
      makeReq("http://localhost:3000/api/auth/session", { cookies: { zequee_session: rawToken } })
    );
    expect(warmResolved?.id).toBe(custId);

    const admin = await seedAdmin("support_agent");
    const suspRes = await adminPatchCustomer(
      makeReq("http://localhost:3000/api/admin/customers", {
        method: "PATCH",
        cookies: { zequee_admin_session: admin.rawToken },
        body: { customerId: custId, isActive: false },
      })
    );
    expect(suspRes.status).toBe(200);

    // Cached session in Redis MUST immediately fail even before 60s TTL expiry
    const postSuspSession = await resolveCustomerFromRequest(
      makeReq("http://localhost:3000/api/auth/session", { cookies: { zequee_session: rawToken } })
    );
    expect(postSuspSession).toBeNull();

    // Suspended customer CANNOT log back in with valid password
    const reloginRes = await loginCustomer(
      makeReq("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: { email, password },
      })
    );
    expect(reloginRes.status).toBe(401);

    // Reactivate, issue fresh session, soft-delete via /api/account, verify blocked cleanly
    await adminPatchCustomer(
      makeReq("http://localhost:3000/api/admin/customers", {
        method: "PATCH",
        cookies: { zequee_admin_session: admin.rawToken },
        body: { customerId: custId, isActive: true },
      })
    );
    const { rawToken: freshTok } = await createCustomerSession(
      custId,
      makeReq("http://localhost:3000/api/account")
    );
    const delRes = await deleteAccount(
      makeReq("http://localhost:3000/api/account", {
        method: "DELETE",
        cookies: { zequee_session: freshTok },
      })
    );
    expect(delRes.status).toBe(200);
    expect(
      await resolveCustomerFromRequest(
        makeReq("http://localhost:3000/api/auth/session", { cookies: { zequee_session: freshTok } })
      )
    ).toBeNull();
  });

  it("SEC-003: prevents exhausted/inactive promo code bypass and restores inventory once on order cancellation", async () => {
    await dbQuery(`UPDATE commerce.discount_code SET is_active = FALSE WHERE code = 'ZEQUEE10';`);

    const bypassedOrderRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "Idempotency-Key": `idemp-disc-${Date.now()}` },
        body: {
          email: "promo@zequee-test.com",
          firstName: "Anya",
          lastName: "K",
          address: "10 Bond Street",
          city: "London",
          postalCode: "W1S 4BP",
          country: "GB",
          regionCode: "US",
          discountCode: "ZEQUEE10",
          items: [{ variantId: "var-pklm-w-tr-001-sig-l", quantity: 1 }],
        },
      })
    );
    expect(bypassedOrderRes.status).toBe(409);

    const custId = `cust_${crypto.randomBytes(6).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified)
       VALUES ($1, $2, 'hash', 'Theo', 'M', TRUE);`,
      [custId, `${custId}@zequee-test.com`]
    );
    const { rawToken } = await createCustomerSession(
      custId,
      makeReq("http://localhost:3000/api/auth/login")
    );

    const variantId = "var-pklm-w-tr-001-sig-l";
    await dbQuery(
      `UPDATE commerce.inventory_level SET stocked_quantity = 10, reserved_quantity = 0 WHERE variant_id = $1;`,
      [variantId]
    );

    const ordRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        cookies: { zequee_session: rawToken },
        headers: { "Idempotency-Key": `idemp-canc-restock-${Date.now()}` },
        body: {
          email: `${custId}@zequee-test.com`,
          firstName: "Theo",
          lastName: "M",
          address: "10 Bond Street",
          city: "London",
          postalCode: "W1S 4BP",
          country: "GB",
          regionCode: "US",
          items: [{ variantId, quantity: 3 }],
        },
      })
    );
    expect(ordRes.status).toBe(201);
    const { order } = await ordRes.json();
    expect(order.id.length).toBeGreaterThanOrEqual(20); // >=80 bits entropy

    const afterCommit = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(afterCommit.rows[0].stocked_quantity).toBe(7);

    const cancel1 = await cancelOrder(
      makeReq(`http://localhost:3000/api/orders/${order.id}/cancel`, {
        method: "POST",
        cookies: { zequee_session: rawToken },
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(cancel1.status).toBe(200);

    const afterCancel = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(afterCancel.rows[0].stocked_quantity).toBe(10);

    // Repeat cancel MUST NOT double-restock
    await cancelOrder(
      makeReq(`http://localhost:3000/api/orders/${order.id}/cancel`, {
        method: "POST",
        cookies: { zequee_session: rawToken },
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    const afterReCancel = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(afterReCancel.rows[0].stocked_quantity).toBe(10);
  });

  it("SEC-004: enforces guest-cart payment intent ownership, blocks non-payable orders, and validates webhook currency", async () => {
    const addRes = await addCartItem(
      makeReq("http://localhost:3000/api/cart/items", {
        method: "POST",
        body: { productId: "PKLM-W-TR-001", variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 },
      })
    );
    expect(addRes.status).toBe(200);
    const guestCookie = addRes.headers.get("set-cookie")?.match(/zequee_cart=([^;]+)/)?.[1];
    expect(guestCookie).toBeTruthy();

    const ordRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        cookies: { zequee_cart: guestCookie! },
        headers: { "Idempotency-Key": `idemp-gpi-${Date.now()}` },
        body: {
          email: "guestpay@zequee-test.com",
          firstName: "Lina",
          lastName: "D",
          address: "5 Avenue Montaigne",
          city: "Paris",
          postalCode: "75008",
          country: "FR",
          regionCode: "US",
        },
      })
    );
    expect(ordRes.status).toBe(201);
    const { order } = await ordRes.json();

    const hijackRes = await createPaymentIntent(
      makeReq("http://localhost:3000/api/payments/intent", {
        method: "POST",
        headers: { "Idempotency-Key": `idemp-hijack-${Date.now()}` },
        body: { orderId: order.id },
      })
    );
    expect(hijackRes.status).toBe(403);

    const ownerPiRes = await createPaymentIntent(
      makeReq("http://localhost:3000/api/payments/intent", {
        method: "POST",
        cookies: { zequee_cart: guestCookie! },
        headers: { "Idempotency-Key": `idemp-owner-${Date.now()}` },
        body: { orderId: order.id },
      })
    );
    expect(ownerPiRes.status).toBe(200);

    await dbQuery(`UPDATE commerce."order" SET status = 'paid' WHERE id = $1;`, [order.id]);
    const paidPiRes = await createPaymentIntent(
      makeReq("http://localhost:3000/api/payments/intent", {
        method: "POST",
        cookies: { zequee_cart: guestCookie! },
        headers: { "Idempotency-Key": `idemp-stale-${Date.now()}` },
        body: { orderId: order.id },
      })
    );
    expect(paidPiRes.status).toBe(409);

    const prevSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = "zequee_test_webhook_secret_32_bytes_min";
    try {
      const payload = JSON.stringify({
        id: `evt_cur_${Date.now()}`,
        provider: "sandbox_gateway",
        type: "payment.captured",
        data: {
          orderId: order.id,
          providerIntentId: `pi_${Date.now()}`,
          currency: "JPY",
          amountUsdCents: order.totalUsdCents,
        },
      });
      const ts = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET)
        .update(`${ts}.${payload}`)
        .digest("hex");
      const whRes = await paymentWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-zequee-payment-signature": `t=${ts},v1=${sig}`,
          },
          body: payload,
        })
      );
      expect(whRes.status).toBe(422);
    } finally {
      if (prevSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET;
      else process.env.PAYMENT_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("SEC-005: enforces DB least-privilege role grants (outbox insert for zequee_admin_auth, SECURITY DEFINER discount consume)", async () => {
    await dbQuery(`SELECT COUNT(*) FROM commerce.discount_code;`);

    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_admin_auth;`);
        await tx.query(
          `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
           VALUES ('product', 'PKLM-W-TR-001', 'CATALOGUE_UPDATED', '{}'::jsonb);`
        );
      })
    ).resolves.not.toThrow();

    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_app;`);
        await tx.query(`UPDATE commerce.discount_code SET value = 99 WHERE code = 'ZEQUEE10';`);
      })
    ).rejects.toThrow(/permission denied/);

    const atomicRes = await withTransaction(async (tx) => {
      await tx.query(`SET LOCAL ROLE zequee_app;`);
      return tx.query<{ valid: boolean; normalized_code: string }>(
        `SELECT valid, normalized_code FROM commerce.consume_discount_atomic('ZEQUEE10', 10000, FALSE);`
      );
    });
    expect(atomicRes.rows[0].valid).toBe(true);
    expect(atomicRes.rows[0].normalized_code).toBe("ZEQUEE10");
  });

  it("SEC-006 & SEC-008: enforces anti-enumeration registration, admin lockout, self/super_admin guard, AAL2 MFA re-enroll, media cap, XSS URL check, and outage throttling", async () => {
    const dupEmail = `dup.${Date.now()}@zequee-test.com`;
    const firstReg = await registerCustomer(
      makeReq("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: { email: dupEmail, password: "StrongPassword123", firstName: "Eva", lastName: "S" },
      })
    );
    expect(firstReg.status).toBe(201);
    const secondReg = await registerCustomer(
      makeReq("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: { email: dupEmail, password: "OtherPassword123", firstName: "Eva", lastName: "S" },
      })
    );
    expect(secondReg.status).toBe(201);

    const adm = await seedAdmin("super_admin", {
      mfaEnabled: true,
      aal: "aal1",
      password: "RealAdminPassword123!",
    });
    for (let i = 0; i < 10; i++) {
      await adminLogin(
        makeReq("http://localhost:3000/api/admin/auth/login", {
          method: "POST",
          headers: { "x-forwarded-for": `10.10.0.${i + 10}` },
          body: { email: adm.email, password: "WrongPassword!" },
        })
      );
    }
    const lockedGoodRes = await adminLogin(
      makeReq("http://localhost:3000/api/admin/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": "10.10.0.99" },
        body: { email: adm.email, password: "RealAdminPassword123!" },
      })
    );
    expect(lockedGoodRes.status).toBe(401);

    const code = generateTotpCode(adm.secret);
    const reEnrollStep2 = await adminMfaEnroll(
      makeReq("http://localhost:3000/api/admin/auth/mfa/enroll", {
        method: "POST",
        cookies: { zequee_admin_session: adm.rawToken },
        body: { code },
      })
    );
    expect(reEnrollStep2.status).toBe(403);

    const aal2Sa = await seedAdmin("super_admin", { aal: "aal2" });
    const selfModRes = await adminPatchStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        cookies: { zequee_admin_session: aal2Sa.rawToken },
        body: { adminId: aal2Sa.adminId, role: "read_only_auditor" },
      })
    );
    expect(selfModRes.status).toBe(409);

    const badProdRes = await adminCreateProduct(
      makeReq("http://localhost:3000/api/admin/products", {
        method: "POST",
        cookies: { zequee_admin_session: aal2Sa.rawToken },
        body: {
          slug: "xss-test-coat",
          title: "XSS Test Coat",
          subtitle: "Silk Tailored",
          description: "Luxury editorial trench coat for security validation.",
          departmentId: "women",
          categoryId: "outerwear",
          collectionId: "signature",
          material: "Silk",
          careInstructions: "Dry clean",
          basePriceUsd: 500,
          initialImageUrl: "javascript:alert(1)",
        },
      })
    );
    expect(badProdRes.status).toBe(400);

    const oversizedReq = new NextRequest("http://localhost:3000/api/admin/media/validate", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "image/png",
        "content-length": String(9 * 1024 * 1024),
        cookie: `zequee_admin_session=${aal2Sa.rawToken}`,
      },
      body: new Uint8Array(16),
    });
    const mediaRes = await adminValidateMedia(oversizedReq);
    expect(mediaRes.status).toBe(413);

    // Dual outage (Redis down + DB down) MUST fail closed cleanly via bounded local rate limit
    const failingRedis: RedisLike = {
      async get() { throw new Error("down"); },
      async set() { throw new Error("down"); },
      async del() { throw new Error("down"); },
      async incr() { throw new Error("down"); },
      async expire() { throw new Error("down"); },
      async scan() { throw new Error("down"); },
      async ping() { throw new Error("down"); },
      async quit() { return "OK"; },
    };
    setRedisClientForTesting(failingRedis);
    vi.spyOn(dbPool, "dbQuery").mockRejectedValue(new Error("DB outage"));

    const scope = `outage_scope_${Date.now()}`;
    const testIpReq = makeReq("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "198.51.100.77" },
    });
    const r1 = await enforceRateLimit(testIpReq, scope, 2, 60);
    const r2 = await enforceRateLimit(testIpReq, scope, 2, 60);
    const r3 = await enforceRateLimit(testIpReq, scope, 2, 60);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
  });

  it("SEC-007: escapes JSON-LD against </script> XSS, enforces /api/orders no-store, admin X-Robots-Tag, and robots.txt exclusions", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductJsonLd, {
        product: {
          id: "P1",
          slug: "test-silk",
          title: 'Coat</script><script>alert("xss")</script>',
          subtitle: "Sub",
          description: "Desc </script>",
          department: "women",
          category: "outerwear",
          collection: "Signature",
          material: "Silk",
          careInstructions: "Dry clean",
          basePriceUSD: 10000,
          images: ["/campaigns/campaign-01-partywear.webp"],
          colors: [{ name: "Black", hex: "#000000" }],
          sizes: ["S"],
          variants: [],
          has3DModel: false,
          isNewArrival: true,
          isBestseller: false,
          isFeatured: true,
        },
      })
    );
    expect(html).not.toContain("</script><script>");
    expect(html).toContain("\\u003c/script\\u003e");

    const ordersProxyRes = proxy(new NextRequest("http://localhost:3000/api/orders/ZKQ-123"));
    expect(ordersProxyRes.headers.get("Cache-Control")).toContain("no-store");

    const adminProxyRes = proxy(new NextRequest("http://localhost:3000/admin"));
    expect(adminProxyRes.headers.get("X-Robots-Tag")).toContain("noindex");
    expect(adminProxyRes.headers.get("Cache-Control")).toContain("no-store");

    const rob = robots();
    const rules = Array.isArray(rob.rules) ? rob.rules[0] : rob.rules;
    expect(rules.disallow).toContain("/admin/");
    expect(rules.disallow).toContain("/dev-garments/");
  });
});
