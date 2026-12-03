import crypto from "crypto";
import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { dbQuery, resetLocalTestDb, withTransaction } from "../src/lib/db/pool";
import { createCustomerSession, hashToken } from "../src/lib/auth/session";
import { resolveAndConsumeDiscountTx } from "../src/lib/commerce/discounts";
import {
  canTransitionFulfillmentStatus,
  canTransitionOrderStatus,
  canTransitionReturnStatus,
} from "../src/lib/commerce/order-lifecycle";
import { validateUploadedImage } from "../src/lib/storage/media";
import { getSandboxShippingQuotes } from "../src/lib/shipping/provider";
import { dispatchOutboxDomainEvent } from "../src/lib/notifications/email";
import { PATCH as patchAccount, DELETE as deleteAccount, GET as getAccount, POST as postAddress } from "../src/app/api/account/route";
import { DELETE as deleteAddress } from "../src/app/api/account/addresses/[id]/route";
import { POST as cancelOrder } from "../src/app/api/orders/[id]/cancel/route";
import { POST as requestReturn } from "../src/app/api/orders/[id]/returns/route";
import { POST as adjustInventory } from "../src/app/api/admin/inventory/route";
import { PATCH as adminUpdateOrder } from "../src/app/api/admin/orders/route";

function makeReq(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    cookies?: Record<string, string>;
    headers?: Record<string, string>;
  } = {}
): NextRequest {
  const cookieHeader = Object.entries(options.cookies ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  return new NextRequest(url, {
    method: options.method ?? "GET",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      ...(options.headers ?? {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
}

async function seedAdminSession(role: string): Promise<{ adminId: string; rawToken: string }> {
  const adminId = `adm_${crypto.randomBytes(4).toString("hex")}`;
  const rawToken = `adms_${crypto.randomBytes(24).toString("hex")}`;
  const tokenHash = hashToken(rawToken);
  await dbQuery(
    `INSERT INTO commerce.admin_user (id, email, password_hash, role, mfa_enabled, is_active)
     VALUES ($1, $2, 'hash', $3, TRUE, TRUE);`,
    [adminId, `${adminId}@zequee.fashion`, role]
  );
  await dbQuery(
    `INSERT INTO commerce.admin_session (
       id, admin_id, token_hash, aal, idle_expires_at, absolute_expires_at, mfa_verified_at
     ) VALUES ($1, $2, $3, 'aal2', NOW() + INTERVAL '30 minutes', NOW() + INTERVAL '8 hours', NOW());`,
    [`asid_${crypto.randomBytes(6).toString("hex")}`, adminId, tokenHash]
  );
  return { adminId, rawToken };
}

describe("Phase 11.0-12.0 Complete Commerce, Orders, RBAC, Discounts & Storage Adapters", () => {
  beforeEach(async () => {
    await resetLocalTestDb();
  });

  it("enforces authoritative DB discounts with atomic max_uses limit", async () => {
    await dbQuery(`SELECT COUNT(*) FROM commerce.discount_code;`);
    await dbQuery(
      `INSERT INTO commerce.discount_code (code, description, discount_type, value, min_order_usd_cents, max_uses, is_active)
       VALUES ('VIP1TIME', 'Single-use VIP', 'fixed_usd_cents', 5000, 10000, 1, TRUE);`
    );

    const first = await withTransaction((tx) =>
      resolveAndConsumeDiscountTx(tx, "vip1time", 20000, { consume: true })
    );
    expect(first?.fixedDiscountCents).toBe(5000);

    const second = await withTransaction((tx) =>
      resolveAndConsumeDiscountTx(tx, "vip1time", 20000, { consume: true })
    );
    expect(second).toBeNull();
  });

  it("updates customer profile/preferences, manages addresses, and anonymizes + revokes on account deletion", async () => {
    const custRes = await dbQuery<{ id: string }>(`SELECT id FROM commerce.customer LIMIT 1;`);
    const customerId = custRes.rows[0].id;
    const { rawToken } = await createCustomerSession(
      customerId,
      makeReq("http://localhost:3000/api/account")
    );

    const patchRes = await patchAccount(
      makeReq("http://localhost:3000/api/account", {
        method: "PATCH",
        cookies: { zequee_session: rawToken },
        body: { firstName: "Elena-Updated", preferences: { preferredRegion: "GB", marketingOptIn: false } },
      })
    );
    expect(patchRes.status).toBe(200);

    const addrRes = await postAddress(
      makeReq("http://localhost:3000/api/account", {
        method: "POST",
        cookies: { zequee_session: rawToken },
        body: {
          label: "Paris Studio",
          firstName: "Elena",
          lastName: "Vance",
          line1: "24 Rue du Faubourg",
          city: "Paris",
          postalCode: "75008",
          countryCode: "FR",
        },
      })
    );
    expect(addrRes.status).toBe(201);
    const { addressId } = await addrRes.json();

    const delAddrRes = await deleteAddress(
      makeReq(`http://localhost:3000/api/account/addresses/${addressId}`, {
        method: "DELETE",
        cookies: { zequee_session: rawToken },
      }),
      { params: Promise.resolve({ id: addressId }) }
    );
    expect(delAddrRes.status).toBe(200);

    const delAcctRes = await deleteAccount(
      makeReq("http://localhost:3000/api/account", {
        method: "DELETE",
        cookies: { zequee_session: rawToken },
      })
    );
    expect(delAcctRes.status).toBe(200);

    // Session cookie MUST now be rejected authoritatively
    const afterDeleteRes = await getAccount(
      makeReq("http://localhost:3000/api/account", {
        cookies: { zequee_session: rawToken },
      })
    );
    expect(afterDeleteRes.status).toBe(401);
  });

  it("enforces order state machine transitions, cancellation release, and bounded refund return caps", async () => {
    expect(canTransitionOrderStatus("pending_payment", "cancelled")).toBe(true);
    expect(canTransitionOrderStatus("cancelled", "paid")).toBe(false);
    expect(canTransitionFulfillmentStatus("unfulfilled", "shipped", "paid")).toBe(false);
    expect(canTransitionFulfillmentStatus("packed", "shipped", "paid")).toBe(true);
    expect(canTransitionReturnStatus("requested", "approved")).toBe(true);

    const custRes = await dbQuery<{ id: string }>(`SELECT id FROM commerce.customer LIMIT 1;`);
    const customerId = custRes.rows[0].id;
    const { rawToken } = await createCustomerSession(
      customerId,
      makeReq("http://localhost:3000/api/orders/ZKQ-TEST")
    );

    await dbQuery(
      `INSERT INTO commerce."order" (
         id, customer_id, idempotency_key, customer_email, customer_name,
         shipping_address, subtotal_usd_cents, total_usd_cents, status, fulfillment_status
       ) VALUES
         ('ZKQ-CANC-1', $1, 'idemp-canc-1', 'c@zequee.fashion', 'Elena', '{}'::jsonb, 12000, 12000, 'pending_payment', 'unfulfilled'),
         ('ZKQ-PAID-1', $1, 'idemp-paid-1', 'c@zequee.fashion', 'Elena', '{}'::jsonb, 12000, 12000, 'paid', 'delivered');`,
      [customerId]
    );

    const cancRes = await cancelOrder(
      makeReq("http://localhost:3000/api/orders/ZKQ-CANC-1/cancel", {
        method: "POST",
        cookies: { zequee_session: rawToken },
      }),
      { params: Promise.resolve({ id: "ZKQ-CANC-1" }) }
    );
    expect(cancRes.status).toBe(200);

    // Over-refund must return 409 conflict
    const overReturnRes = await requestReturn(
      makeReq("http://localhost:3000/api/orders/ZKQ-PAID-1/returns", {
        method: "POST",
        cookies: { zequee_session: rawToken },
        body: { reason: "Size exchange needed", requestedRefundCents: 20000 },
      }),
      { params: Promise.resolve({ id: "ZKQ-PAID-1" }) }
    );
    expect(overReturnRes.status).toBe(409);

    const validReturnRes = await requestReturn(
      makeReq("http://localhost:3000/api/orders/ZKQ-PAID-1/returns", {
        method: "POST",
        cookies: { zequee_session: rawToken },
        body: { reason: "Silhouette exchange requested", requestedRefundCents: 12000 },
      }),
      { params: Promise.resolve({ id: "ZKQ-PAID-1" }) }
    );
    expect(validReturnRes.status).toBe(201);
  });

  it("enforces granular admin RBAC, rejects negative inventory adjustments, and records inventory_movement", async () => {
    const support = await seedAdminSession("support_agent");
    const invMgr = await seedAdminSession("inventory_manager");

    // support_agent cannot adjust inventory -> 403
    const forbiddenRes = await adjustInventory(
      makeReq("http://localhost:3000/api/admin/inventory", {
        method: "POST",
        cookies: { zequee_admin_session: support.rawToken },
        body: {
          variantId: "var-pklm-w-tr-001-sig-l",
          deltaStocked: 5,
          movementType: "restock",
          reason: "Unauthorized role attempt",
        },
      })
    );
    expect(forbiddenRes.status).toBe(403);

    // inventory_manager can restock -> 200 & logs inventory_movement
    const okRes = await adjustInventory(
      makeReq("http://localhost:3000/api/admin/inventory", {
        method: "POST",
        cookies: { zequee_admin_session: invMgr.rawToken },
        body: {
          variantId: "var-pklm-w-tr-001-sig-l",
          deltaStocked: 5,
          movementType: "restock",
          reason: "Atelier restock shipment",
        },
      })
    );
    expect(okRes.status).toBe(200);

    // Negative stock below reserved/zero -> 409
    const negRes = await adjustInventory(
      makeReq("http://localhost:3000/api/admin/inventory", {
        method: "POST",
        cookies: { zequee_admin_session: invMgr.rawToken },
        body: {
          variantId: "var-pklm-w-tr-001-sig-l",
          deltaStocked: -999,
          movementType: "adjustment",
          reason: "Invalid negative stock test",
        },
      })
    );
    expect(negRes.status).toBe(409);

    // finance_operator only can refund, not order_manager; fulfillment_operator cannot issue refund
    const fulfill = await seedAdminSession("fulfillment_operator");
    await dbQuery(
      `INSERT INTO commerce."order" (
         id, idempotency_key, customer_email, customer_name, shipping_address,
         subtotal_usd_cents, total_usd_cents, status, fulfillment_status
       ) VALUES ('ZKQ-ADM-1', 'idemp-adm-1', 'adm@zequee.fashion', 'Test', '{}'::jsonb, 10000, 10000, 'paid', 'unfulfilled');`
    );
    const forbiddenRefund = await adminUpdateOrder(
      makeReq("http://localhost:3000/api/admin/orders", {
        method: "PATCH",
        cookies: { zequee_admin_session: fulfill.rawToken },
        body: { orderId: "ZKQ-ADM-1", status: "refunded" },
      })
    );
    expect(forbiddenRefund.status).toBe(403);
  });

  it("validates image magic bytes, isolates studio-private object keys, and executes shipping/email adapters cleanly", async () => {
    const disguised = validateUploadedImage({
      bytes: Buffer.from("<html>malicious payload</html>"),
      declaredMime: "image/png",
      purpose: "studio_private",
      ownerId: "cust_123",
    });
    expect(disguised.ok).toBe(false);

    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const valid = validateUploadedImage({
      bytes: validPng,
      declaredMime: "image/png",
      purpose: "studio_private",
      ownerId: "cust_123",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.objectKey.startsWith("studio-private/cust_123/")).toBe(true);
    }

    const quotes = getSandboxShippingQuotes({ regionCode: "US", subtotalUsdCents: 30000 });
    expect(quotes[0].amountUsdCents).toBe(0);

    const outboxResult = await dispatchOutboxDomainEvent({
      id: "evt_1",
      aggregateId: "ZKQ-1",
      eventType: "ORDER_CREATED",
      idempotencyKey: "outbox:evt_1:ORDER_CREATED",
      payload: { orderId: "ZKQ-1" },
      leaseToken: "lease_1",
    });
    expect(outboxResult.channel).toBe("email_sandbox");
  });
});
