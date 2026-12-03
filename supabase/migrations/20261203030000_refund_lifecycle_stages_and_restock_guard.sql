-- =============================================================================
-- ZEQUEE — MIGRATION 009: 5-STAGE REFUND LIFECYCLE & IDEMPOTENT RESTOCK GUARD
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. DISTINGUISH REFUND APPROVAL, PROVIDER SUBMISSION, CONFIRMATION & FAILURE
ALTER TABLE commerce.return_request DROP CONSTRAINT IF EXISTS return_request_status_check;
ALTER TABLE commerce.return_request
    ADD CONSTRAINT return_request_status_check CHECK (
        status IN (
            'requested',
            'approved',
            'rejected',
            'received',
            'refund_submitted',
            'refunded',
            'refund_failed'
        )
    );

ALTER TABLE commerce.return_request
    ADD COLUMN IF NOT EXISTS restocked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS provider_refund_id TEXT,
    ADD COLUMN IF NOT EXISTS refund_failure_reason TEXT;

-- 2. TRACK PENDING PROVIDER REFUNDS SEPARATELY FROM CONFIRMED REFUNDS
ALTER TABLE commerce.payment_record DROP CONSTRAINT IF EXISTS payment_record_status_check;
ALTER TABLE commerce.payment_record
    ADD CONSTRAINT payment_record_status_check CHECK (
        status IN (
            'requires_provider_approval',
            'requires_payment_method',
            'authorized',
            'captured',
            'failed',
            'refund_pending',
            'refunded',
            'partially_refunded'
        )
    );

ALTER TABLE commerce.payment_record
    ADD COLUMN IF NOT EXISTS refund_pending_cents INT NOT NULL DEFAULT 0
        CHECK (refund_pending_cents >= 0);

-- Ensure payment_webhook_event also grants INSERT to zequee_app for webhook persistence
GRANT SELECT, INSERT ON commerce.payment_webhook_event TO zequee_app;
