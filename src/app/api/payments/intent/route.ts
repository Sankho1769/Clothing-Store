import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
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
        total_usd_cents: number;
        currency: string;
        status: string;
      }>(
        `SELECT id, customer_id, total_usd_cents, currency, status
         FROM commerce."order"
         WHERE id = $1
         LIMIT 1;`,
        [body.orderId]
      );

      if (orderRes.rows.length === 0) {
        throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
      }

      const order = orderRes.rows[0];
      if (order.customer_id && (!customer || customer.id !== order.customer_id)) {
        throw new AppApiError(403, "FORBIDDEN", "Forbidden");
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
