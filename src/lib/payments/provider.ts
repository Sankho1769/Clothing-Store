import crypto from "crypto";

/**
 * ============================================================================
 * ZEQUEE — PAYMENT PROVIDER INTEGRATION BOUNDARY
 * - Provider-agnostic interface (does NOT assume a specific vendor until approved)
 * - Live payment processing strictly disabled unless explicitly approved
 * - Enforces HMAC-SHA256 webhook signature verification + 300s replay guard
 * ============================================================================
 */

export interface PaymentIntentRequest {
  orderId: string;
  amountUsdCents: number;
  currency: string;
  idempotencyKey: string;
}

export interface PaymentIntentResult {
  mode: "unapproved_boundary" | "sandbox_ready";
  provider: string;
  providerIntentId: string | null;
  status: "requires_provider_approval" | "requires_payment_method";
  clientToken?: string;
}

export function isLivePaymentsApproved(): boolean {
  return process.env.ZEQUEE_PAYMENTS_APPROVED === "true" && process.env.ZEQUEE_SANDBOX_MODE !== "true";
}

export function getConfiguredPaymentProvider(): string | null {
  const provider = process.env.ZEQUEE_APPROVED_PAYMENT_PROVIDER?.trim();
  return provider || null;
}

export async function createServerPaymentBoundaryIntent(
  input: PaymentIntentRequest
): Promise<PaymentIntentResult> {
  if (isLivePaymentsApproved()) {
    throw new Error("Live payment processing is blocked until merchant authorization is verified.");
  }

  if (!input.orderId) {
    throw new Error("Order ID is required for payment boundary intent.");
  }

  const approvedProvider = getConfiguredPaymentProvider();
  if (!approvedProvider || process.env.ZEQUEE_SANDBOX_MODE !== "true") {
    return {
      mode: "unapproved_boundary",
      provider: "unassigned_sandbox",
      providerIntentId: null,
      status: "requires_provider_approval",
    };
  }

  const sandboxIntentId = `pi_sandbox_${crypto.randomBytes(12).toString("hex")}`;
  return {
    mode: "sandbox_ready",
    provider: approvedProvider,
    providerIntentId: sandboxIntentId,
    status: "requires_payment_method",
    clientToken: `tok_sandbox_${crypto.randomBytes(16).toString("hex")}`,
  };
}

/**
 * Verifies webhook HMAC-SHA256 signature header (`t=<unix_sec>,v1=<hex_sig>`)
 * using constant-time comparison and 300-second replay timestamp tolerance.
 */
export function verifyWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
  secret: string | undefined;
  nowSeconds?: number;
  maxDriftSeconds?: number;
}): { valid: boolean; reason?: string } {
  const { rawBody, signatureHeader, secret } = params;
  const maxDrift = params.maxDriftSeconds ?? 300;
  const nowSec = params.nowSeconds ?? Math.floor(Date.now() / 1000);

  if (!secret || secret.includes("placeholder")) {
    return { valid: false, reason: "WEBHOOK_SECRET_NOT_CONFIGURED" };
  }
  if (!signatureHeader) {
    return { valid: false, reason: "MISSING_SIGNATURE_HEADER" };
  }

  const parts = new Map<string, string>();
  for (const seg of signatureHeader.split(",")) {
    const eqIdx = seg.indexOf("=");
    if (eqIdx > 0) {
      parts.set(seg.slice(0, eqIdx).trim(), seg.slice(eqIdx + 1).trim());
    }
  }

  const timestampStr = parts.get("t");
  const v1Hex = parts.get("v1");
  if (!timestampStr || !v1Hex || !/^\d+$/.test(timestampStr) || !/^[0-9a-fA-F]+$/.test(v1Hex)) {
    return { valid: false, reason: "MALFORMED_SIGNATURE_HEADER" };
  }

  const timestamp = Number(timestampStr);
  if (Math.abs(nowSec - timestamp) > maxDrift) {
    return { valid: false, reason: "TIMESTAMP_OUTSIDE_REPLAY_WINDOW" };
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");

  const sigBuf = Buffer.from(v1Hex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: "SIGNATURE_MISMATCH" };
  }

  return { valid: true };
}

export interface PaymentRecoveryRequest {
  eventType:
    | "PAYMENT_AUTHORIZATION_VOID_REQUIRED"
    | "LATE_PAYMENT_AUTHORIZED_REQUIRES_VOID"
    | "ORDER_CANCELLED_REFUND_REQUIRED"
    | "LATE_PAYMENT_CAPTURED_REQUIRES_REFUND"
    | "UNRESOLVED_PAYMENT_EXPIRED_REQUIRES_RECONCILIATION"
    | "VOID_FAILED_REQUIRES_MANUAL_REVIEW";
  orderId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

export interface PaymentRecoveryOutcome {
  mode: "unapproved_boundary" | "sandbox_dispatched";
  status: "void_queued" | "refund_queued" | "reconciliation_queued" | "manual_review_queued";
  idempotencyKey: string;
}

/**
 * Provider-gated, idempotent recovery boundary for delayed webhooks, stale unresolved
 * gateway intents, and pre-capture/post-capture cancellations.
 * Never settles financial state locally — authoritative provider webhooks finalize 'voided'/'refunded'.
 */
export async function executePaymentRecoveryBoundary(
  input: PaymentRecoveryRequest
): Promise<PaymentRecoveryOutcome> {
  if (isLivePaymentsApproved()) {
    throw new Error("Live payment recovery calls are disabled until merchant approval.");
  }

  const approvedProvider = getConfiguredPaymentProvider();
  const mode =
    approvedProvider && process.env.ZEQUEE_SANDBOX_MODE === "true"
      ? "sandbox_dispatched"
      : "unapproved_boundary";

  let status: PaymentRecoveryOutcome["status"] = "reconciliation_queued";
  if (
    input.eventType === "PAYMENT_AUTHORIZATION_VOID_REQUIRED" ||
    input.eventType === "LATE_PAYMENT_AUTHORIZED_REQUIRES_VOID"
  ) {
    status = "void_queued";
  } else if (
    input.eventType === "ORDER_CANCELLED_REFUND_REQUIRED" ||
    input.eventType === "LATE_PAYMENT_CAPTURED_REQUIRES_REFUND"
  ) {
    status = "refund_queued";
  } else if (input.eventType === "VOID_FAILED_REQUIRES_MANUAL_REVIEW") {
    status = "manual_review_queued";
  }

  return {
    mode,
    status,
    idempotencyKey: `${input.eventType.toLowerCase()}:${input.orderId}:${input.idempotencyKey}`,
  };
}
