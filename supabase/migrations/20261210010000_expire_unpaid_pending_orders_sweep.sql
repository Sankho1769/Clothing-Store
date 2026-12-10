-- =============================================================================
-- ZEQUEE — MIGRATION 011: EXPIRED UNPAID ORDER SWEEPER (SEC-013)
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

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
            'voided',
            'refund_pending',
            'refunded',
            'partially_refunded'
        )
    );

-- Atomically cancels stale unpaid 'pending_payment' orders older than
-- p_older_than_minutes (clamped 1..10080), skipping any order whose payment_record
-- is in an active/settled state OR holds an unresolved non-failed provider_intent_id.
CREATE OR REPLACE FUNCTION commerce.expire_unpaid_pending_orders(
    p_older_than_minutes INT DEFAULT 30
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = commerce, pg_catalog
AS $$
DECLARE
    v_minutes INT := LEAST(10080, GREATEST(1, COALESCE(p_older_than_minutes, 30)));
    v_cutoff TIMESTAMPTZ := NOW() - (v_minutes || ' minutes')::INTERVAL;
    v_order RECORD;
    v_pay RECORD;
    v_expired_count INT := 0;
BEGIN
    FOR v_order IN
        SELECT o.id
        FROM commerce."order" o
        WHERE o.status = 'pending_payment'
          AND o.created_at < v_cutoff
          AND NOT EXISTS (
              SELECT 1
              FROM commerce.payment_record pr
              WHERE pr.order_id = o.id
                AND (
                    pr.status IN (
                        'authorized',
                        'captured',
                        'refund_pending',
                        'refunded',
                        'partially_refunded',
                        'voided',
                        'cancelled'
                    )
                    OR (pr.provider_intent_id IS NOT NULL AND pr.status <> 'failed')
                )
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

        IF FOUND AND (
            v_pay.status IN (
                'authorized',
                'captured',
                'refund_pending',
                'refunded',
                'partially_refunded',
                'voided',
                'cancelled'
            )
            OR (v_pay.provider_intent_id IS NOT NULL AND v_pay.status <> 'failed')
        ) THEN
            CONTINUE;
        END IF;

        UPDATE commerce."order"
        SET status = 'cancelled',
            fulfillment_status = 'cancelled',
            cancelled_at = NOW(),
            updated_at = NOW()
        WHERE id = v_order.id
          AND status = 'pending_payment';

        IF FOUND THEN
            UPDATE commerce.payment_record
            SET status = 'cancelled',
                updated_at = NOW()
            WHERE order_id = v_order.id
              AND status IN ('requires_provider_approval', 'requires_payment_method', 'created', 'failed');

            PERFORM commerce.restore_order_inventory_atomic(
                v_order.id,
                'system:unpaid_order_sweeper'
            );

            INSERT INTO commerce.outbox_event (
                aggregate_type, aggregate_id, event_type, payload
            ) VALUES (
                'order',
                v_order.id,
                'ORDER_CANCELLED_PAYMENT_TIMEOUT',
                jsonb_build_object(
                    'orderId', v_order.id,
                    'reason', 'unpaid_pending_payment_timeout',
                    'olderThanMinutes', v_minutes
                )
            );

            v_expired_count := v_expired_count + 1;
        END IF;
    END LOOP;

    RETURN v_expired_count;
END;
$$;

REVOKE ALL ON FUNCTION commerce.expire_unpaid_pending_orders(INT) FROM PUBLIC, anon, authenticated, service_role, zequee_app, zequee_admin_auth;
GRANT EXECUTE ON FUNCTION commerce.expire_unpaid_pending_orders(INT) TO zequee_worker;
