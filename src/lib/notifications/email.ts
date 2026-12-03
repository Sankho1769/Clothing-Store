import { logStructured } from "@/lib/observability/logger";
import { invalidateCatalogCache } from "@/lib/cache/redis";
import type { ClaimedOutboxEvent } from "@/lib/workers/outbox-processor";

/**
 * Transactional email & domain event dispatcher invoked by the outbox worker.
 * Never logs raw tokens, passwords, or private customer addresses.
 */
export interface NotificationDispatchResult {
  channel: "cache" | "email_sandbox" | "noop";
  templateVersion: string;
  idempotencyKey: string;
}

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
