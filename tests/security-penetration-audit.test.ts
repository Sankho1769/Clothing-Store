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
import { PATCH as adminPatchOrder } from "../src/app/api/admin/orders/route";
import { GET as getAdminOutbox } from "../src/app/api/admin/outbox/route";
import { POST as passwordReset } from "../src/app/api/auth/password-reset/route";
import {
  processOutboxBatch,
  runExpiredPendingOrdersSweep,
  runExpiredUnresolvedOrdersSweep,
} from "../src/lib/workers/outbox-processor";
import { dispatchOutboxDomainEvent } from "../src/lib/notifications/email";
import {
  getImageProcessorStats,
  isCustomerPhotoProcessingEnabled,
  processAndValidateUploadedImage,
  resetImageProcessorPeakForTesting,
  validateUploadedImage,
} from "../src/lib/storage/media";
import { POST as reportCsp } from "../src/app/api/security/csp-report/route";
import { POST as webauthnRegisterOpts } from "../src/app/api/admin/auth/webauthn/register/options/route";
import { POST as webauthnRegisterVerify } from "../src/app/api/admin/auth/webauthn/register/verify/route";
import { POST as webauthnLoginOpts } from "../src/app/api/admin/auth/webauthn/login/options/route";
import { POST as webauthnLoginVerify } from "../src/app/api/admin/auth/webauthn/login/verify/route";
import {
  GET as webauthnListCreds,
  DELETE as webauthnDeleteCred,
} from "../src/app/api/admin/auth/webauthn/credentials/route";
import { GET as adminGetOverview } from "../src/app/api/admin/overview/route";
import nextConfig from "../next.config.mjs";
import sharp from "sharp";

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

  it("SEC-012: blocks PNG/JPEG decompression bombs and strips EXIF/XMP/tEXt metadata cleanly", async () => {
    const aal2Sa = await seedAdmin("super_admin", { aal: "aal2" });

    // Helper to build a PNG chunk
    const makePngChunk = (type: string, data: Buffer) => {
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32BE(data.length, 0);
      const typeBuf = Buffer.from(type, "ascii");
      const crcBuf = Buffer.alloc(4); // structural framing
      return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
    };
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const makeIhdr = (w: number, h: number) => {
      const d = Buffer.alloc(13);
      d.writeUInt32BE(w, 0);
      d.writeUInt32BE(h, 4);
      d[8] = 8;
      d[9] = 2;
      return makePngChunk("IHDR", d);
    };

    // 1. Decompression bomb PNG (20000x20000) MUST fail with 400
    const bombPng = Buffer.concat([pngSig, makeIhdr(20000, 20000), makePngChunk("IEND", Buffer.alloc(0))]);
    const bombRes = await adminValidateMedia(
      new NextRequest("http://localhost:3000/api/admin/media/validate", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "image/png",
          cookie: `zequee_admin_session=${aal2Sa.rawToken}`,
        },
        body: new Uint8Array(bombPng),
      })
    );
    expect(bombRes.status).toBe(400);

    // 2. PNG with embedded tEXt GPS metadata MUST strip metadata bytes
    const dirtyPng = Buffer.concat([
      pngSig,
      makeIhdr(64, 64),
      makePngChunk("tEXt", Buffer.from("Comment\0GPS:37.77,-122.41")),
      makePngChunk("IEND", Buffer.alloc(0)),
    ]);
    const cleanPngRes = validateUploadedImage({
      bytes: dirtyPng,
      declaredMime: "image/png",
      purpose: "studio_private",
      ownerId: "cust_1",
      strictStructure: true,
    });
    expect(cleanPngRes.ok).toBe(true);
    if (cleanPngRes.ok) {
      expect(cleanPngRes.width).toBe(64);
      expect(cleanPngRes.height).toBe(64);
      expect(cleanPngRes.strippedMetadataBytes).toBeGreaterThan(0);
      expect(cleanPngRes.sanitizedBytes.includes(Buffer.from("GPS:37.77"))).toBe(false);
    }

    // 3. JPEG with APP1 EXIF marker MUST strip APP1 cleanly via API endpoint
    const jpegExif = Buffer.concat([
      Buffer.from([0xff, 0xd8]), // SOI
      Buffer.from([0xff, 0xe1, 0x00, 0x10]), // APP1 len=16 (2 len bytes + 14 payload bytes)
      Buffer.from("Exif\0\0GPS_DATA"), // 14 payload bytes -> total 18-byte APP1 segment
      Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x40, 0x00, 0x40, 0x01, 0x01, 0x11, 0x00]), // SOF0 64x64
      Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x00]), // SOS
      Buffer.from([0xff, 0xd9]), // EOI
    ]);
    const sanitizedJpeg = validateUploadedImage({
      bytes: jpegExif,
      declaredMime: "image/jpeg",
      purpose: "product_public",
      ownerId: aal2Sa.adminId,
      strictStructure: true,
    });
    expect(sanitizedJpeg.ok).toBe(true);
    if (sanitizedJpeg.ok) {
      expect(sanitizedJpeg.width).toBe(64);
      expect(sanitizedJpeg.height).toBe(64);
      expect(sanitizedJpeg.strippedMetadataBytes).toBe(18);
      expect(sanitizedJpeg.sanitizedBytes.includes(Buffer.from("GPS_DATA"))).toBe(false);
    }
  });

  it("SEC-013: expires stale pending_payment orders after 30m and restores stock once via sweeper", async () => {
    const variantId = "var-pklm-w-tr-001-sig-m";
    await dbQuery(
      `UPDATE commerce.inventory_level SET stocked_quantity = 8, reserved_quantity = 0 WHERE variant_id = $1;`,
      [variantId]
    );

    const ordRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "Idempotency-Key": `idemp-hoard-${Date.now()}` },
        body: {
          email: "hoard@zequee-test.com",
          firstName: "Max",
          lastName: "H",
          address: "221B Baker St",
          city: "London",
          postalCode: "NW1 6XE",
          country: "GB",
          regionCode: "US",
          items: [{ variantId, quantity: 5 }],
        },
      })
    );
    expect(ordRes.status).toBe(201);
    const { order } = await ordRes.json();

    const afterCommit = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(afterCommit.rows[0].stocked_quantity).toBe(3);

    // Order created <30m ago MUST NOT expire prematurely
    expect(await runExpiredPendingOrdersSweep(30)).toBe(0);

    // Age order beyond 30m -> sweeper cancels order, cancels payment_record, restores stock once
    await dbQuery(
      `UPDATE commerce."order" SET created_at = NOW() - INTERVAL '45 minutes' WHERE id = $1;`,
      [order.id]
    );
    const expiredCount = await withTransaction(async (tx) => {
      await tx.query(`SET LOCAL ROLE zequee_worker;`);
      const res = await tx.query<{ expired: number }>(
        `SELECT commerce.expire_unpaid_pending_orders(30) AS expired;`
      );
      return Number(res.rows[0]?.expired ?? 0);
    });
    expect(expiredCount).toBe(1);

    const ordAfter = await dbQuery<{ status: string }>(
      `SELECT status FROM commerce."order" WHERE id = $1;`,
      [order.id]
    );
    expect(ordAfter.rows[0].status).toBe("cancelled");

    const stockAfter = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(stockAfter.rows[0].stocked_quantity).toBe(8);

    // Runtime zequee_app role MUST be denied direct execution of worker sweeper
    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_app;`);
        await tx.query(`SELECT commerce.expire_unpaid_pending_orders(30);`);
      })
    ).rejects.toThrow(/permission denied/);
  });

  it("SEC-018, SEC-019 & SEC-020: closes RBAC piggyback bypass in PATCH /api/admin/orders, unpaid webhook refund corruption, outbox RBAC, and suspended password resets", async () => {
    // 1. Order setup
    const ordRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "Idempotency-Key": `idemp-rbac-${Date.now()}` },
        body: {
          email: "rbac@zequee-test.com",
          firstName: "Clara",
          lastName: "R",
          address: "10 Rue Royale",
          city: "Paris",
          postalCode: "75008",
          country: "FR",
          regionCode: "US",
          items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
        },
      })
    );
    expect(ordRes.status).toBe(201);
    const { order } = await ordRes.json();

    // 2. SEC-019: Signed payment.refund_failed / payment.refunded against unpaid pending_payment order MUST NOT corrupt state
    const prevSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = "zequee_test_webhook_secret_32_bytes_min";
    try {
      const makeWebhookReq = (eventId: string, type: "payment.refunded" | "payment.refund_failed") => {
        const payload = JSON.stringify({
          id: eventId,
          provider: "sandbox_gateway",
          type,
          data: {
            orderId: order.id,
            providerIntentId: `pi_forged_${Date.now()}`,
            currency: "USD",
            amountUsdCents: order.totalUsdCents,
            refundedUsdCents: order.totalUsdCents,
          },
        });
        const ts = Math.floor(Date.now() / 1000);
        const sig = crypto
          .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET!)
          .update(`${ts}.${payload}`)
          .digest("hex");
        return new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-zequee-payment-signature": `t=${ts},v1=${sig}`,
          },
          body: payload,
        });
      };

      const r1 = await paymentWebhook(makeWebhookReq(`evt_rf_unpaid_${Date.now()}`, "payment.refund_failed"));
      expect((await r1.json()).note).toBe("out_of_order_ignored");
      const r2 = await paymentWebhook(makeWebhookReq(`evt_ref_unpaid_${Date.now()}`, "payment.refunded"));
      expect((await r2.json()).note).toBe("out_of_order_ignored");

      const payRow = await dbQuery<{ status: string }>(
        `SELECT status FROM commerce.payment_record WHERE order_id = $1;`,
        [order.id]
      );
      expect(payRow.rows[0].status).toBe("requires_provider_approval");
    } finally {
      if (prevSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET;
      else process.env.PAYMENT_WEBHOOK_SECRET = prevSecret;
    }

    // 3. SEC-018: finance_operator (has orders:refund, lacks orders:fulfill) MUST NOT piggyback status:'paid' via returnAction
    const finAdmin = await seedAdmin("finance_operator", { aal: "aal2" });
    const retId = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO commerce.return_request (id, order_id, reason, status, requested_refund_cents)
       VALUES ($1, $2, 'Defective seam test', 'received', 1000);`,
      [retId, order.id]
    );

    const piggybackRes = await adminPatchOrder(
      makeReq("http://localhost:3000/api/admin/orders", {
        method: "PATCH",
        cookies: { zequee_admin_session: finAdmin.rawToken },
        body: {
          orderId: order.id,
          status: "paid",
          returnAction: { returnId: retId, nextStatus: "refund_submitted", approvedRefundCents: 1000 },
        },
      })
    );
    expect(piggybackRes.status).toBe(403);

    const ordCheck = await dbQuery<{ status: string }>(
      `SELECT status FROM commerce."order" WHERE id = $1;`,
      [order.id]
    );
    expect(ordCheck.rows[0].status).toBe("pending_payment");

    // 4. SEC-020: GET /api/admin/outbox MUST reject roles lacking metrics:read (e.g., support_agent)
    const supAdmin = await seedAdmin("support_agent", { aal: "aal2" });
    const outboxDenied = await getAdminOutbox(
      makeReq("http://localhost:3000/api/admin/outbox", {
        cookies: { zequee_admin_session: supAdmin.rawToken },
      })
    );
    expect(outboxDenied.status).toBe(403);

    // 5. SEC-020: Suspended customer MUST NOT issue password reset tokens
    const susId = `cust_${crypto.randomBytes(6).toString("hex")}`;
    const susEmail = `susp-reset.${susId}@zequee-test.com`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified, is_active)
       VALUES ($1, $2, 'hash', 'Sus', 'P', TRUE, FALSE);`,
      [susId, susEmail]
    );
    const resetReq = await passwordReset(
      makeReq("http://localhost:3000/api/auth/password-reset", {
        method: "POST",
        body: { action: "request", email: susEmail },
      })
    );
    expect(resetReq.status).toBe(200);
    const tokRows = await dbQuery<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM commerce.auth_token WHERE customer_id = $1 AND purpose = 'password_reset';`,
      [susId]
    );
    expect(Number(tokRows.rows[0].count)).toBe(0);
  });

  it("V10.3-FIN: enforces authorized-vs-captured refunds, void on authorized cancel, refund queue on paid cancel, and late capture recovery", async () => {
    const custId = `cust_${crypto.randomBytes(6).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified)
       VALUES ($1, $2, 'hash', 'Vero', 'L', TRUE);`,
      [custId, `${custId}@zequee-test.com`]
    );
    const { rawToken } = await createCustomerSession(custId, makeReq("http://localhost:3000/api/auth/login"));

    const prevSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = "zequee_test_webhook_secret_32_bytes_min";
    const sendWh = async (orderId: string, type: string, intentId: string, amountUsdCents: number, extra: Record<string, unknown> = {}) => {
      const payload = JSON.stringify({
        id: `evt_${crypto.randomBytes(6).toString("hex")}`,
        provider: "sandbox_gateway",
        type,
        data: { orderId, providerIntentId: intentId, currency: "USD", amountUsdCents, ...extra },
      });
      const ts = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET!)
        .update(`${ts}.${payload}`)
        .digest("hex");
      return paymentWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-zequee-payment-signature": `t=${ts},v1=${sig}`,
          },
          body: payload,
        })
      );
    };

    try {
      // 1. Authorized order MUST reject refund submission & payment.refunded; customer cancel voids authorization
      const o1Res = await submitOrder(
        makeReq("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          cookies: { zequee_session: rawToken },
          headers: { "Idempotency-Key": `idemp-v103-auth-${Date.now()}` },
          body: {
            email: `${custId}@zequee-test.com`,
            firstName: "Vero",
            lastName: "L",
            address: "1 Place Vendome",
            city: "Paris",
            postalCode: "75001",
            country: "FR",
            regionCode: "US",
            items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
          },
        })
      );
      const { order: o1 } = await o1Res.json();
      expect((await sendWh(o1.id, "payment.authorized", `pi_auth_${o1.id}`, o1.totalUsdCents)).status).toBe(200);
      const badRefWh = await sendWh(o1.id, "payment.refunded", `pi_auth_${o1.id}`, o1.totalUsdCents, {
        refundedUsdCents: o1.totalUsdCents,
      });
      expect((await badRefWh.json()).note).toBe("out_of_order_ignored");

      const finAdmin = await seedAdmin("finance_operator", { aal: "aal2" });
      const retAuthId = crypto.randomUUID();
      await dbQuery(
        `INSERT INTO commerce.return_request (id, order_id, reason, status, requested_refund_cents)
         VALUES ($1, $2, 'Test auth refund block', 'received', 500);`,
        [retAuthId, o1.id]
      );
      const badAdminRef = await adminPatchOrder(
        makeReq("http://localhost:3000/api/admin/orders", {
          method: "PATCH",
          cookies: { zequee_admin_session: finAdmin.rawToken },
          body: {
            orderId: o1.id,
            returnAction: { returnId: retAuthId, nextStatus: "refund_submitted", approvedRefundCents: 500 },
          },
        })
      );
      expect(badAdminRef.status).toBe(409);

      const c1Res = await cancelOrder(
        makeReq(`http://localhost:3000/api/orders/${o1.id}/cancel`, {
          method: "POST",
          cookies: { zequee_session: rawToken },
        }),
        { params: Promise.resolve({ id: o1.id }) }
      );
      expect(c1Res.status).toBe(200);
      // V10.4: Authorization voiding stays 'void_pending' until authoritative provider webhook confirms
      const pr1Pending = await dbQuery<{ status: string }>(`SELECT status FROM commerce.payment_record WHERE order_id = $1;`, [o1.id]);
      expect(pr1Pending.rows[0].status).toBe("void_pending");

      expect((await sendWh(o1.id, "payment.voided", `pi_auth_${o1.id}`, o1.totalUsdCents)).status).toBe(200);
      const pr1Voided = await dbQuery<{ status: string }>(`SELECT status FROM commerce.payment_record WHERE order_id = $1;`, [o1.id]);
      expect(pr1Voided.rows[0].status).toBe("voided");

      // Also verify payment.void_failed escalates void_pending -> reconciliation_required
      const o1FailRes = await submitOrder(
        makeReq("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          cookies: { zequee_session: rawToken },
          headers: { "Idempotency-Key": `idemp-v104-voidfail-${Date.now()}` },
          body: {
            email: `${custId}@zequee-test.com`,
            firstName: "Vero",
            lastName: "L",
            address: "1 Place Vendome",
            city: "Paris",
            postalCode: "75001",
            country: "FR",
            regionCode: "US",
            items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
          },
        })
      );
      const { order: o1f } = await o1FailRes.json();
      await sendWh(o1f.id, "payment.authorized", `pi_vf_${o1f.id}`, o1f.totalUsdCents);
      await cancelOrder(
        makeReq(`http://localhost:3000/api/orders/${o1f.id}/cancel`, {
          method: "POST",
          cookies: { zequee_session: rawToken },
        }),
        { params: Promise.resolve({ id: o1f.id }) }
      );
      expect(
        (await sendWh(o1f.id, "payment.void_failed", `pi_vf_${o1f.id}`, o1f.totalUsdCents, { failureReason: "Gateway timeout" })).status
      ).toBe(200);
      const pr1f = await dbQuery<{ status: string }>(`SELECT status FROM commerce.payment_record WHERE order_id = $1;`, [o1f.id]);
      expect(pr1f.rows[0].status).toBe("reconciliation_required");

      // 2. Captured ('paid') order cancel queues refund_pending + ORDER_CANCELLED_REFUND_REQUIRED
      const o2Res = await submitOrder(
        makeReq("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          cookies: { zequee_session: rawToken },
          headers: { "Idempotency-Key": `idemp-v103-paid-${Date.now()}` },
          body: {
            email: `${custId}@zequee-test.com`,
            firstName: "Vero",
            lastName: "L",
            address: "1 Place Vendome",
            city: "Paris",
            postalCode: "75001",
            country: "FR",
            regionCode: "US",
            items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
          },
        })
      );
      const { order: o2 } = await o2Res.json();
      expect((await sendWh(o2.id, "payment.captured", `pi_cap_${o2.id}`, o2.totalUsdCents)).status).toBe(200);
      const c2Res = await cancelOrder(
        makeReq(`http://localhost:3000/api/orders/${o2.id}/cancel`, {
          method: "POST",
          cookies: { zequee_session: rawToken },
        }),
        { params: Promise.resolve({ id: o2.id }) }
      );
      expect(c2Res.status).toBe(200);
      const pr2 = await dbQuery<{ status: string; refund_pending_cents: number }>(
        `SELECT status, refund_pending_cents FROM commerce.payment_record WHERE order_id = $1;`,
        [o2.id]
      );
      expect(pr2.rows[0].status).toBe("refund_pending");
      expect(Number(pr2.rows[0].refund_pending_cents)).toBe(o2.totalUsdCents);

      // 3. Delayed payment.captured arriving on cancelled order MUST trigger LATE_PAYMENT_CAPTURED_REQUIRES_REFUND
      const o3Res = await submitOrder(
        makeReq("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          cookies: { zequee_session: rawToken },
          headers: { "Idempotency-Key": `idemp-v103-late-${Date.now()}` },
          body: {
            email: `${custId}@zequee-test.com`,
            firstName: "Vero",
            lastName: "L",
            address: "1 Place Vendome",
            city: "Paris",
            postalCode: "75001",
            country: "FR",
            regionCode: "US",
            items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
          },
        })
      );
      const { order: o3 } = await o3Res.json();
      await cancelOrder(
        makeReq(`http://localhost:3000/api/orders/${o3.id}/cancel`, {
          method: "POST",
          cookies: { zequee_session: rawToken },
        }),
        { params: Promise.resolve({ id: o3.id }) }
      );
      const lateWhRes = await sendWh(o3.id, "payment.captured", `pi_late_${o3.id}`, o3.totalUsdCents);
      expect(lateWhRes.status).toBe(200);
      const lateEvt = await dbQuery<{ id: string; event_type: string; payload: Record<string, unknown> }>(
        `SELECT id, event_type, payload FROM commerce.outbox_event WHERE aggregate_id = $1 AND event_type = 'LATE_PAYMENT_CAPTURED_REQUIRES_REFUND';`,
        [o3.id]
      );
      expect(lateEvt.rows.length).toBe(1);

      // V10.4: Outbox worker executes recovery events cleanly & idempotently without double-dispatch
      const batchRes = await processOutboxBatch({ batchSize: 50 });
      expect(batchRes.published).toBeGreaterThanOrEqual(1);
      const replayRecovery = await dispatchOutboxDomainEvent({
        id: lateEvt.rows[0].id,
        aggregateId: o3.id,
        eventType: lateEvt.rows[0].event_type,
        idempotencyKey: `outbox:${lateEvt.rows[0].id}:${lateEvt.rows[0].event_type}`,
        payload: lateEvt.rows[0].payload,
        leaseToken: "replay-check",
      });
      expect(replayRecovery.channel).toBe("recovery");
      expect(replayRecovery.applied).toBe(false); // Already dispatched once -> idempotently skipped!
    } finally {
      if (prevSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET;
      else process.env.PAYMENT_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("V10.3-EXP & RBAC: skips unresolved gateway intents during expiration, drains >50 backlog without double-restock, blocks zequee_admin_auth from sweeper, protects last super_admin & soft-deleted accounts", async () => {
    const variantId = "var-pklm-w-tr-001-sig-m";
    await dbQuery(`UPDATE commerce.inventory_level SET stocked_quantity = 100, reserved_quantity = 0 WHERE variant_id = $1;`, [variantId]);

    // 1. Order with unresolved non-failed provider_intent_id MUST NOT be expired/restocked
    const unresRes = await submitOrder(
      makeReq("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "Idempotency-Key": `idemp-v103-unres-${Date.now()}` },
        body: {
          email: "unres@zequee-test.com",
          firstName: "A",
          lastName: "B",
          address: "10 St",
          city: "NYC",
          postalCode: "10001",
          country: "US",
          regionCode: "US",
          items: [{ variantId, quantity: 2 }],
        },
      })
    );
    const { order: unresOrd } = await unresRes.json();
    await dbQuery(
      `UPDATE commerce."order" SET created_at = NOW() - INTERVAL '60 minutes' WHERE id = $1;`,
      [unresOrd.id]
    );
    await dbQuery(
      `UPDATE commerce.payment_record SET provider_intent_id = 'pi_unresolved_v103', status = 'requires_payment_method' WHERE order_id = $1;`,
      [unresOrd.id]
    );
    expect(await runExpiredPendingOrdersSweep(30, 5)).toBe(0);
    const unresCheck = await dbQuery<{ status: string }>(`SELECT status FROM commerce."order" WHERE id = $1;`, [unresOrd.id]);
    expect(unresCheck.rows[0].status).toBe("pending_payment");

    // 2. zequee_admin_auth role MUST be denied EXECUTE on expire_unpaid_pending_orders
    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_admin_auth;`);
        await tx.query(`SELECT commerce.expire_unpaid_pending_orders(30);`);
      })
    ).rejects.toThrow(/permission denied/);

    // 3. Seed 55 stale unpaid orders (backlog > 50 LIMIT) -> bounded loop drains all 55 cleanly and restores exact 55 qty
    for (let i = 0; i < 55; i++) {
      const bId = `ORD-V103-BG-${i}-${crypto.randomBytes(4).toString("hex")}`;
      await dbQuery(
        `INSERT INTO commerce."order" (id, idempotency_key, customer_email, customer_name, shipping_address, subtotal_usd_cents, total_usd_cents, status, created_at)
         VALUES ($1, $2, 'bg@zequee-test.com', 'BG Client', '{}'::jsonb, 1000, 1000, 'pending_payment', NOW() - INTERVAL '60 minutes');`,
        [bId, `idemp-bg-${bId}`]
      );
      await dbQuery(
        `INSERT INTO commerce.order_item (id, order_id, product_id, variant_id, sku, product_title, size, color_name, unit_price_usd_cents, quantity, line_total_usd_cents)
         VALUES ($1, $2, 'PKLM-W-TR-001', $3, 'SKU-BG', 'Coat', 'M', 'Black', 1000, 1, 1000);`,
        [crypto.randomUUID(), bId, variantId]
      );
      await dbQuery(
        `UPDATE commerce.inventory_level SET stocked_quantity = stocked_quantity - 1 WHERE variant_id = $1;`,
        [variantId]
      );
    }
    const sweptTotal = await runExpiredPendingOrdersSweep(30, 5);
    expect(sweptTotal).toBe(55);
    const stockRestored = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(stockRestored.rows[0].stocked_quantity).toBe(98); // 100 - 2 held by unresOrd

    // V10.4: Hard SLA sweeper ensures unresolved gateway intents CANNOT reserve inventory indefinitely
    await dbQuery(
      `UPDATE commerce."order" SET created_at = NOW() - INTERVAL '180 minutes' WHERE id = $1;`,
      [unresOrd.id]
    );
    expect(await runExpiredUnresolvedOrdersSweep(120, 5)).toBe(1);
    const unresAfterSla = await dbQuery<{ status: string }>(`SELECT status FROM commerce."order" WHERE id = $1;`, [unresOrd.id]);
    expect(unresAfterSla.rows[0].status).toBe("cancelled");
    const payAfterSla = await dbQuery<{ status: string }>(`SELECT status FROM commerce.payment_record WHERE order_id = $1;`, [unresOrd.id]);
    expect(payAfterSla.rows[0].status).toBe("reconciliation_required");
    const stockFinal = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(stockFinal.rows[0].stocked_quantity).toBe(100);

    // 4. Empty staff PATCH & last super_admin protection & deleted customer non-reactivation
    const sa1 = await seedAdmin("super_admin", { aal: "aal2" });
    const sa2 = await seedAdmin("super_admin", { aal: "aal2" });
    const emptyPatch = await adminPatchStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        cookies: { zequee_admin_session: sa1.rawToken },
        body: { adminId: sa2.adminId },
      })
    );
    expect(emptyPatch.status).toBe(400);

    // Clear seed admins except sa1/sa2, then demote sa2 leaving sa1 as last super_admin, then attempt disabling sa1 from another caller fails 409
    await dbQuery(`DELETE FROM commerce.admin_user WHERE id NOT IN ($1, $2);`, [sa1.adminId, sa2.adminId]);
    const demote2 = await adminPatchStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        cookies: { zequee_admin_session: sa1.rawToken },
        body: { adminId: sa2.adminId, isActive: false },
      })
    );
    expect(demote2.status).toBe(200);
    const supportCaller = await seedAdmin("support_agent", { aal: "aal2" });
    await dbQuery(`UPDATE commerce.admin_user SET role = 'super_admin' WHERE id = $1;`, [supportCaller.adminId]);
    // Exactly 2 active super_admins remain (sa1 & supportCaller): concurrent mutual deactivation MUST leave 1 alive (200 + 409)
    const [conc1, conc2] = await Promise.all([
      adminPatchStaff(
        makeReq("http://localhost:3000/api/admin/staff", {
          method: "PATCH",
          cookies: { zequee_admin_session: sa1.rawToken },
          body: { adminId: supportCaller.adminId, isActive: false },
        })
      ),
      adminPatchStaff(
        makeReq("http://localhost:3000/api/admin/staff", {
          method: "PATCH",
          cookies: { zequee_admin_session: supportCaller.rawToken },
          body: { adminId: sa1.adminId, isActive: false },
        })
      ),
    ]);
    const statuses = [conc1.status, conc2.status].sort((a, b) => a - b);
    expect(statuses[0]).toBe(200);
    expect([401, 409]).toContain(statuses[1]);
    const activeSaCountRes = await dbQuery<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM commerce.admin_user WHERE role = 'super_admin' AND is_active = TRUE;`
    );
    expect(Number(activeSaCountRes.rows[0].count)).toBe(1);
    const survivingAdminToken = conc1.status === 200 ? sa1.rawToken : supportCaller.rawToken;

    // Deleted customer cannot be reactivated via admin customers PATCH
    const delCustId = `cust_del_${crypto.randomBytes(4).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified, is_active, deleted_at)
       VALUES ($1, $2, 'hash', 'Del', 'Usr', TRUE, FALSE, NOW());`,
      [delCustId, `deleted+${delCustId}@anonymized.zequee.invalid`]
    );
    const reactivateDel = await adminPatchCustomer(
      makeReq("http://localhost:3000/api/admin/customers", {
        method: "PATCH",
        cookies: { zequee_admin_session: survivingAdminToken },
        body: { customerId: delCustId, isActive: true },
      })
    );
    expect(reactivateDel.status).toBe(409);

    // Concurrent password-reset confirm invalidates ALL reset tokens, bumps session_epoch, and revokes existing session
    const rstCustId = `cust_rst_${crypto.randomBytes(4).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.customer (id, email, password_hash, first_name, last_name, is_verified)
       VALUES ($1, $2, 'oldhash', 'Rst', 'C', TRUE);`,
      [rstCustId, `${rstCustId}@zequee-test.com`]
    );
    const { rawToken: oldSessTok } = await createCustomerSession(rstCustId, makeReq("http://localhost:3000/api/auth/login"));
    const rawRst1 = `rst_${crypto.randomBytes(24).toString("hex")}`;
    const rawRst2 = `rst_${crypto.randomBytes(24).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.auth_token (id, customer_id, purpose, token_hash, expires_at)
       VALUES ($1, $2, 'password_reset', $3, NOW() + INTERVAL '30 minutes'),
              ($4, $2, 'password_reset', $5, NOW() + INTERVAL '30 minutes');`,
      [crypto.randomUUID(), rstCustId, hashToken(rawRst1), crypto.randomUUID(), hashToken(rawRst2)]
    );
    const confirm1 = await passwordReset(
      makeReq("http://localhost:3000/api/auth/password-reset", {
        method: "POST",
        body: { action: "confirm", token: rawRst1, newPassword: "BrandNewStrongPassword99!" },
      })
    );
    expect(confirm1.status).toBe(200);
    // Second reset token is immediately invalidated too, and old session rejected
    const confirm2 = await passwordReset(
      makeReq("http://localhost:3000/api/auth/password-reset", {
        method: "POST",
        body: { action: "confirm", token: rawRst2, newPassword: "AnotherStrongPassword99!" },
      })
    );
    expect(confirm2.status).toBe(400);
    expect(
      await resolveCustomerFromRequest(
        makeReq("http://localhost:3000/api/auth/session", { cookies: { zequee_session: oldSessTok } })
      )
    ).toBeNull();
  });

  it("V10.3-MEDIA & CSP: performs full sharp decode/re-encode metadata stripping, rejects corrupt compressed streams, keeps studio_private disabled, and tightens CSP", async () => {
    expect(isCustomerPhotoProcessingEnabled()).toBe(false);

    // 1. Real valid PNG with embedded EXIF metadata created via sharp
    const cleanSource = await sharp({
      create: { width: 32, height: 24, channels: 3, background: { r: 120, g: 20, b: 40 } },
    })
      .png()
      .toBuffer();

    const dirtyWithExif = await sharp(cleanSource)
      .withMetadata({ exif: { IFD0: { Copyright: "SECRET_GPS_TAG_ZEQUEE" } } })
      .png()
      .toBuffer();

    const processed = await processAndValidateUploadedImage({
      bytes: dirtyWithExif,
      declaredMime: "image/png",
      purpose: "product_public",
      ownerId: "adm_media_test",
    });
    expect(processed.ok).toBe(true);
    if (processed.ok) {
      expect(processed.width).toBe(32);
      expect(processed.height).toBe(24);
      expect(processed.strippedMetadataBytes).toBeGreaterThan(0);
      expect(processed.sanitizedBytes.includes(Buffer.from("SECRET_GPS_TAG_ZEQUEE"))).toBe(false);
    }

    // 2. Customer private upload remains blocked until Studio privacy gate passes
    const studioBlocked = await processAndValidateUploadedImage({
      bytes: cleanSource,
      declaredMime: "image/png",
      purpose: "studio_private",
      ownerId: "cust_123",
    });
    expect(studioBlocked.ok).toBe(false);

    // 3. Corrupt compressed IDAT stream inside syntactically valid PNG container MUST fail sharp decode with 400
    const corruptIdatPng = Buffer.from(cleanSource);
    const idatPos = corruptIdatPng.indexOf(Buffer.from("IDAT"));
    expect(idatPos).toBeGreaterThan(8);
    corruptIdatPng[idatPos + 6] ^= 0xff;
    corruptIdatPng[idatPos + 7] ^= 0xff;
    const aal2Sa = await seedAdmin("super_admin", { aal: "aal2" });
    const corruptRes = await adminValidateMedia(
      new NextRequest("http://localhost:3000/api/admin/media/validate", {
        method: "POST",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "image/png",
          cookie: `zequee_admin_session=${aal2Sa.rawToken}`,
        },
        body: new Uint8Array(corruptIdatPng),
      })
    );
    expect(corruptRes.status).toBe(400);

    // 4. Sharp bounded concurrency & fail-fast queue saturation verification (V10.4)
    resetImageProcessorPeakForTesting();
    const parallelImages = await Promise.all(
      Array.from({ length: 12 }, () =>
        processAndValidateUploadedImage({
          bytes: cleanSource,
          declaredMime: "image/png",
          purpose: "product_public",
          ownerId: "adm_load_test",
        })
      )
    );
    const statsAfter = getImageProcessorStats();
    expect(statsAfter.peakActive).toBeLessThanOrEqual(2);
    expect(statsAfter.active).toBe(0);
    expect(statsAfter.queued).toBe(0);
    // 2 active + 8 max queue = 10 processed cleanly, remaining 2 fail fast with queue saturation!
    expect(parallelImages.filter((r) => r.ok).length).toBe(10);
    expect(parallelImages.filter((r) => !r.ok && r.error.includes("queue saturated")).length).toBe(2);

    // 4b. Permit retention on timeout: timed-out caller rejects fast, but permit stays held until native work finishes!
    let resolveSlowHook!: () => void;
    const slowHookPromise = new Promise<void>((res) => {
      resolveSlowHook = res;
    });
    const timedOut = await processAndValidateUploadedImage({
      bytes: cleanSource,
      declaredMime: "image/png",
      purpose: "product_public",
      ownerId: "adm_timeout_test",
      deadlineMsForTesting: 25,
      decodeHookForTesting: () => slowHookPromise,
    });
    expect(timedOut.ok).toBe(false);
    expect(getImageProcessorStats().active).toBe(1); // Permit MUST remain held while native work is un-settled!
    resolveSlowHook();
    await new Promise((r) => setTimeout(r, 40));
    expect(getImageProcessorStats().active).toBe(0); // Permit released cleanly once native work terminates!

    // 5. CSP excludes broad https: wildcard, enforces frame-src 'none', script-src-attr 'none', strict API CSP & tests csp-report endpoint
    const hdrGroups = await nextConfig.headers();
    const globalHeaders = hdrGroups[0].headers;
    const cspHeader = globalHeaders.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    expect(cspHeader).toContain("img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com");
    expect(cspHeader).toContain("connect-src 'self' blob: https://images.unsplash.com https://res.cloudinary.com");
    expect(cspHeader).toContain("frame-src 'none'");
    expect(cspHeader).toContain("manifest-src 'self'");
    expect(cspHeader).toContain("script-src-attr 'none'");
    expect(cspHeader).not.toMatch(/connect-src[^;]*\shttps:(?!\/\/)/);
    expect(cspHeader).not.toMatch(/img-src[^;]*\shttps:(?!\/\/)/);
    expect(cspHeader).toContain("report-uri /api/security/csp-report");
    const apiHeaderRule = hdrGroups.find((g) => g.source === "/api/:path*");
    expect(
      apiHeaderRule?.headers.find((h) => h.key === "Content-Security-Policy")?.value
    ).toContain("default-src 'none'");

    const cspReportOk = await reportCsp(
      makeReq("http://localhost:3000/api/security/csp-report", {
        method: "POST",
        headers: { "content-type": "application/csp-report" },
        body: {
          "csp-report": {
            "document-uri": "https://zequee.fashion/",
            "violated-directive": "connect-src",
            "blocked-uri": "https://blocked.example.com",
          },
        },
      })
    );
    expect(cspReportOk.status).toBe(204);
  });

  it("V10.4-WEBAUTHN: verifies @simplewebauthn/server registration, assertion AAL2 upgrade, untrusted-host block, ownership binding, replay block, origin lock, UV check, and cloned signCount guard", async () => {
    const aal2Admin = await seedAdmin("super_admin", { aal: "aal2" });
    const otherAdmin = await seedAdmin("super_admin", { aal: "aal1" });

    // 0. Untrusted spoofed Host header MUST be blocked when issuing WebAuthn challenge options
    const badHostRes = await webauthnRegisterOpts(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/register/options", {
        method: "POST",
        headers: { host: "evil-phish.example", origin: "http://localhost:3000" },
        cookies: { zequee_admin_session: aal2Admin.rawToken },
        body: {},
      })
    );
    expect(badHostRes.status).toBe(400);

    // Minimal CBOR encoder for synthetic WebAuthn hardware authenticator fixture
    const cborBytes = (b: Buffer): Buffer => {
      const hdr =
        b.length < 24
          ? Buffer.from([0x40 | b.length])
          : b.length < 256
            ? Buffer.from([0x58, b.length])
            : Buffer.from([0x59, b.length >> 8, b.length & 0xff]);
      return Buffer.concat([hdr, b]);
    };
    const cborText = (s: string): Buffer => {
      const b = Buffer.from(s, "utf8");
      const hdr = Buffer.from([0x60 | b.length]);
      return Buffer.concat([hdr, b]);
    };
    const cborInt = (n: number): Buffer => {
      if (n >= 0 && n < 24) return Buffer.from([n]);
      const abs = -1 - n;
      return Buffer.from([0x20 | abs]);
    };

    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
    const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const xBuf = Buffer.from(jwk.x, "base64url");
    const yBuf = Buffer.from(jwk.y, "base64url");

    // COSE EC2 ES256 map: {1:2, 3:-7, -1:1, -2:x, -3:y}
    const coseMapBuf = Buffer.concat([
      Buffer.from([0xa5]),
      cborInt(1), cborInt(2),
      cborInt(3), cborInt(-7),
      cborInt(-1), cborInt(1),
      cborInt(-2), cborBytes(xBuf),
      cborInt(-3), cborBytes(yBuf),
    ]);

    const regOptsRes = await webauthnRegisterOpts(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/register/options", {
        method: "POST",
        cookies: { zequee_admin_session: aal2Admin.rawToken },
        body: {},
      })
    );
    expect(regOptsRes.status).toBe(200);
    const regOpts = await regOptsRes.json();

    const credIdRaw = crypto.randomBytes(16);
    const credIdB64Url = credIdRaw.toString("base64url");
    const rpIdHash = crypto.createHash("sha256").update(regOpts.publicKey.rp.id).digest();
    const lenBuf = Buffer.alloc(2);
    lenBuf.writeUInt16BE(credIdRaw.length, 0);
    const regAuthData = Buffer.concat([
      rpIdHash,
      Buffer.from([0x45]), // UP (0x01) + UV (0x04) + AT (0x40)
      Buffer.from([0, 0, 0, 1]), // signCount = 1
      Buffer.alloc(16, 0xaa), // AAGUID
      lenBuf,
      credIdRaw,
      coseMapBuf,
    ]);
    const attObj = Buffer.concat([
      Buffer.from([0xa3]),
      cborText("fmt"), cborText("none"),
      cborText("attStmt"), Buffer.from([0xa0]),
      cborText("authData"), cborBytes(regAuthData),
    ]);

    const regClientData = Buffer.from(
      JSON.stringify({
        type: "webauthn.create",
        challenge: regOpts.publicKey.challenge,
        origin: "http://localhost:3000",
      })
    ).toString("base64url");

    const regVerRes = await webauthnRegisterVerify(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/register/verify", {
        method: "POST",
        cookies: { zequee_admin_session: aal2Admin.rawToken },
        body: {
          challengeId: regOpts.challengeId,
          label: "YubiKey 5C Atelier",
          credential: {
            id: credIdB64Url,
            rawId: credIdB64Url,
            type: "public-key",
            clientExtensionResults: {},
            response: {
              clientDataJSON: regClientData,
              attestationObject: attObj.toString("base64url"),
              transports: ["usb"],
              publicKeyAlgorithm: -7,
            },
          },
        },
      })
    );
    expect(regVerRes.status).toBe(201);
    const { credential } = await regVerRes.json();

    // Create AAL1 session for the same admin and upgrade via WebAuthn assertion
    const aal1Token = `adms_${crypto.randomBytes(24).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.admin_session (id, admin_id, token_hash, aal, idle_expires_at, absolute_expires_at)
       VALUES ($1, $2, $3, 'aal1', NOW() + INTERVAL '5 minutes', NOW() + INTERVAL '10 minutes');`,
      [`asid_${crypto.randomBytes(8).toString("hex")}`, aal2Admin.adminId, hashToken(aal1Token)]
    );

    const signAssertion = (challenge: string, origin: string, flagsByte: number, signCount: number) => {
      const cdRaw = Buffer.from(
        JSON.stringify({ type: "webauthn.get", challenge, origin })
      );
      const cnt = Buffer.alloc(4);
      cnt.writeUInt32BE(signCount, 0);
      const ad = Buffer.concat([rpIdHash, Buffer.from([flagsByte]), cnt]);
      const signed = Buffer.concat([ad, crypto.createHash("sha256").update(cdRaw).digest()]);
      const sig = crypto.sign("sha256", signed, privateKey);
      return {
        id: credential.credentialId,
        rawId: credential.credentialId,
        type: "public-key" as const,
        clientExtensionResults: {},
        response: {
          clientDataJSON: cdRaw.toString("base64url"),
          authenticatorData: ad.toString("base64url"),
          signature: sig.toString("base64url"),
        },
      };
    };

    // Other admin with no enrolled keys MUST NOT borrow or query first admin's credential
    const otherOptsRes = await webauthnLoginOpts(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/login/options", {
        method: "POST",
        cookies: { zequee_admin_session: otherAdmin.rawToken },
        body: {},
      })
    );
    expect(otherOptsRes.status).toBe(400);

    // 1. Phished origin MUST fail and consume the challenge
    const opts1 = await (
      await webauthnLoginOpts(
        makeReq("http://localhost:3000/api/admin/auth/webauthn/login/options", {
          method: "POST",
          cookies: { zequee_admin_session: aal1Token },
          body: {},
        })
      )
    ).json();
    const phishRes = await webauthnLoginVerify(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/login/verify", {
        method: "POST",
        cookies: { zequee_admin_session: aal1Token },
        body: {
          challengeId: opts1.challengeId,
          credential: signAssertion(opts1.publicKey.challenge, "https://phish-zequee.evil", 0x05, 2),
        },
      })
    );
    expect(phishRes.status).toBe(401);

    // Replaying same challengeId MUST fail cleanly
    const replayRes = await webauthnLoginVerify(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/login/verify", {
        method: "POST",
        cookies: { zequee_admin_session: aal1Token },
        body: {
          challengeId: opts1.challengeId,
          credential: signAssertion(opts1.publicKey.challenge, "http://localhost:3000", 0x05, 2),
        },
      })
    );
    expect(replayRes.status).toBe(400);

    // 2. Cloned signCount (<= stored 1) MUST fail
    const opts2 = await (
      await webauthnLoginOpts(
        makeReq("http://localhost:3000/api/admin/auth/webauthn/login/options", {
          method: "POST",
          cookies: { zequee_admin_session: aal1Token },
          body: {},
        })
      )
    ).json();
    const cloneRes = await webauthnLoginVerify(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/login/verify", {
        method: "POST",
        cookies: { zequee_admin_session: aal1Token },
        body: {
          challengeId: opts2.challengeId,
          credential: signAssertion(opts2.publicKey.challenge, "http://localhost:3000", 0x05, 1),
        },
      })
    );
    expect(cloneRes.status).toBe(401);
    expect((await cloneRes.json()).code).toBe("WEBAUTHN_CLONED_AUTHENTICATOR");

    // 3. Valid assertion (UV=1, signCount=2) upgrades AAL1 -> AAL2 and rotated cookie accesses protected admin API
    const opts3 = await (
      await webauthnLoginOpts(
        makeReq("http://localhost:3000/api/admin/auth/webauthn/login/options", {
          method: "POST",
          cookies: { zequee_admin_session: aal1Token },
          body: {},
        })
      )
    ).json();
    const loginOkRes = await webauthnLoginVerify(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/login/verify", {
        method: "POST",
        cookies: { zequee_admin_session: aal1Token },
        body: {
          challengeId: opts3.challengeId,
          credential: signAssertion(opts3.publicKey.challenge, "http://localhost:3000", 0x05, 2),
        },
      })
    );
    expect(loginOkRes.status).toBe(200);
    const aal2WebAuthnCookie = loginOkRes.headers.get("set-cookie")?.match(/zequee_admin_session=([^;]+)/)?.[1];
    expect(aal2WebAuthnCookie).toBeTruthy();

    const overviewRes = await adminGetOverview(
      makeReq("http://localhost:3000/api/admin/overview", {
        cookies: { zequee_admin_session: aal2WebAuthnCookie! },
      })
    );
    expect(overviewRes.status).toBe(200);

    const listCredsRes = await webauthnListCreds(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/credentials", {
        cookies: { zequee_admin_session: aal2WebAuthnCookie! },
      })
    );
    expect(listCredsRes.status).toBe(200);
    expect((await listCredsRes.json()).credentials.length).toBe(1);

    // Revoking key succeeds because admin retains TOTP MFA fallback
    const delCredRes = await webauthnDeleteCred(
      makeReq("http://localhost:3000/api/admin/auth/webauthn/credentials", {
        method: "DELETE",
        cookies: { zequee_admin_session: aal2WebAuthnCookie! },
        body: { credentialId: credential.id },
      })
    );
    expect(delCredRes.status).toBe(200);
  });
});
