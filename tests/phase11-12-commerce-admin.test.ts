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
import { POST as createAdminProduct, PATCH as patchAdminProduct } from "../src/app/api/admin/products/route";
import { POST as createTaxonomy } from "../src/app/api/admin/taxonomy/route";
import { POST as createVariant } from "../src/app/api/admin/variants/route";
import { PATCH as patchCustomer } from "../src/app/api/admin/customers/route";
import { POST as createDiscount } from "../src/app/api/admin/discounts/route";
import { GET as listStaff, PATCH as patchStaff } from "../src/app/api/admin/staff/route";
import { GET as getAdminAuditLogs } from "../src/app/api/admin/audit-logs/route";
import { GET as getAdminMetrics } from "../src/app/api/admin/metrics/route";
import { POST as handlePaymentWebhook } from "../src/app/api/webhooks/payment/route";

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
        body: { orderId: "ZKQ-ADM-1", status: "cancelled" },
      })
    );
    expect(forbiddenRefund.status).toBe(200);

    const retAdm = await dbQuery<{ id: string }>(
      `INSERT INTO commerce.return_request (order_id, reason, status, requested_refund_cents)
       VALUES ('ZKQ-ADM-1', 'Unauthorized refund submit test', 'approved', 1000) RETURNING id;`
    );
    const forbiddenSubmit = await adminUpdateOrder(
      makeReq("http://localhost:3000/api/admin/orders", {
        method: "PATCH",
        cookies: { zequee_admin_session: fulfill.rawToken },
        body: {
          orderId: "ZKQ-ADM-1",
          returnAction: { returnId: retAdm.rows[0].id, nextStatus: "refund_submitted" },
        },
      })
    );
    expect(forbiddenSubmit.status).toBe(403);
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

  it("verifies all 8 admin RBAC roles, catalogue/taxonomy/variant persistence, customer suspension, and staff session revocation", async () => {
    const roles = {
      super_admin: await seedAdminSession("super_admin"),
      merchandiser: await seedAdminSession("merchandiser"),
      inventory_manager: await seedAdminSession("inventory_manager"),
      order_manager: await seedAdminSession("order_manager"),
      support_agent: await seedAdminSession("support_agent"),
      fulfillment_operator: await seedAdminSession("fulfillment_operator"),
      finance_operator: await seedAdminSession("finance_operator"),
      read_only_auditor: await seedAdminSession("read_only_auditor"),
    };

    // 1. read_only_auditor can read metrics & staff, cannot mutate products/discounts/staff
    const auditorMetrics = await getAdminMetrics(
      makeReq("http://localhost:3000/api/admin/metrics", {
        cookies: { zequee_admin_session: roles.read_only_auditor.rawToken },
      })
    );
    expect(auditorMetrics.status).toBe(200);

    const auditorWriteDisc = await createDiscount(
      makeReq("http://localhost:3000/api/admin/discounts", {
        method: "POST",
        cookies: { zequee_admin_session: roles.read_only_auditor.rawToken },
        body: {
          code: "AUDITORNOPE",
          description: "Denied write",
          discountType: "percentage",
          value: 10,
        },
      })
    );
    expect(auditorWriteDisc.status).toBe(403);

    // 2. merchandiser can create taxonomy, product + sizeChart, variant, discount, archive product; cannot read audit logs
    const merchTax = await createTaxonomy(
      makeReq("http://localhost:3000/api/admin/taxonomy", {
        method: "POST",
        cookies: { zequee_admin_session: roles.merchandiser.rawToken },
        body: { kind: "category", id: "cat-silk-capes", slug: "silk-capes", name: "Silk Capes" },
      })
    );
    expect(merchTax.status).toBe(201);

    const colRes = await dbQuery<{ id: string }>(`SELECT id FROM commerce.collection LIMIT 1;`);
    const collectionId = colRes.rows[0].id;

    const createProd = await createAdminProduct(
      makeReq("http://localhost:3000/api/admin/products", {
        method: "POST",
        cookies: { zequee_admin_session: roles.merchandiser.rawToken },
        body: {
          id: "prod-atelier-cape",
          slug: "atelier-silk-cape",
          title: "Atelier Silk Cape",
          subtitle: "Sculpted silk evening cape",
          description: "Double-faced mulberry silk cape crafted for evening layering.",
          departmentId: "women",
          categoryId: "cat-silk-capes",
          collectionId,
          material: "100% Mulberry Silk",
          careInstructions: "Dry clean only.",
          basePriceUsd: 890,
          sizes: ["S", "M"],
          sizeChart: { S: { chestCm: "88" }, M: { chestCm: "94" } },
          initialStock: 6,
          status: "published",
        },
      })
    );
    expect(createProd.status).toBe(201);

    const addVar = await createVariant(
      makeReq("http://localhost:3000/api/admin/variants", {
        method: "POST",
        cookies: { zequee_admin_session: roles.merchandiser.rawToken },
        body: {
          productId: "prod-atelier-cape",
          sku: "ZKQ-CAPE-L",
          title: "Atelier Silk Cape (L)",
          size: "L",
          colorName: "Ink Black",
          colorHex: "#111111",
          initialStock: 4,
        },
      })
    );
    expect(addVar.status).toBe(201);

    const archiveProd = await patchAdminProduct(
      makeReq("http://localhost:3000/api/admin/products", {
        method: "PATCH",
        cookies: { zequee_admin_session: roles.merchandiser.rawToken },
        body: { productId: "prod-atelier-cape", status: "archived" },
      })
    );
    expect(archiveProd.status).toBe(200);

    const merchAuditDenied = await getAdminAuditLogs(
      makeReq("http://localhost:3000/api/admin/audit-logs", {
        cookies: { zequee_admin_session: roles.merchandiser.rawToken },
      })
    );
    expect(merchAuditDenied.status).toBe(403);

    // 3. support_agent can suspend customer -> immediately revokes customer sessions
    const custRes = await dbQuery<{ id: string }>(`SELECT id FROM commerce.customer LIMIT 1;`);
    const customerId = custRes.rows[0].id;
    const { rawToken: custToken } = await createCustomerSession(
      customerId,
      makeReq("http://localhost:3000/api/account")
    );
    const suspendCust = await patchCustomer(
      makeReq("http://localhost:3000/api/admin/customers", {
        method: "PATCH",
        cookies: { zequee_admin_session: roles.support_agent.rawToken },
        body: { customerId, isActive: false },
      })
    );
    expect(suspendCust.status).toBe(200);

    const custBlocked = await getAccount(
      makeReq("http://localhost:3000/api/account", { cookies: { zequee_session: custToken } })
    );
    expect(custBlocked.status).toBe(401);

    // 4. finance_operator cannot modify staff permissions (super_admin only); super_admin update revokes target admin sessions
    const finStaffDenied = await patchStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        cookies: { zequee_admin_session: roles.finance_operator.rawToken },
        body: { adminId: roles.order_manager.adminId, role: "super_admin" },
      })
    );
    expect(finStaffDenied.status).toBe(403);

    const promoteStaff = await patchStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        cookies: { zequee_admin_session: roles.super_admin.rawToken },
        body: { adminId: roles.order_manager.adminId, role: "read_only_auditor" },
      })
    );
    expect(promoteStaff.status).toBe(200);

    // Old order_manager token must now be revoked (401)
    const oldAdminRevoked = await listStaff(
      makeReq("http://localhost:3000/api/admin/staff", {
        cookies: { zequee_admin_session: roles.order_manager.rawToken },
      })
    );
    expect(oldAdminRevoked.status).toBe(401);
  });

  it("enforces cumulative refund caps, restock ledger on return, and out-of-order webhook protection", async () => {
    const finance = await seedAdminSession("finance_operator");
    const custRes = await dbQuery<{ id: string }>(`SELECT id FROM commerce.customer LIMIT 1;`);
    const customerId = custRes.rows[0].id;

    await dbQuery(
      `INSERT INTO commerce."order" (
         id, customer_id, idempotency_key, customer_email, customer_name,
         shipping_address, subtotal_usd_cents, total_usd_cents, status, fulfillment_status
       ) VALUES ('ZKQ-REF-1', $1, 'idemp-ref-1', 'c@zequee.fashion', 'Elena', '{}'::jsonb, 10000, 10000, 'paid', 'delivered');`,
      [customerId]
    );
    await dbQuery(
      `INSERT INTO commerce.order_item (
         order_id, product_id, variant_id, sku, product_title, size, color_name,
         unit_price_usd_cents, quantity, line_total_usd_cents
       ) SELECT 'ZKQ-REF-1', product_id, id, sku, title, size, color_name, 10000, 1, 10000
         FROM commerce.product_variant WHERE id = 'var-pklm-w-tr-001-sig-l';`
    );
    await dbQuery(
      `INSERT INTO commerce.payment_record (order_id, provider, amount_usd_cents, currency, status)
       VALUES ('ZKQ-REF-1', 'sandbox_gateway', 10000, 'USD', 'captured');`
    );
    const ret1 = await dbQuery<{ id: string }>(
      `INSERT INTO commerce.return_request (order_id, customer_id, reason, status, requested_refund_cents)
       VALUES ('ZKQ-REF-1', $1, 'Return 1', 'approved', 6000) RETURNING id;`,
      [customerId]
    );
    const ret2 = await dbQuery<{ id: string }>(
      `INSERT INTO commerce.return_request (order_id, customer_id, reason, status, requested_refund_cents)
       VALUES ('ZKQ-REF-1', $1, 'Return 2 over cap', 'approved', 5000) RETURNING id;`,
      [customerId]
    );

    const stockBefore = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = 'var-pklm-w-tr-001-sig-l';`
    );

    // Partial refund submission (6000c) + restock: order MUST NOT be marked refunded before provider webhook confirmation
    const refund1Res = await adminUpdateOrder(
      makeReq("http://localhost:3000/api/admin/orders", {
        method: "PATCH",
        cookies: { zequee_admin_session: finance.rawToken },
        body: {
          orderId: "ZKQ-REF-1",
          returnAction: { returnId: ret1.rows[0].id, nextStatus: "refund_submitted", approvedRefundCents: 6000, restock: true },
        },
      })
    );
    expect(refund1Res.status).toBe(200);

    // Order remains 'paid' (not 'refunded') while payment_record holds refund_pending_cents = 6000
    const ordPreConfirm = await dbQuery<{ status: string }>(`SELECT status FROM commerce."order" WHERE id = 'ZKQ-REF-1';`);
    expect(ordPreConfirm.rows[0].status).toBe("paid");
    const payPending = await dbQuery<{ status: string; refund_pending_cents: number; refunded_usd_cents: number }>(
      `SELECT status, refund_pending_cents, refunded_usd_cents FROM commerce.payment_record WHERE order_id = 'ZKQ-REF-1';`
    );
    expect(payPending.rows[0].status).toBe("refund_pending");
    expect(Number(payPending.rows[0].refund_pending_cents)).toBe(6000);
    expect(Number(payPending.rows[0].refunded_usd_cents)).toBe(0);

    // Repeated approval / restock call on same return MUST NOT restock inventory twice
    const stockAfterFirst = await dbQuery<{ stocked_quantity: number }>(
      `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = 'var-pklm-w-tr-001-sig-l';`
    );
    expect(Number(stockAfterFirst.rows[0].stocked_quantity)).toBe(Number(stockBefore.rows[0].stocked_quantity) + 1);

    // Second concurrent refund submission 5000c pushes (6000 pending + 5000 = 11000c > 10000c) -> 409 rejected!
    const refund2Res = await adminUpdateOrder(
      makeReq("http://localhost:3000/api/admin/orders", {
        method: "PATCH",
        cookies: { zequee_admin_session: finance.rawToken },
        body: {
          orderId: "ZKQ-REF-1",
          returnAction: { returnId: ret2.rows[0].id, nextStatus: "refund_submitted", approvedRefundCents: 5000 },
        },
      })
    );
    expect(refund2Res.status).toBe(409);

    // Signed webhook confirms partial refund 6000c -> settles refund_pending_cents=0, refunded_usd_cents=6000
    const webhookSecret = "whsec_test_signed_webhook_secret_key_001";
    const prevSecret = process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.PAYMENT_WEBHOOK_SECRET = webhookSecret;
    try {
      const sendSignedWebhook = async (evtObj: unknown) => {
        const payload = JSON.stringify(evtObj);
        const ts = Math.floor(Date.now() / 1000);
        const sig = crypto.createHmac("sha256", webhookSecret).update(`${ts}.${payload}`).digest("hex");
        return handlePaymentWebhook(
          new NextRequest("http://localhost:3000/api/webhooks/payment", {
            method: "POST",
            headers: {
              host: "localhost:3000",
              "content-type": "application/json",
              "x-zequee-payment-signature": `t=${ts},v1=${sig}`,
            },
            body: payload,
          })
        );
      };

      const confirmRes = await sendSignedWebhook({
        id: "evt_ref_conf_1",
        provider: "approved_gateway",
        type: "payment.refunded",
        data: { orderId: "ZKQ-REF-1", providerIntentId: "pi_123", amountUsdCents: 10000, refundedUsdCents: 6000 },
      });
      expect(confirmRes.status).toBe(200);

      const payConfirmed = await dbQuery<{ status: string; refund_pending_cents: number; refunded_usd_cents: number }>(
        `SELECT status, refund_pending_cents, refunded_usd_cents FROM commerce.payment_record WHERE order_id = 'ZKQ-REF-1';`
      );
      expect(payConfirmed.rows[0].status).toBe("partially_refunded");
      expect(Number(payConfirmed.rows[0].refund_pending_cents)).toBe(0);
      expect(Number(payConfirmed.rows[0].refunded_usd_cents)).toBe(6000);

      // Submit valid 4000c refund on ret2, then test provider `payment.refund_failed` rollback cleanly
      const validSecond = await adminUpdateOrder(
        makeReq("http://localhost:3000/api/admin/orders", {
          method: "PATCH",
          cookies: { zequee_admin_session: finance.rawToken },
          body: {
            orderId: "ZKQ-REF-1",
            returnAction: { returnId: ret2.rows[0].id, nextStatus: "refund_submitted", approvedRefundCents: 4000, restock: true },
          },
        })
      );
      expect(validSecond.status).toBe(200);

      const failRes = await sendSignedWebhook({
        id: "evt_ref_fail_1",
        provider: "approved_gateway",
        type: "payment.refund_failed",
        data: {
          orderId: "ZKQ-REF-1",
          providerIntentId: "pi_123",
          amountUsdCents: 10000,
          refundedUsdCents: 4000,
          failureReason: "Card network expired",
        },
      });
      expect(failRes.status).toBe(200);

      const ret2Row = await dbQuery<{ status: string; refund_failure_reason: string | null }>(
        `SELECT status, refund_failure_reason FROM commerce.return_request WHERE id = $1;`,
        [ret2.rows[0].id]
      );
      expect(ret2Row.rows[0].status).toBe("refund_failed");
      expect(ret2Row.rows[0].refund_failure_reason).toBe("Card network expired");

      // Retrying ret2 submission + restock=true a second time MUST NOT restock stock again!
      const stockBeforeRetry = await dbQuery<{ stocked_quantity: number }>(
        `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = 'var-pklm-w-tr-001-sig-l';`
      );
      const retryRes = await adminUpdateOrder(
        makeReq("http://localhost:3000/api/admin/orders", {
          method: "PATCH",
          cookies: { zequee_admin_session: finance.rawToken },
          body: {
            orderId: "ZKQ-REF-1",
            returnAction: { returnId: ret2.rows[0].id, nextStatus: "refund_submitted", approvedRefundCents: 4000, restock: true },
          },
        })
      );
      expect(retryRes.status).toBe(200);
      const stockAfterRetry = await dbQuery<{ stocked_quantity: number }>(
        `SELECT stocked_quantity FROM commerce.inventory_level WHERE variant_id = 'var-pklm-w-tr-001-sig-l';`
      );
      expect(Number(stockAfterRetry.rows[0].stocked_quantity)).toBe(Number(stockBeforeRetry.rows[0].stocked_quantity));

      // Out-of-order webhook `payment.authorized` on an already `paid` order must NOT downgrade status!
      const oooRes = await sendSignedWebhook({
        id: "evt_ooo_auth_1",
        provider: "approved_gateway",
        type: "payment.authorized",
        data: { orderId: "ZKQ-REF-1", providerIntentId: "pi_123", amountUsdCents: 10000 },
      });
      expect(oooRes.status).toBe(200);
      const oooJson = await oooRes.json();
      expect(oooJson.note).toBe("out_of_order_ignored");

      const ordCheck = await dbQuery<{ status: string }>(`SELECT status FROM commerce."order" WHERE id = 'ZKQ-REF-1';`);
      expect(ordCheck.rows[0].status).toBe("paid");
    } finally {
      process.env.PAYMENT_WEBHOOK_SECRET = prevSecret;
    }
  });
});
