import crypto from "crypto";
import { describe, it, expect, beforeAll } from "vitest";
import { NextRequest } from "next/server";
import { dbQuery, resetLocalTestDb, withTransaction } from "../src/lib/db/pool";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { applyMigrations } from "../src/lib/db/migrations";
import { seedCatalog } from "../src/lib/db/seed-catalog";
import { PRODUCTS } from "../src/lib/commerce/products-data";
import { GET as getProducts } from "../src/app/api/products/route";
import { GET as getHealth } from "../src/app/api/health/route";
import { POST as registerUser } from "../src/app/api/auth/register/route";
import { POST as loginUser } from "../src/app/api/auth/login/route";
import { POST as logoutUser } from "../src/app/api/auth/logout/route";
import { GET as getSession } from "../src/app/api/auth/session/route";
import { GET as getAccount } from "../src/app/api/account/route";
import { POST as addCartItem } from "../src/app/api/cart/items/route";
import { GET as fetchCart } from "../src/app/api/cart/route";
import { POST as addWishlist, GET as getWishlist, DELETE as deleteWishlist } from "../src/app/api/wishlist/route";
import { POST as submitOrder } from "../src/app/api/checkout/orders/route";
import { POST as createPaymentIntent } from "../src/app/api/payments/intent/route";
import { POST as handleWebhook } from "../src/app/api/webhooks/payment/route";

