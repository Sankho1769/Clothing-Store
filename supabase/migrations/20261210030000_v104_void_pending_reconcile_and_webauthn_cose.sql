-- =============================================================================
-- ZEQUEE — MIGRATION 013: V10.4 AUTHORITATIVE VOID-PENDING, UNRESOLVED-ORDER SLA
-- EXPIRATION & @simplewebauthn/server COSE CREDENTIAL STORAGE
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. Distinguish pending authorization voiding & stale unresolved reconciliation
--    from provider-confirmed terminal states ('voided', 'refunded').
ALTER TABLE commerce.payment_record DROP CONSTRAINT IF EXISTS payment_record_status_check;
ALTER TABLE commerce.payment_record
    ADD CONSTRAINT payment_record_status_check CHECK (
        status IN (
            'requires_provider_approval',
            'requires_payment_method',
            'authorized',
            'captured',
            'failed',
            'cancelled',
            'void_pending',
            'voided',
            'refund_pending',
            'refunded',
            'partially_refunded',
            'reconciliation_required'
        )
    );

-- 2. Store @simplewebauthn/server COSE credential public keys & backup state natively
ALTER TABLE commerce.admin_webauthn_credential
    ALTER COLUMN public_key_spki_b64 DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS public_key_cose_b64 TEXT,
    ADD COLUMN IF NOT EXISTS device_type TEXT,
    ADD COLUMN IF NOT EXISTS backed_up BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Hard TTL sweeper so unresolved gateway intents (provider_intent_id IS NOT NULL)
--    cannot reserve inventory indefinitely, while marking payment_record for durable
--    reconciliation instead of pretending financial settlement completed.
CREATE OR REPLACE FUNCTION commerce.expire_stale_unresolved_orders(
    p_older_than_minutes INT DEFAULT 120
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = commerce, pg_catalog
AS $$
DECLARE
    v_minutes INT := LEAST(20160, GREATEST(5, COALESCE(p_older_than_minutes, 120)));
    v_cutoff TIMESTAMPTZ := NOW() - (v_minutes || ' minutes')::INTERVAL;
    v_order RECORD;
    v_pay RECORD;
    v_next_pay_status TEXT;
    v_reconciled_count INT := 0;
BEGIN
    FOR v_order IN
        SELECT o.id
        FROM commerce."order" o
        WHERE o.status = 'pending_payment'
          AND o.created_at < v_cutoff
          AND EXISTS (
              SELECT 1
              FROM commerce.payment_record pr
              WHERE pr.order_id = o.id
                AND pr.provider_intent_id IS NOT NULL
                AND pr.status IN ('requires_provider_approval', 'requires_payment_method', 'authorized')
          )
        ORDER BY o.created_at ASC
        LIMIT 50
        FOR UPDATE OF o SKIP LOCKED
    LOOP
        SELECT status, provider_intent_id
        INTO v_pay
        FROM commerce.payment_record
        WHERE order_id = v_order.id
        ORDER BY created_at DESC
        LIMIT 1
        FOR UPDATE;

        IF NOT FOUND OR v_pay.status IN (
            'captured', 'refund_pending', 'refunded', 'partially_refunded', 'void_pending', 'voided', 'cancelled', 'reconciliation_required'
        ) THEN
            CONTINUE;
        END IF;

        v_next_pay_status := CASE
            WHEN v_pay.status = 'authorized' THEN 'void_pending'
            ELSE 'reconciliation_required'
        END;

        UPDATE commerce."order"
        SET status = 'cancelled',
            fulfillment_status = 'cancelled',
            cancelled_at = NOW(),
            updated_at = NOW()
        WHERE id = v_order.id
          AND status = 'pending_payment';

        IF FOUND THEN
            UPDATE commerce.payment_record
            SET status = v_next_pay_status,
                updated_at = NOW()
            WHERE order_id = v_order.id;

            PERFORM commerce.restore_order_inventory_atomic(
                v_order.id,
                'system:unresolved_order_reconciler'
            );

            INSERT INTO commerce.outbox_event (
                aggregate_type, aggregate_id, event_type, payload
            ) VALUES (
                'order',
                v_order.id,
                'UNRESOLVED_PAYMENT_EXPIRED_REQUIRES_RECONCILIATION',
                jsonb_build_object(
                    'orderId', v_order.id,
                    'providerIntentId', v_pay.provider_intent_id,
                    'priorPaymentStatus', v_pay.status,
                    'nextPaymentStatus', v_next_pay_status,
                    'olderThanMinutes', v_minutes
                )
            );

            v_reconciled_count := v_reconciled_count + 1;
        END IF;
    END LOOP;

    RETURN v_reconciled_count;
END;
$$;

REVOKE ALL ON FUNCTION commerce.expire_stale_unresolved_orders(INT) FROM PUBLIC, anon, authenticated, service_role, zequee_app, zequee_admin_auth;
GRANT EXECUTE ON FUNCTION commerce.expire_stale_unresolved_orders(INT) TO zequee_worker;

-- 4. Idempotent least-privilege recovery dispatch recorder for outbox worker
--    Allows zequee_worker to record recovery idempotency without broader payment_record DML.
CREATE OR REPLACE FUNCTION commerce.record_payment_recovery_dispatch(
    p_order_id TEXT,
    p_idempotency_key TEXT,
    p_event_type TEXT,
    p_outcome_status TEXT,
    p_mode TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = commerce, pg_catalog
AS $$
DECLARE
    v_meta JSONB;
BEGIN
    SELECT metadata
    INTO v_meta
    FROM commerce.payment_record
    WHERE order_id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    IF COALESCE(v_meta->'recoveryDispatches', '{}'::jsonb) ? p_idempotency_key THEN
        RETURN FALSE;
    END IF;

    UPDATE commerce.payment_record
    SET metadata = jsonb_set(
            COALESCE(metadata, '{}'::jsonb),
            '{recoveryDispatches}',
            COALESCE(v_meta->'recoveryDispatches', '{}'::jsonb) || jsonb_build_object(
                p_idempotency_key,
                jsonb_build_object(
                    'eventType', p_event_type,
                    'outcome', p_outcome_status,
                    'mode', p_mode,
                    'dispatchedAt', NOW()
                )
            ),
            true
        ),
        updated_at = NOW()
    WHERE order_id = p_order_id;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION commerce.record_payment_recovery_dispatch(TEXT, TEXT, TEXT, TEXT, TEXT)
    FROM PUBLIC, anon, authenticated, service_role, zequee_app, zequee_admin_auth;
GRANT EXECUTE ON FUNCTION commerce.record_payment_recovery_dispatch(TEXT, TEXT, TEXT, TEXT, TEXT)
    TO zequee_worker;
