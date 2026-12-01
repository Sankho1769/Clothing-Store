import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db/pool";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { getOrCreateActiveCart, resolvePromoDiscount } from "@/lib/commerce/cart-server";
import { CommerceService } from "@/lib/commerce/commerce-service";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

const orderItemInputSchema = z.object({
  variantId: z.string().min(1).max(80),
  quantity: z.number().int().min(1).max(20),
});

const createOrderSchema = z.object({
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

class OrderStockError extends Error {
  constructor(public variantId: string) {
    super(`Insufficient inventory for variant ${variantId}`);
  }
}

class VariantNotFoundError extends Error {
  constructor(public variantId: string) {
    super(`Variant ${variantId} not found`);
  }
}

class IdempotencyMismatchError extends Error {}

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const maxPerMin = Number(process.env.RATE_LIMIT_CHECKOUT_PER_MINUTE || 5);
    const rl = await enforceRateLimit(req, "checkout_orders", Math.max(maxPerMin, 15), 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const idempotencyKey = req.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      return NextResponse.json(
        { error: "Idempotency-Key header (8-128 chars) is required", code: "MISSING_IDEMPOTENCY_KEY" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid checkout payload", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const customer = await resolveCustomerFromRequest(req);
    const cartMeta = await getOrCreateActiveCart(req, { createIfMissing: false });
    const requestHash = crypto
      .createHash("sha256")
      .update(JSON.stringify({ ...input, customerId: customer?.id ?? null }))
      .digest("hex");

    const timeoutMinutes = Number(process.env.INVENTORY_RESERVATION_TIMEOUT_MINUTES || 15);

    const txOutcome = await withTransaction(async (tx) => {
      // 1. Lock / inspect idempotency record
      await tx.query(
        `INSERT INTO commerce.idempotency_record (idempotency_key, scope, request_hash)
         VALUES ($1, 'checkout_submit', $2)
         ON CONFLICT (idempotency_key, scope) DO NOTHING;`,
        [idempotencyKey, requestHash]
      );

      const idempRowRes = await tx.query<{
        id: string;
        request_hash: string;
        response_status: number | null;
        response_body: Record<string, unknown> | null;
      }>(
        `SELECT id, request_hash, response_status, response_body
         FROM commerce.idempotency_record
         WHERE idempotency_key = $1 AND scope = 'checkout_submit'
         FOR UPDATE;`,
        [idempotencyKey]
      );

      const idempRow = idempRowRes.rows[0];
      if (idempRow && idempRow.response_status !== null && idempRow.response_body !== null) {
        if (idempRow.request_hash !== requestHash) {
          throw new IdempotencyMismatchError("Idempotency key reused with different payload");
        }
        return {
          replay: true as const,
          status: idempRow.response_status,
          body: idempRow.response_body,
        };
      }

      // 2. Resolve authoritative item quantities (explicit payload items or DB cart items)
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
        return {
          replay: false as const,
          status: 400,
          body: { error: "Shopping bag is empty" },
        };
      }

      // Collapse duplicate variantIds deterministically
      const qtyByVariant = new Map<string, number>();
      for (const line of requestedLines) {
        qtyByVariant.set(line.variantId, (qtyByVariant.get(line.variantId) ?? 0) + line.quantity);
      }

      await tx.query(`SELECT commerce.release_expired_reservations();`);

      const lockCartId = cartMeta.cartId ?? `chk_${crypto.randomBytes(8).toString("hex")}`;
      if (cartMeta.cartId) {
        // Release prior uncompleted cart hold before atomic order reservation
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

      // Sort variantIds to prevent deadlock across concurrent multi-item checkouts
      const sortedVariantIds = Array.from(qtyByVariant.keys()).sort();

      for (const variantId of sortedVariantIds) {
        const quantity = qtyByVariant.get(variantId)!;

        // Fetch authoritative price and catalog data strictly from PostgreSQL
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
          throw new VariantNotFoundError(variantId);
        }

        const reservedRes = await tx.query<{ ok: boolean }>(
          `SELECT commerce.reserve_inventory_atomic($1, $2, $3, $4) AS ok;`,
          [variantId, lockCartId, quantity, timeoutMinutes]
        );
        if (!reservedRes.rows[0]?.ok) {
          throw new OrderStockError(variantId);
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

      // Commit reserved inventory atomically into deducted stocked_quantity
      await tx.query(`SELECT commerce.commit_inventory_reservation($1);`, [lockCartId]);

      // 3. Server-authoritative monetary calculations (client prices ignored)
      const rawSubtotalCents = resolvedItems.reduce((acc, it) => acc + it.lineTotalUsdCents, 0);
      const promo = resolvePromoDiscount(input.discountCode ?? cartMeta.discountCode);
      const discountedSubtotalCents = Math.round(rawSubtotalCents * promo.multiplier);
      const discountUsdCents = rawSubtotalCents - discountedSubtotalCents;

      const region = CommerceService.getRegionByCode(input.regionCode);
      const shippingUsdCents =
        promo.freeShipping || discountedSubtotalCents >= 25000 ? 0 : 2500;
      const taxUsdCents = region.taxIncluded
        ? 0
        : Math.round(discountedSubtotalCents * region.taxRate);
      const totalUsdCents = discountedSubtotalCents + shippingUsdCents + taxUsdCents;

      const orderId = `ZKQ-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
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
          idempotencyKey,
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
         SET response_status = 201, response_body = $1::jsonb
         WHERE idempotency_key = $2 AND scope = 'checkout_submit';`,
        [JSON.stringify(responseBody), idempotencyKey]
      );

      return { replay: false as const, status: 201, body: responseBody };
    });

    if (!txOutcome.replay && txOutcome.status === 201 && "order" in txOutcome.body) {
      const ord = (txOutcome.body as { order: { id: string; totalUsdCents: number } }).order;
      await writeAuditLog({
        actorId: customer?.id ?? input.email.toLowerCase().trim(),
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
  } catch (err) {
    if (err instanceof OrderStockError) {
      return NextResponse.json(
        { error: err.message, code: "INSUFFICIENT_INVENTORY", variantId: err.variantId },
        { status: 409 }
      );
    }
    if (err instanceof VariantNotFoundError) {
      return NextResponse.json(
        { error: err.message, code: "VARIANT_NOT_FOUND", variantId: err.variantId },
        { status: 404 }
      );
    }
    if (err instanceof IdempotencyMismatchError) {
      return NextResponse.json(
        { error: err.message, code: "IDEMPOTENCY_PAYLOAD_MISMATCH" },
        { status: 409 }
      );
    }
    console.error("[POST /api/checkout/orders] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Checkout order service unavailable" }, { status: 503 });
  }
}
