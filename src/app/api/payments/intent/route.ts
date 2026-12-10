import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { GUEST_CART_COOKIE, hashToken, resolveCustomerFromRequest } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { createServerPaymentBoundaryIntent } from "@/lib/payments/provider";

export const dynamic = "force-dynamic";

const intentSchema = z
  .object({
    orderId: z.string().min(4).max(64),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/payments/intent",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "payment_intent", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const idempotencyKey = req.headers.get("idempotency-key")?.trim();
      if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
        throw new AppApiError(400, "IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header required");
      }

      const body = await parseBoundedJsonBody(req, intentSchema, { maxBytes: 4 * 1024 });

      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      const orderRes = await dbQuery<{
        id: string;
        customer_id: string | null;
        cart_id: string | null;
        total_usd_cents: number;
        currency: string;
        status: string;
      }>(
        `SELECT id, customer_id, cart_id, total_usd_cents, currency, status
         FROM commerce."order"
         WHERE id = $1
         LIMIT 1;`,
        [body.orderId]
      );

      if (orderRes.rows.length === 0) {
        throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
      }

      const order = orderRes.rows[0];
      if (order.customer_id) {
        if (!customer || customer.id !== order.customer_id) {
          throw new AppApiError(403, "FORBIDDEN", "Forbidden");
        }
      } else if (order.cart_id) {
        // Guest cart-backed orders require proof of guest cart HttpOnly cookie ownership
        const guestToken = req.cookies.get(GUEST_CART_COOKIE)?.value;
        if (!guestToken) {
          throw new AppApiError(403, "FORBIDDEN", "Guest cart session ownership required for order payment intent");
        }
        const cartMatch = await dbQuery<{ id: string }>(
          `SELECT id FROM commerce.cart WHERE id = $1 AND guest_token_hash = $2 LIMIT 1;`,
          [order.cart_id, hashToken(guestToken)]
        );
        if (cartMatch.rows.length === 0) {
          throw new AppApiError(403, "FORBIDDEN", "Forbidden");
        }
      }

      if (!["pending_payment", "payment_failed"].includes(order.status)) {
        throw new AppApiError(
          409,
          "ORDER_NOT_PAYABLE",
          `Order in state "${order.status}" cannot initiate a new payment intent`
        );
      }

      const intent = await createServerPaymentBoundaryIntent({
        orderId: order.id,
        amountUsdCents: Number(order.total_usd_cents),
        currency: order.currency,
        idempotencyKey,
      });

      await dbQuery(
        `UPDATE commerce.payment_record
         SET provider = $1,
             provider_intent_id = COALESCE($2, provider_intent_id),
             status = $3,
             updated_at = NOW()
         WHERE order_id = $4;`,
        [intent.provider, intent.providerIntentId, intent.status, order.id],
        { retryTransient: false }
      );

      return NextResponse.json(
        {
          orderId: order.id,
          amountUsdCents: Number(order.total_usd_cents),
          currency: order.currency,
          paymentBoundary: intent,
        },
        { status: 200 }
      );
  }
);
