import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db/pool";
import { GUEST_CART_COOKIE, hashToken, resolveCustomerFromRequest } from "@/lib/auth/session";
import { getOrCreateActiveCart } from "@/lib/commerce/cart-server";
import { resolveAndConsumeDiscountResultTx } from "@/lib/commerce/discounts";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { calculateDevelopmentFixtureTotals } from "@/lib/commerce/pricing-fixtures";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { getClientIp, hashIdentifier, writeAuditLog } from "@/lib/security/http";

const orderItemInputSchema = z
  .object({
    variantId: z.string().min(1).max(80),
    quantity: z.number().int().min(1).max(20),
  })
  .strict();

const createOrderSchema = z
  .object({
    email: z.string().email().max(120),
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    address: z.string().trim().min(3).max(180),
    city: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().min(2).max(24),
    country: z.string().trim().min(2).max(60).default("US"),
    regionCode: z.enum(["US", "GB", "EU", "IN", "JP", "AE", "AU", "CA"]).default("US"),
    discountCode: z.string().max(32).nullable().optional(),
    items: z.array(orderItemInputSchema).min(1).max(50).optional(),
  });

export const POST = withApiPipeline(
  {
    routeName: "POST /api/checkout/orders",
    lane: "checkout",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "checkout_orders",
      maxPerWindow: Math.max(Number(process.env.RATE_LIMIT_CHECKOUT_PER_MINUTE || 5), 15),
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
    const idempotencyKey = req.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw new AppApiError(
        400,
        "MISSING_IDEMPOTENCY_KEY",
        "Idempotency-Key header (8-128 chars) is required"
      );
    }

    const input = await parseBoundedJsonBody(req, createOrderSchema, { maxBytes: 48 * 1024 });
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    const cartMeta = await getOrCreateActiveCart(req, { createIfMissing: false });

    // Actor-scoped idempotency binding prevents cross-customer key collisions
    const guestCookie = req.cookies.get(GUEST_CART_COOKIE)?.value;
    const actorScopeId = customer?.id
      ? `cust:${customer.id}`
      : guestCookie
      ? `guest:${hashToken(guestCookie).slice(0, 24)}`
      : `anon:${hashIdentifier(getClientIp(req)).slice(0, 24)}`;

    const requestHash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ ...input, actorScopeId }))
      .digest("hex");

    const timeoutMinutes = Number(process.env.INVENTORY_RESERVATION_TIMEOUT_MINUTES || 15);

    const txOutcome = await withTransaction(async (tx) => {
      // 1. Actor-scoped durable idempotency check & lock
      await tx.query(
        `INSERT INTO commerce.idempotency_record (
           actor_id, idempotency_key, scope, request_hash, state
         ) VALUES ($1, $2, 'checkout_submit', $3, 'processing')
         ON CONFLICT (actor_id, idempotency_key, scope) DO NOTHING;`,
        [actorScopeId, idempotencyKey, requestHash]
      );

      const idempRowRes = await tx.query<{
        id: string;
        request_hash: string;
        state: string;
        response_status: number | null;
        response_body: Record<string, unknown> | null;
      }>(
        `SELECT id, request_hash, state, response_status, response_body
         FROM commerce.idempotency_record
         WHERE actor_id = $1 AND idempotency_key = $2 AND scope = 'checkout_submit'
         FOR UPDATE;`,
        [actorScopeId, idempotencyKey]
      );

      const idempRow = idempRowRes.rows[0];
      if (idempRow && idempRow.state === "completed" && idempRow.response_status !== null && idempRow.response_body !== null) {
        if (idempRow.request_hash !== requestHash) {
          throw new AppApiError(
            409,
            "IDEMPOTENCY_PAYLOAD_MISMATCH",
            "Idempotency key reused with different payload"
          );
        }
        return {
          replay: true as const,
          status: idempRow.response_status,
          body: idempRow.response_body,
        };
      }

      // 2. Resolve authoritative item quantities
      let requestedLines = input.items;
      if ((!requestedLines || requestedLines.length === 0) && cartMeta.cartId) {
        const cartItemsRes = await tx.query<{ variant_id: string; quantity: number }>(
          `SELECT variant_id, quantity FROM commerce.cart_item WHERE cart_id = $1;`,
          [cartMeta.cartId]
        );
        requestedLines = cartItemsRes.rows.map((r) => ({
          variantId: r.variant_id,
          quantity: Number(r.quantity),
        }));
      }

      if (!requestedLines || requestedLines.length === 0) {
        throw new AppApiError(400, "EMPTY_CART", "Shopping bag is empty");
      }

      const qtyByVariant = new Map<string, number>();
      for (const line of requestedLines) {
        qtyByVariant.set(line.variantId, (qtyByVariant.get(line.variantId) ?? 0) + line.quantity);
      }

      await tx.query(`SELECT commerce.release_expired_reservations();`);

      const lockCartId = cartMeta.cartId ?? `chk_${crypto.randomBytes(8).toString("hex")}`;
      if (cartMeta.cartId) {
        await tx.query(`SELECT commerce.release_cart_reservation($1);`, [cartMeta.cartId]);
      }

      const resolvedItems: Array<{
        productId: string;
        variantId: string;
        sku: string;
        productTitle: string;
        size: string;
        colorName: string;
        unitPriceUsdCents: number;
        quantity: number;
        lineTotalUsdCents: number;
      }> = [];

      // Deterministic lock order prevents deadlocks across multi-item checkouts
      const sortedVariantIds = Array.from(qtyByVariant.keys()).sort();

      for (const variantId of sortedVariantIds) {
        const quantity = qtyByVariant.get(variantId)!;

        const pvRes = await tx.query<{
          variant_id: string;
          product_id: string;
          sku: string;
          product_title: string;
          size: string;
          color_name: string;
          unit_price_usd: number;
        }>(
          `SELECT pv.id AS variant_id,
                  pv.product_id,
                  pv.sku,
                  p.title AS product_title,
                  pv.size,
                  pv.color_name,
                  COALESCE(pv.price_override_usd, p.base_price_usd) AS unit_price_usd
           FROM commerce.product_variant pv
           JOIN commerce.product p ON p.id = pv.product_id
           WHERE pv.id = $1 AND p.status = 'published'
           LIMIT 1;`,
          [variantId]
        );

        if (pvRes.rows.length === 0) {
          throw new AppApiError(404, "VARIANT_NOT_FOUND", `Variant ${variantId} not found`);
        }

        const reservedRes = await tx.query<{ ok: boolean }>(
          `SELECT commerce.reserve_inventory_atomic($1, $2, $3, $4) AS ok;`,
          [variantId, lockCartId, quantity, timeoutMinutes]
        );
        if (!reservedRes.rows[0]?.ok) {
          throw new AppApiError(
            409,
            "INSUFFICIENT_INVENTORY",
            `Insufficient inventory for variant ${variantId}`
          );
        }

        const pv = pvRes.rows[0];
        const unitPrice = Number(pv.unit_price_usd);
        resolvedItems.push({
          productId: pv.product_id,
          variantId: pv.variant_id,
          sku: pv.sku,
          productTitle: pv.product_title,
          size: pv.size,
          colorName: pv.color_name,
          unitPriceUsdCents: unitPrice,
          quantity,
          lineTotalUsdCents: unitPrice * quantity,
        });
      }

      await tx.query(`SELECT commerce.commit_inventory_reservation($1);`, [lockCartId]);

      // 3. Server-authoritative totals (fail-closed against PostgreSQL discount_code ledger)
      const rawSubtotalCents = resolvedItems.reduce((acc, it) => acc + it.lineTotalUsdCents, 0);
      const submittedCode = input.discountCode ?? cartMeta.discountCode;
      const discountResolution = await resolveAndConsumeDiscountResultTx(tx, submittedCode, rawSubtotalCents, {
        consume: true,
      });
      if (discountResolution.status === "rejected") {
        throw new AppApiError(
          409,
          discountResolution.reason,
          "Promotional discount code is invalid, inactive, expired, exhausted, or below minimum order amount"
        );
      }
      const promo =
        discountResolution.status === "valid"
          ? {
              normalizedCode: discountResolution.normalizedCode,
              multiplier: discountResolution.multiplier,
              fixedDiscountCents: discountResolution.fixedDiscountCents,
              freeShipping: discountResolution.freeShipping,
            }
          : {
              normalizedCode: null,
              multiplier: 1.0,
              fixedDiscountCents: 0,
              freeShipping: false,
            };

      const totals = calculateDevelopmentFixtureTotals({
        rawSubtotalCents,
        discountMultiplier: promo.multiplier,
        fixedDiscountCents: promo.fixedDiscountCents,
        freeShippingPromo: promo.freeShipping,
        regionCode: input.regionCode,
      });
      const {
        region,
        discountUsdCents,
        shippingUsdCents,
        taxUsdCents,
        totalUsdCents,
        pricingMetadata,
      } = totals;

      const orderId = `ZKQ-${crypto.randomBytes(10).toString("hex").toUpperCase()}`;
      const customerName = `${input.firstName} ${input.lastName}`.trim();

      await tx.query(
        `INSERT INTO commerce."order" (
           id, customer_id, cart_id, idempotency_key,
           customer_email, customer_name, shipping_address,
           currency, region_code,
           subtotal_usd_cents, discount_usd_cents, tax_usd_cents, shipping_usd_cents, total_usd_cents,
           discount_code, status, payment_provider, is_demo_order
         ) VALUES (
           $1, $2, $3, $4,
           $5, $6, $7::jsonb,
           $8, $9,
           $10, $11, $12, $13, $14,
           $15, 'pending_payment', 'unassigned_sandbox', TRUE
         );`,
        [
          orderId,
          customer?.id ?? null,
          cartMeta.cartId,
          `${actorScopeId}:${idempotencyKey}`,
          input.email.toLowerCase().trim(),
          customerName,
          JSON.stringify({
            line1: input.address,
            city: input.city,
            postalCode: input.postalCode,
            country: input.country,
          }),
          region.currency,
          region.code,
          rawSubtotalCents,
          discountUsdCents,
          taxUsdCents,
          shippingUsdCents,
          totalUsdCents,
          promo.normalizedCode,
        ]
      );

      for (const item of resolvedItems) {
        await tx.query(
          `INSERT INTO commerce.order_item (
             order_id, product_id, variant_id, sku, product_title,
             size, color_name, unit_price_usd_cents, quantity, line_total_usd_cents
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);`,
          [
            orderId,
            item.productId,
            item.variantId,
            item.sku,
            item.productTitle,
            item.size,
            item.colorName,
            item.unitPriceUsdCents,
            item.quantity,
            item.lineTotalUsdCents,
          ]
        );
      }

      await tx.query(
        `INSERT INTO commerce.payment_record (
           order_id, provider, amount_usd_cents, currency, status, metadata
         ) VALUES ($1, 'unassigned_sandbox', $2, $3, 'requires_provider_approval', $4::jsonb);`,
        [
          orderId,
          totalUsdCents,
          region.currency,
          JSON.stringify({ note: "Live payments disabled; awaiting approved sandbox/merchant provider" }),
        ]
      );

      // Persist durable transactional outbox event inside the same ACID commit
      await tx.query(
        `INSERT INTO commerce.outbox_event (
           aggregate_type, aggregate_id, event_type, payload
         ) VALUES ('order', $1, 'ORDER_CREATED_AWAITING_PAYMENT', $2::jsonb);`,
        [
          orderId,
          JSON.stringify({
            orderId,
            currency: region.currency,
            totalUsdCents,
            itemCount: resolvedItems.length,
            isDemoOrder: true,
          }),
        ]
      );

      if (cartMeta.cartId) {
        await tx.query(`DELETE FROM commerce.cart_item WHERE cart_id = $1;`, [cartMeta.cartId]);
        await tx.query(
          `UPDATE commerce.cart SET status = 'converted', updated_at = NOW() WHERE id = $1;`,
          [cartMeta.cartId]
        );
      }

      const responseBody = {
        order: {
          id: orderId,
          idempotencyKey,
          status: "pending_payment",
          isDemoOrder: true,
          pricingMetadata,
          currency: region.currency,
          regionCode: region.code,
          subtotalUsdCents: rawSubtotalCents,
          discountUsdCents,
          taxUsdCents,
          shippingUsdCents,
          totalUsdCents,
          formattedTotal: CommerceService.formatPrice(totalUsdCents, region),
          items: resolvedItems,
          createdAt: new Date().toISOString(),
        },
      };

      await tx.query(
        `UPDATE commerce.idempotency_record
         SET state = 'completed', response_status = 201, response_body = $1::jsonb
         WHERE actor_id = $2 AND idempotency_key = $3 AND scope = 'checkout_submit';`,
        [JSON.stringify(responseBody), actorScopeId, idempotencyKey]
      );

      return { replay: false as const, status: 201, body: responseBody };
    });

    if (!txOutcome.replay && txOutcome.status === 201 && "order" in txOutcome.body) {
      const ord = (txOutcome.body as { order: { id: string; totalUsdCents: number } }).order;
      await writeAuditLog({
        actorId: customer?.id ?? actorScopeId,
        actorRole: "customer",
        action: "ORDER_CREATED",
        resourceType: "order",
        resourceId: ord.id,
        payload: { totalUsdCents: ord.totalUsdCents, idempotencyKey },
        req,
      }).catch(() => {});
    }

    return NextResponse.json(txOutcome.body, {
      status: txOutcome.status,
      headers: txOutcome.replay ? { "X-Idempotent-Replay": "true" } : undefined,
    });
  }
);