describe("Zequee Real PostgreSQL Commerce, Security & Concurrency Suite", () => {
  beforeAll(async () => {
    await resetLocalTestDb();
    // Bootstrap PGlite schema and 36-product demonstration catalogue
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
  });

  it("1. Catalogue Integrity & Seeding Repeatability: verifies exact 36 products and idempotent seed", async () => {
    expect(PRODUCTS.length).toBe(36);

    const dbCount = await dbQuery<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM commerce.product WHERE is_demo_catalogue = TRUE;`
    );
    expect(Number(dbCount.rows[0].count)).toBe(36);

    const deptCounts = await dbQuery<{ department_id: string; count: string }>(
      `SELECT department_id, COUNT(*)::text AS count FROM commerce.product GROUP BY department_id;`
    );
    const byDept = Object.fromEntries(deptCounts.rows.map((r) => [r.department_id, Number(r.count)]));
    expect(byDept).toEqual({ women: 16, men: 14, kids: 6 });

    // Re-running migrations & seed is repeatable/idempotent
    const migResult = await applyMigrations({
      query: (sql, params) => dbQuery(sql, params),
      exec: async (sql) => {
        await dbQuery(sql);
      },
    });
    expect(migResult.applied.length).toBe(0);

    const reseed = await seedCatalog({
      query: (sql, params) => dbQuery(sql, params),
      exec: async (sql) => {
        await dbQuery(sql);
      },
    });
    expect(reseed.productsSeeded).toBe(36);
  });

  it("2. TLS Verification Policy: enforces sslmode=verify-full for remote Supabase/Postgres hosts", () => {
    expect(() =>
      buildVerifiedPgPoolConfig("postgresql://user:pass@db.supabase.co:5432/postgres?sslmode=require")
    ).toThrow(/sslmode=verify-full/);

    expect(() =>
      buildVerifiedPgPoolConfig("postgresql://user:pass@db.supabase.co:5432/postgres?sslmode=disable")
    ).toThrow(/sslmode=verify-full/);

    expect(() =>
      buildVerifiedPgPoolConfig(
        "postgresql://user:pass@db.supabase.co:5432/postgres?sslmode=verify-full&rejectUnauthorized=false"
      )
    ).toThrow(/Certificate verification cannot be disabled/);

    const validRemote = buildVerifiedPgPoolConfig(
      "postgresql://zequee_app:secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=verify-full"
    );
    expect(validRemote.ssl).toEqual({ rejectUnauthorized: true });
    expect(validRemote.connectionString).not.toContain("sslmode=");
    expect(validRemote.statement_timeout).toBe(10000);
  });

  it("3. Least-Privilege Roles & Schema Isolation: denies anon and restricts zequee_app", async () => {
    // Public anon role must be blocked from commerce schema
    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE anon;`);
        await tx.query(`SELECT * FROM commerce.customer LIMIT 1;`);
      })
    ).rejects.toThrow(/permission denied/);

    // zequee_app can read published products but cannot access admin_user or schema_migrations
    await withTransaction(async (tx) => {
      await tx.query(`SET LOCAL ROLE zequee_app;`);
      const p = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM commerce.product;`);
      expect(Number(p.rows[0].count)).toBe(36);
    });

    await expect(
      withTransaction(async (tx) => {
        await tx.query(`SET LOCAL ROLE zequee_app;`);
        await tx.query(`SELECT * FROM commerce.admin_user LIMIT 1;`);
      })
    ).rejects.toThrow(/permission denied/);
  });

  it("4. Real DB Authentication, Session Revocation & Customer Isolation", async () => {
    const emailA = `alice.${Date.now()}@zequee-test.com`;
    const emailB = `bob.${Date.now()}@zequee-test.com`;
    const pass = "StrongAtelier2026!";

    // Register Customer A & B
    const regA = await registerUser(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emailA, password: pass, firstName: "Alice", lastName: "One" }),
      })
    );
    expect(regA.status).toBe(201);

    const regB = await registerUser(
      new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emailB, password: pass, firstName: "Bob", lastName: "Two" }),
      })
    );
    expect(regB.status).toBe(201);

    // Login Customer A
    const loginA = await loginUser(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emailA, password: pass }),
      })
    );
    expect(loginA.status).toBe(200);
    const cookieA = loginA.headers.get("set-cookie") || "";
    const sessionMatchA = cookieA.match(/zequee_session=([^;]+)/);
    expect(sessionMatchA).not.toBeNull();
    const tokenA = sessionMatchA![1];

    // Check active session resolves Customer A
    const sessResA = await getSession(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { "content-type": "application/json", cookie: `zequee_session=${tokenA}` },
      })
    );
    const sessDataA = await sessResA.json();
    expect(sessDataA.authenticated).toBe(true);
    expect(sessDataA.customer.email).toBe(emailA);

    // Wishlist isolation: Alice saves PKLM-W-TR-001; Bob cannot see Alice's wishlist
    const wishAdd = await addWishlist(
      new NextRequest("http://localhost:3000/api/wishlist", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `zequee_session=${tokenA}` },
        body: JSON.stringify({ productId: "PKLM-W-TR-001" }),
      })
    );
    expect(wishAdd.status).toBe(200);

    const loginB = await loginUser(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: emailB, password: pass }),
      })
    );
    const tokenB = (loginB.headers.get("set-cookie") || "").match(/zequee_session=([^;]+)/)![1];
    const bobWish = await getWishlist(
      new NextRequest("http://localhost:3000/api/wishlist", {
        headers: { cookie: `zequee_session=${tokenB}` },
      })
    );
    const bobWishData = await bobWish.json();
    expect(bobWishData.productIds).toEqual([]);

    // Cleanup Alice's wishlist item
    await deleteWishlist(
      new NextRequest("http://localhost:3000/api/wishlist?productId=PKLM-W-TR-001", {
        method: "DELETE",
        headers: { "content-type": "application/json", cookie: `zequee_session=${tokenA}` },
      })
    );

    // Account unauthenticated denied (401)
    const unauthAcc = await getAccount(new NextRequest("http://localhost:3000/api/account"));
    expect(unauthAcc.status).toBe(401);

    // Logout revokes session in PostgreSQL so reusing tokenA fails
    await logoutUser(
      new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: `zequee_session=${tokenA}` },
      })
    );
    const revokedSess = await getSession(
      new NextRequest("http://localhost:3000/api/auth/session", {
        headers: { "content-type": "application/json", cookie: `zequee_session=${tokenA}` },
      })
    );
    expect((await revokedSess.json()).authenticated).toBe(false);
  });

  it("5. Server-Authoritative Checkout, Idempotency & Zero-Oversell Concurrency", async () => {
    const variantId = "var-pklm-w-tr-001-sig-m";
    // Set controlled stock = 3 for concurrency test
    await dbQuery(
      `UPDATE commerce.inventory_level
       SET stocked_quantity = 3, reserved_quantity = 0
       WHERE variant_id = $1;`,
      [variantId]
    );

    const orderPayload = {
      email: "buyer@zequee-test.com",
      firstName: "Claire",
      lastName: "Laurent",
      address: "10 Rue de la Paix",
      city: "Paris",
      postalCode: "75001",
      country: "FR",
      regionCode: "US",
      // Attempt client price tampering (must be ignored by backend!)
      unitPriceUSD: 100,
      total: 100,
      items: [{ variantId, quantity: 2 }],
    };

    const idemp1 = `idemp-race-1-${Date.now()}`;
    const idemp2 = `idemp-race-2-${Date.now()}`;

    // Two concurrent shoppers attempt to buy 2 units each when only 3 exist
    const [res1, res2] = await Promise.all([
      submitOrder(
        new NextRequest("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          headers: { "content-type": "application/json", "Idempotency-Key": idemp1 },
          body: JSON.stringify(orderPayload),
        })
      ),
      submitOrder(
        new NextRequest("http://localhost:3000/api/checkout/orders", {
          method: "POST",
          headers: { "content-type": "application/json", "Idempotency-Key": idemp2 },
          body: JSON.stringify(orderPayload),
        })
      ),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const successRes = res1.status === 201 ? res1 : res2;
    const successIdemp = res1.status === 201 ? idemp1 : idemp2;
    const successBody = await successRes.json();

    // Server ignored tampered price (100) and enforced $680.00 x 2 = 136000 cents + 8% US tax (10880)
    expect(successBody.order.subtotalUsdCents).toBe(136000);
    expect(successBody.order.taxUsdCents).toBe(10880);
    expect(successBody.order.totalUsdCents).toBe(146880);

    // Remaining stock is exactly 1 (3 - 2 = 1), never negative!
    const stockCheck = await dbQuery<{ stocked_quantity: number; reserved_quantity: number }>(
      `SELECT stocked_quantity, reserved_quantity FROM commerce.inventory_level WHERE variant_id = $1;`,
      [variantId]
    );
    expect(Number(stockCheck.rows[0].stocked_quantity)).toBe(1);
    expect(Number(stockCheck.rows[0].reserved_quantity)).toBe(0);

    // Replay same idempotency key -> exact replay, stock remains 1!
    const replayRes = await submitOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": successIdemp },
        body: JSON.stringify(orderPayload),
      })
    );
    expect(replayRes.status).toBe(201);
    expect(replayRes.headers.get("x-idempotent-replay")).toBe("true");
    const replayBody = await replayRes.json();
    expect(replayBody.order.id).toBe(successBody.order.id);

    // Reusing idempotency key with DIFFERENT payload -> 409 conflict
    const mismatchRes = await submitOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": successIdemp },
        body: JSON.stringify({ ...orderPayload, items: [{ variantId, quantity: 1 }] }),
      })
    );
    expect(mismatchRes.status).toBe(409);

    // Restore stock for subsequent E2E tests
    await dbQuery(
      `UPDATE commerce.inventory_level SET stocked_quantity = 12, reserved_quantity = 0 WHERE variant_id = $1;`,
      [variantId]
    );
  });

  it("6. Payment Boundary & Signed Webhook Replay/Deduplication Verification", async () => {
    const orderRes = await submitOrder(
      new NextRequest("http://localhost:3000/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": `idemp-pay-${Date.now()}` },
        body: JSON.stringify({
          email: "pay@zequee-test.com",
          firstName: "Marco",
          lastName: "Rossi",
          address: "Via Montenapoleone 8",
          city: "Milan",
          postalCode: "20121",
          country: "IT",
          regionCode: "US",
          items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
        }),
      })
    );
    expect(orderRes.status).toBe(201);
    const { order } = await orderRes.json();

    // Payment intent boundary stays in unapproved boundary mode without provider approval
    const intentRes = await createPaymentIntent(
      new NextRequest("http://localhost:3000/api/payments/intent", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": `idemp-pi-${Date.now()}` },
        body: JSON.stringify({ orderId: order.id }),
      })
    );
    expect(intentRes.status).toBe(200);
    const intentData = await intentRes.json();
    expect(intentData.amountUsdCents).toBe(order.totalUsdCents);
    expect(intentData.paymentBoundary.mode).toBe("unapproved_boundary");

    // Signed webhook test
    const prevSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = "zequee_test_webhook_secret_32_bytes_min";

    try {
      const eventBody = JSON.stringify({
        id: `evt_test_${Date.now()}`,
        provider: "sandbox_gateway",
        type: "payment.captured",
        data: {
          orderId: order.id,
          providerIntentId: `pi_test_${Date.now()}`,
          amountUsdCents: order.totalUsdCents,
        },
      });
      const nowSec = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET)
        .update(`${nowSec}.${eventBody}`)
        .digest("hex");

      // Invalid signature rejected
      const badSigRes = await handleWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: { "x-zequee-payment-signature": `t=${nowSec},v1=${"f".repeat(64)}` },
          body: eventBody,
        })
      );
      expect(badSigRes.status).toBe(400);

      // Expired replay timestamp (> 300s) rejected
      const oldSec = nowSec - 600;
      const oldSig = crypto
        .createHmac("sha256", process.env.PAYMENT_WEBHOOK_SECRET)
        .update(`${oldSec}.${eventBody}`)
        .digest("hex");
      const replayFailRes = await handleWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: { "x-zequee-payment-signature": `t=${oldSec},v1=${oldSig}` },
          body: eventBody,
        })
      );
      expect(replayFailRes.status).toBe(400);

      // Valid webhook processed
      const okRes = await handleWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: { "x-zequee-payment-signature": `t=${nowSec},v1=${sig}` },
          body: eventBody,
        })
      );
      expect(okRes.status).toBe(200);
      expect((await okRes.json()).received).toBe(true);

      // Duplicate event safely ignored
      const dupRes = await handleWebhook(
        new NextRequest("http://localhost:3000/api/webhooks/payment", {
          method: "POST",
          headers: { "x-zequee-payment-signature": `t=${nowSec},v1=${sig}` },
          body: eventBody,
        })
      );
      expect(dupRes.status).toBe(200);
      expect((await dupRes.json()).note).toBe("duplicate_ignored");

      // Confirm DB order updated to paid
      const paidOrder = await dbQuery<{ status: string }>(
        `SELECT status FROM commerce."order" WHERE id = $1;`,
        [order.id]
      );
      expect(paidOrder.rows[0].status).toBe("paid");
    } finally {
      if (prevSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET;
      else process.env.PAYMENT_WEBHOOK_SECRET = prevSecret;
    }
  });

  it("7. Security Hardening: blocks cross-origin CSRF and persistent cart works DB-backed", async () => {
    const csrfRes = await addCartItem(
      new NextRequest("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin: "https://attacker.example",
        },
        body: JSON.stringify({
          productId: "PKLM-W-TR-001",
          variantId: "var-pklm-w-tr-001-sig-s",
          quantity: 1,
        }),
      })
    );
    expect(csrfRes.status).toBe(403);

    // Valid cart addition via DB
    const cartAdd = await addCartItem(
      new NextRequest("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json", host: "localhost:3000", origin: "http://localhost:3000" },
        body: JSON.stringify({
          productId: "PKLM-W-TR-001",
          variantId: "var-pklm-w-tr-001-sig-s",
          quantity: 1,
        }),
      })
    );
    expect(cartAdd.status).toBe(200);
    const guestCookie = (cartAdd.headers.get("set-cookie") || "").match(/zequee_cart=([^;]+)/);
    expect(guestCookie).not.toBeNull();

    const cartFetch = await fetchCart(
      new NextRequest("http://localhost:3000/api/cart", {
        headers: { cookie: `zequee_cart=${guestCookie![1]}` },
      })
    );
    expect(cartFetch.status).toBe(200);
    const cartJson = await cartFetch.json();
    expect(cartJson.cart.items.length).toBe(1);
    expect(cartJson.cart.subtotalUSD).toBe(68000);

    // Products API returns 36 total from DB
    const prodRes = await getProducts(
      new NextRequest("http://localhost:3000/api/products?limit=50")
    );
    expect(prodRes.status).toBe(200);
    const prodData = await prodRes.json();
    expect(prodData.pagination.total).toBe(36);
  });
});
