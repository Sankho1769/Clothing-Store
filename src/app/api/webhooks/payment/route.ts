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
      "payment.voided",
      "payment.void_failed",
      "payment.refunded",
      "payment.refund_failed",
    ]),
    data: z
      .object({
        orderId: z.string().min(4).max(64),
        providerIntentId: z.string().min(4).max(120),
        providerRefundId: z.string().min(4).max(120).optional(),
        failureReason: z.string().max(240).optional(),
        currency: z.string().min(3).max(8).optional(),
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

        const orderRes = await tx.query<{
          id: string;
          status: string;
          total_usd_cents: number;
          currency: string;
        }>(
          `SELECT id, status, total_usd_cents, currency FROM commerce."order" WHERE id = $1 FOR UPDATE;`,
          [event.data.orderId]
        );
        if (orderRes.rows.length === 0) {
          return { duplicate: false as const, missingOrder: true as const };
        }

        const orderRow = orderRes.rows[0];
        if (
          event.data.currency &&
          event.data.currency.trim().toUpperCase() !== orderRow.currency.toUpperCase()
        ) {
          return { duplicate: false as const, amountMismatch: true as const };
        }

        const payMetaRes = await tx.query<{
          provider: string | null;
          provider_intent_id: string | null;
        }>(
          `SELECT provider, provider_intent_id FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
          [event.data.orderId]
        );
        const boundProvider = payMetaRes.rows[0]?.provider;
        if (
          boundProvider &&
          !["unassigned_sandbox", "sandbox_gateway"].includes(boundProvider) &&
          event.provider &&
          event.provider !== boundProvider
        ) {
          return { duplicate: false as const, outOfOrder: true as const };
        }
        const boundIntentId = payMetaRes.rows[0]?.provider_intent_id;
        if (
          boundIntentId &&
          event.data.providerIntentId &&
          boundIntentId !== event.data.providerIntentId
        ) {
          return { duplicate: false as const, outOfOrder: true as const };
        }

        const persistedTotal = Number(orderRow.total_usd_cents);
        if (
          !["payment.refunded", "payment.refund_failed"].includes(event.type) &&
          event.data.amountUsdCents !== persistedTotal
        ) {
          return { duplicate: false as const, amountMismatch: true as const };
        }

        if (event.type === "payment.authorized") {
          if (orderRow.status === "cancelled") {
            await tx.query(
              `UPDATE commerce.payment_record
               SET status = 'void_pending',
                   provider_intent_id = COALESCE($1, provider_intent_id),
                   metadata = COALESCE(metadata, '{}'::jsonb) || '{"lateAuthorizationAfterCancel":true}'::jsonb,
                   updated_at = NOW()
               WHERE order_id = $2;`,
              [event.data.providerIntentId, event.data.orderId]
            );
            await tx.query(
              `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
               VALUES ('order', $1, 'LATE_PAYMENT_AUTHORIZED_REQUIRES_VOID', $2::jsonb);`,
              [
                event.data.orderId,
                JSON.stringify({
                  orderId: event.data.orderId,
                  providerIntentId: event.data.providerIntentId,
                }),
              ]
            );
            return { duplicate: false as const };
          }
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
        } else if (event.type === "payment.voided") {
          const payRes = await tx.query<{ status: string }>(
            `SELECT status FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
            [event.data.orderId]
          );
          const payStatus = payRes.rows[0]?.status ?? "";
          if (
            orderRow.status !== "cancelled" ||
            !["void_pending", "authorized", "reconciliation_required"].includes(payStatus)
          ) {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = 'voided',
                 updated_at = NOW()
             WHERE order_id = $1;`,
            [event.data.orderId]
          );
        } else if (event.type === "payment.void_failed") {
          const payRes = await tx.query<{ status: string }>(
            `SELECT status FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
            [event.data.orderId]
          );
          const payStatus = payRes.rows[0]?.status ?? "";
          if (orderRow.status !== "cancelled" || payStatus !== "void_pending") {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = 'reconciliation_required',
                 metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('voidFailureReason', $2::text),
                 updated_at = NOW()
             WHERE order_id = $1;`,
            [event.data.orderId, event.data.failureReason ?? "Provider void failed"]
          );
          await tx.query(
            `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
             VALUES ('order', $1, 'VOID_FAILED_REQUIRES_MANUAL_REVIEW', $2::jsonb);`,
            [
              event.data.orderId,
              JSON.stringify({
                orderId: event.data.orderId,
                reason: event.data.failureReason ?? "Provider void failed",
              }),
            ]
          );
        } else if (event.type === "payment.captured") {
          if (orderRow.status === "cancelled") {
            await tx.query(
              `UPDATE commerce.payment_record
               SET status = 'refund_pending',
                   provider_intent_id = COALESCE($1, provider_intent_id),
                   refund_pending_cents = GREATEST(0, $2 - COALESCE(refunded_usd_cents, 0)),
                   metadata = COALESCE(metadata, '{}'::jsonb) || '{"lateCaptureAfterCancel":true}'::jsonb,
                   updated_at = NOW()
               WHERE order_id = $3;`,
              [event.data.providerIntentId, persistedTotal, event.data.orderId]
            );
            await tx.query(
              `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
               VALUES ('order', $1, 'LATE_PAYMENT_CAPTURED_REQUIRES_REFUND', $2::jsonb);`,
              [
                event.data.orderId,
                JSON.stringify({
                  orderId: event.data.orderId,
                  providerIntentId: event.data.providerIntentId,
                  amountUsdCents: persistedTotal,
                }),
              ]
            );
            return { duplicate: false as const };
          }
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
          const payRes = await tx.query<{
            status: string;
            amount_usd_cents: number;
            refunded_usd_cents: number;
            refund_pending_cents: number;
          }>(
            `SELECT status, amount_usd_cents, refunded_usd_cents,
                    COALESCE(refund_pending_cents, 0) AS refund_pending_cents
             FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
            [event.data.orderId]
          );
          const payStatus = payRes.rows[0]?.status ?? "";
          if (
            !["paid", "fulfilled", "refunded", "cancelled"].includes(orderRow.status) ||
            !["captured", "partially_refunded", "refund_pending"].includes(payStatus)
          ) {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          const capturedCap = Number(payRes.rows[0]?.amount_usd_cents ?? persistedTotal);
          const alreadyRefunded = Number(payRes.rows[0]?.refunded_usd_cents ?? 0);
          const refundDelta = event.data.refundedUsdCents ?? event.data.amountUsdCents;
          const cumulativeRefund = alreadyRefunded + refundDelta;
          if (refundDelta <= 0 || cumulativeRefund > capturedCap) {
            return { duplicate: false as const, amountMismatch: true as const };
          }
          const nextStatus = cumulativeRefund === capturedCap ? "refunded" : "partially_refunded";
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = $1,
                 refunded_usd_cents = $2,
                 refund_pending_cents = GREATEST(0, COALESCE(refund_pending_cents, 0) - $3),
                 updated_at = NOW()
             WHERE order_id = $4;`,
            [nextStatus, cumulativeRefund, refundDelta, event.data.orderId]
          );
          if (event.data.providerRefundId) {
            await tx.query(
              `UPDATE commerce.return_request
               SET status = 'refunded', updated_at = NOW()
               WHERE order_id = $1 AND provider_refund_id = $2 AND status = 'refund_submitted';`,
              [event.data.orderId, event.data.providerRefundId]
            );
          } else {
            await tx.query(
              `UPDATE commerce.return_request
               SET status = 'refunded', updated_at = NOW()
               WHERE order_id = $1 AND status = 'refund_submitted';`,
              [event.data.orderId]
            );
          }
          if (cumulativeRefund === capturedCap && orderRow.status !== "cancelled") {
            await tx.query(
              `UPDATE commerce."order"
               SET status = 'refunded', fulfillment_status = 'returned', updated_at = NOW()
               WHERE id = $1;`,
              [event.data.orderId]
            );
          } else if (cumulativeRefund === capturedCap && orderRow.status === "cancelled") {
            await tx.query(
              `UPDATE commerce."order"
               SET status = 'refunded', updated_at = NOW()
               WHERE id = $1;`,
              [event.data.orderId]
            );
          }
          await tx.query(
            `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
             VALUES ('order', $1, 'ORDER_REFUNDED', $2::jsonb);`,
            [event.data.orderId, JSON.stringify({ orderId: event.data.orderId, refundDelta, cumulativeRefund })]
          );
        } else if (event.type === "payment.refund_failed") {
          const payRes = await tx.query<{
            status: string;
            refunded_usd_cents: number;
            refund_pending_cents: number;
          }>(
            `SELECT status, refunded_usd_cents, COALESCE(refund_pending_cents, 0) AS refund_pending_cents
             FROM commerce.payment_record WHERE order_id = $1 FOR UPDATE;`,
            [event.data.orderId]
          );
          const payStatus = payRes.rows[0]?.status ?? "";
          const refundPending = Number(payRes.rows[0]?.refund_pending_cents ?? 0);
          if (
            !["paid", "fulfilled", "cancelled"].includes(orderRow.status) ||
            !["refund_pending", "partially_refunded"].includes(payStatus) ||
            refundPending <= 0
          ) {
            return { duplicate: false as const, outOfOrder: true as const };
          }
          const alreadyRefunded = Number(payRes.rows[0]?.refunded_usd_cents ?? 0);
          const failedDelta = event.data.refundedUsdCents ?? event.data.amountUsdCents;
          if (failedDelta <= 0 || failedDelta > refundPending) {
            return { duplicate: false as const, amountMismatch: true as const };
          }
          const restoredStatus = alreadyRefunded > 0 ? "partially_refunded" : "captured";
          await tx.query(
            `UPDATE commerce.payment_record
             SET status = $1,
                 refund_pending_cents = GREATEST(0, COALESCE(refund_pending_cents, 0) - $2),
                 updated_at = NOW()
             WHERE order_id = $3;`,
            [restoredStatus, failedDelta, event.data.orderId]
          );
          await tx.query(
            `UPDATE commerce.return_request
             SET status = 'refund_failed',
                 refund_failure_reason = COALESCE($2, 'Provider refund rejected'),
                 updated_at = NOW()
             WHERE order_id = $1 AND status = 'refund_submitted'
               AND ($3::text IS NULL OR provider_refund_id = $3);`,
            [event.data.orderId, event.data.failureReason ?? null, event.data.providerRefundId ?? null]
          );
          await tx.query(
            `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
             VALUES ('order', $1, 'REFUND_FAILED', $2::jsonb);`,
            [event.data.orderId, JSON.stringify({ orderId: event.data.orderId, reason: event.data.failureReason ?? "Provider error" })]
          );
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
