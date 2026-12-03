import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { withTransaction } from "@/lib/db/pool";
import { canTransitionOrderStatus } from "@/lib/commerce/order-lifecycle";
import { verifyWebhookSignature } from "@/lib/payments/provider";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const webhookEventSchema = z
  .object({
    id: z.string().min(4).max(120),
    provider: z.string().min(2).max(40).default("approved_gateway"),
    type: z.enum([
      "payment.authorized",
      "payment.captured",
      "payment.failed",
      "payment.refunded",
    ]),
    data: z
      .object({
        orderId: z.string().min(4).max(64),
        providerIntentId: z.string().min(4).max(120),
        amountUsdCents: z.number().int().min(0),
        refundedUsdCents: z.number().int().min(0).optional(),
      })
      .strict(),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/webhooks/payment",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "payment_webhook", maxPerWindow: 120, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const contentLength = Number(req.headers.get("content-length") || "0");
      if (Number.isFinite(contentLength) && contentLength > 64 * 1024) {
        throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Webhook payload exceeds size limit");
      }

      const rawBody = await req.text();
      if (Buffer.byteLength(rawBody, "utf8") > 64 * 1024) {
        throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Webhook payload exceeds size limit");
      }

      const sigHeader =
        req.headers.get("x-zequee-payment-signature") || req.headers.get("stripe-signature");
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
        throw new AppApiError(400, "INVALID_JSON", "Malformed JSON");
      }

      const parsed = webhookEventSchema.safeParse(parsedJson);
      if (!parsed.success) {
        throw new AppApiError(400, "VALIDATION_ERROR", "Unsupported webhook event schema");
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

        const orderRes = await tx.query<{ id: string; status: string; total_usd_cents: number }>(
          `SELECT id, status, total_usd_cents FROM commerce."order" WHERE id = $1 FOR UPDATE;`,
          [event.data.orderId]
        );
        if (orderRes.rows.length === 0) {
          return { duplicate: false as const, missingOrder: true as const };
        }

        const orderRow = orderRes.rows[0];
        const persistedTotal = Number(orderRow.total_usd_cents);
        if (event.type !== "payment.refunded" && event.data.amountUsdCents !== persistedTotal) {
          return { duplicate: false as const, amountMismatch: true as const };
        }

        if (event.type === "payment.authorized") {
          if (!canTransitionOrderStatus(orderRow.status, "authorized") || orderRow.status === "paid") {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          await tx.query(
            `UPDATE commerce."order" SET status = 'authorized', updated_at = NOW() WHERE id = $1;`,
            [event.data.orderId]
          );
          await tx.query(
            `UPDATE commerce.payment_record SET status = 'authorized', provider_intent_id = $1, updated_at = NOW() WHERE order_id = $2;`,
            [event.data.providerIntentId, event.data.orderId]
          );
        } else if (event.type === "payment.captured") {
          if (!canTransitionOrderStatus(orderRow.status, "paid")) {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          await tx.query(
            `UPDATE commerce."order" SET status = 'paid', updated_at = NOW() WHERE id = $1;`,
            [event.data.orderId]
          );
          await tx.query(
            `UPDATE commerce.payment_record SET status = 'captured', provider_intent_id = $1, updated_at = NOW() WHERE order_id = $2;`,
            [event.data.providerIntentId, event.data.orderId]
          );
        } else if (event.type === "payment.failed") {
          if (!canTransitionOrderStatus(orderRow.status, "payment_failed")) {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          await tx.query(
            `UPDATE commerce."order" SET status = 'payment_failed', updated_at = NOW() WHERE id = $1;`,
            [event.data.orderId]
          );
          await tx.query(
            `UPDATE commerce.payment_record SET status = 'failed', updated_at = NOW() WHERE order_id = $1;`,
            [event.data.orderId]
          );
        } else if (event.type === "payment.refunded") {
          const payRes = await tx.query<{ refunded_usd_cents: number }>(
            `SELECT refunded_usd_cents FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
            [event.data.orderId]
          );
          const alreadyRefunded = Number(payRes.rows[0]?.refunded_usd_cents ?? 0);
          const refundDelta = event.data.refundedUsdCents ?? event.data.amountUsdCents;
          const cumulativeRefund = alreadyRefunded + refundDelta;
          if (refundDelta <= 0 || cumulativeRefund > persistedTotal) {
            return { duplicate: false as const, amountMismatch: true as const };
          }
          const nextStatus = cumulativeRefund === persistedTotal ? "refunded" : "partially_refunded";
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = $1, refunded_usd_cents = $2, updated_at = NOW()
             WHERE order_id = $3;`,
            [nextStatus, cumulativeRefund, event.data.orderId]
          );
          if (cumulativeRefund === persistedTotal) {
            await tx.query(
              `UPDATE commerce."order" SET status = 'refunded', updated_at = NOW() WHERE id = $1;`,
              [event.data.orderId]
            );
          }
        }

        return { duplicate: false as const };
      });

      if (outcome.duplicate) {
        return NextResponse.json({ received: true, note: "duplicate_ignored" }, { status: 200 });
      }
      if ("outOfOrder" in outcome && outcome.outOfOrder) {
        return NextResponse.json({ received: true, note: "out_of_order_ignored" }, { status: 200 });
      }
      if ("missingOrder" in outcome && outcome.missingOrder) {
        throw new AppApiError(404, "ORDER_NOT_FOUND", "Order not found");
      }
      if ("amountMismatch" in outcome && outcome.amountMismatch) {
        throw new AppApiError(
          422,
          "AMOUNT_MISMATCH",
          "Payment reconciliation amount mismatch"
        );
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
  }
);
