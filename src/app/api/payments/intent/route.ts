import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db/pool";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { createServerPaymentBoundaryIntent } from "@/lib/payments/provider";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
} from "@/lib/security/http";

const intentSchema = z.object({
  orderId: z.string().min(4).max(64),
});

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();
    const rl = await enforceRateLimit(req, "payment_intent", 10, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const idempotencyKey = req.headers.get("idempotency-key")?.trim();
    if (!idempotencyKey || idempotencyKey.length < 8) {
      return NextResponse.json({ error: "Idempotency-Key header required" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = intentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid orderId" }, { status: 400 });
    }

    const customer = await resolveCustomerFromRequest(req);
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
      [parsed.data.orderId]
    );

    if (orderRes.rows.length === 0) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const order = orderRes.rows[0];
    // Ownership enforcement when order belongs to a registered customer
    if (order.customer_id && (!customer || customer.id !== order.customer_id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Server-authoritative payment amount derived strictly from persisted order row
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
  } catch (err) {
    console.error("[POST /api/payments/intent] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Payment boundary error" }, { status: 503 });
  }
}
