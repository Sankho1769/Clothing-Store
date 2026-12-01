import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db/pool";
import { verifyWebhookSignature } from "@/lib/payments/provider";
import { writeAuditLog } from "@/lib/security/http";

const webhookEventSchema = z.object({
  id: z.string().min(4).max(120),
  provider: z.string().min(2).max(40).default("approved_gateway"),
  type: z.enum([
    "payment.authorized",
    "payment.captured",
    "payment.failed",
    "payment.refunded",
  ]),
  data: z.object({
    orderId: z.string().min(4).max(64),
    providerIntentId: z.string().min(4).max(120),
    amountUsdCents: z.number().int().min(0),
    refundedUsdCents: z.number().int().min(0).optional(),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sigHeader = req.headers.get("x-zequee-payment-signature") || req.headers.get("stripe-signature");
    const secret = process.env.PAYMENT_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET;

    const sigCheck = verifyWebhookSignature({
      rawBody,
      signatureHeader: sigHeader,
      secret,
    });

    if (!sigCheck.valid) {
      return NextResponse.json(
        { error: "Invalid webhook signature", code: sigCheck.reason },
        { status: 400 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
    }

    const parsed = webhookEventSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unsupported webhook event schema" }, { status: 400 });
    }

    const event = parsed.data;
    const payloadHash = crypto.createHash("sha256").update(rawBody).digest("hex");

    const outcome = await withTransaction(async (tx) => {
      const dedupRes = await tx.query<{ id: string }>(
        `INSERT INTO commerce.payment_webhook_event (
           provider, provider_event_id, event_type, payload_hash, signature_verified
         ) VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (provider, provider_event_id) DO NOTHING
         RETURNING id;`,
        [event.provider, event.id, event.type, payloadHash]
      );

      if (dedupRes.rows.length === 0) {
        return { duplicate: true as const };
      }

      const orderRes = await tx.query<{ id: string; total_usd_cents: number }>(
        `SELECT id, total_usd_cents FROM commerce."order" WHERE id = $1 FOR UPDATE;`,
        [event.data.orderId]
      );
      if (orderRes.rows.length === 0) {
        return { duplicate: false as const, missingOrder: true as const };
      }

      const persistedTotal = Number(orderRes.rows[0].total_usd_cents);
      if (event.type !== "payment.refunded" && event.data.amountUsdCents !== persistedTotal) {
        return { duplicate: false as const, amountMismatch: true as const };
      }

      if (event.type === "payment.authorized") {
        await tx.query(`UPDATE commerce."order" SET status = 'authorized', updated_at = NOW() WHERE id = $1;`, [event.data.orderId]);
        await tx.query(
          `UPDATE commerce.payment_record SET status = 'authorized', provider_intent_id = $1, updated_at = NOW() WHERE order_id = $2;`,
          [event.data.providerIntentId, event.data.orderId]
        );
      } else if (event.type === "payment.captured") {
        await tx.query(`UPDATE commerce."order" SET status = 'paid', updated_at = NOW() WHERE id = $1;`, [event.data.orderId]);
        await tx.query(
          `UPDATE commerce.payment_record SET status = 'captured', provider_intent_id = $1, updated_at = NOW() WHERE order_id = $2;`,
          [event.data.providerIntentId, event.data.orderId]
        );
      } else if (event.type === "payment.failed") {
        await tx.query(`UPDATE commerce."order" SET status = 'payment_failed', updated_at = NOW() WHERE id = $1;`, [event.data.orderId]);
        await tx.query(
          `UPDATE commerce.payment_record SET status = 'failed', updated_at = NOW() WHERE order_id = $1;`,
          [event.data.orderId]
        );
      } else if (event.type === "payment.refunded") {
        const refundAmount = event.data.refundedUsdCents ?? event.data.amountUsdCents;
        if (refundAmount > persistedTotal) {
          return { duplicate: false as const, amountMismatch: true as const };
        }
        const nextStatus = refundAmount === persistedTotal ? "refunded" : "partially_refunded";
        await tx.query(
          `UPDATE commerce.payment_record
           SET status = $1, refunded_usd_cents = $2, updated_at = NOW()
           WHERE order_id = $3;`,
          [nextStatus, refundAmount, event.data.orderId]
        );
        if (refundAmount === persistedTotal) {
          await tx.query(`UPDATE commerce."order" SET status = 'refunded', updated_at = NOW() WHERE id = $1;`, [event.data.orderId]);
        }
      }

      return { duplicate: false as const };
    });

    if (outcome.duplicate) {
      return NextResponse.json({ received: true, note: "duplicate_ignored" }, { status: 200 });
    }
    if ("missingOrder" in outcome && outcome.missingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if ("amountMismatch" in outcome && outcome.amountMismatch) {
      return NextResponse.json({ error: "Payment reconciliation amount mismatch" }, { status: 422 });
    }

    await writeAuditLog({
      actorId: event.provider,
      actorRole: "system",
      action: `WEBHOOK_${event.type.toUpperCase()}`,
      resourceType: "order",
      resourceId: event.data.orderId,
      payload: { eventId: event.id, amountUsdCents: event.data.amountUsdCents },
      req,
    }).catch(() => {});

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error("[POST /api/webhooks/payment] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Webhook processing error" }, { status: 503 });
  }
}
