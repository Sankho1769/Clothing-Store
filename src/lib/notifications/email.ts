import { dbQuery } from "@/lib/db/pool";
import { logStructured } from "@/lib/observability/logger";
import { invalidateCatalogCache } from "@/lib/cache/redis";
import { executePaymentRecoveryBoundary } from "@/lib/payments/provider";
import type { ClaimedOutboxEvent } from "@/lib/workers/outbox-processor";

/**
 * Transactional email, cache & idempotent financial reconciliation dispatcher
 * invoked by the outbox worker. Never logs raw tokens, passwords, or private addresses.
 */
export interface NotificationDispatchResult {
  channel: "cache" | "email_sandbox" | "recovery" | "noop";
  templateVersion: string;
  idempotencyKey: string;
  applied?: boolean;
}

const RECOVERY_EVENT_TYPES = new Set([
  "PAYMENT_AUTHORIZATION_VOID_REQUIRED",
  "LATE_PAYMENT_AUTHORIZED_REQUIRES_VOID",
  "ORDER_CANCELLED_REFUND_REQUIRED",
  "LATE_PAYMENT_CAPTURED_REQUIRES_REFUND",
  "UNRESOLVED_PAYMENT_EXPIRED_REQUIRES_RECONCILIATION",
  "VOID_FAILED_REQUIRES_MANUAL_REVIEW",
]);

const TRANSACTIONAL_EMAIL_TEMPLATES = new Set([
  "ORDER_CREATED",
  "ORDER_PAID",
  "ORDER_CANCELLED",
  "ORDER_SHIPPED",
  "RETURN_REQUESTED",
  "RETURN_APPROVED",
  "REFUND_SUBMITTED",
  "ORDER_REFUNDED",
  "REFUND_FAILED",
  "EMAIL_VERIFICATION",
  "PASSWORD_RESET",
]);

export async function dispatchOutboxDomainEvent(
  event: ClaimedOutboxEvent
): Promise<NotificationDispatchResult> {
  if (event.eventType === "CATALOGUE_UPDATED") {
    await invalidateCatalogCache();
    return {
      channel: "cache",
      templateVersion: "v1",
      idempotencyKey: event.idempotencyKey,
    };
  }

  if (RECOVERY_EVENT_TYPES.has(event.eventType)) {
    const recovery = await executePaymentRecoveryBoundary({
      eventType: event.eventType as Parameters<typeof executePaymentRecoveryBoundary>[0]["eventType"],
      orderId: event.aggregateId,
      idempotencyKey: event.idempotencyKey,
      payload: event.payload,
    });

    const recRes = await dbQuery<{ recorded: boolean }>(
      `SELECT commerce.record_payment_recovery_dispatch($1, $2, $3, $4, $5) AS recorded;`,
      [
        event.aggregateId,
        event.idempotencyKey,
        event.eventType,
        recovery.status,
        recovery.mode,
      ],
      { retryTransient: false, role: "worker" }
    );
    const applied = Boolean(recRes.rows[0]?.recorded);

    logStructured("info", "payment_recovery_outbox_dispatched", {
      eventId: event.id,
      eventType: event.eventType,
      aggregateId: event.aggregateId,
      idempotencyKey: event.idempotencyKey,
      recoveryStatus: recovery.status,
      mode: recovery.mode,
      applied,
    });

    return {
      channel: "recovery",
      templateVersion: "v1",
      idempotencyKey: event.idempotencyKey,
      applied,
    };
  }

  if (TRANSACTIONAL_EMAIL_TEMPLATES.has(event.eventType)) {
    const providerConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
    logStructured("info", "notification_outbox_dispatched", {
      eventId: event.id,
      eventType: event.eventType,
      aggregateId: event.aggregateId,
      idempotencyKey: event.idempotencyKey,
      mode: providerConfigured ? "configured_provider" : "sandbox_dry_run",
      templateVersion: "v1",
    });

    return {
      channel: "email_sandbox",
      templateVersion: "v1",
      idempotencyKey: event.idempotencyKey,
    };
  }

  return {
    channel: "noop",
    templateVersion: "v1",
    idempotencyKey: event.idempotencyKey,
  };
}
