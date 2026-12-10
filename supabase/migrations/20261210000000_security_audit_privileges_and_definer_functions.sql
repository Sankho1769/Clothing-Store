-- =============================================================================
-- ZEQUEE — MIGRATION 010: LEAST-PRIVILEGE GRANTS, ATOMIC DISCOUNT & CANCEL RESTOCK
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. ADMINISTRATIVE PRIMARY AUTH LOCKOUT COLUMNS (anti-brute-force parity with customer auth)
ALTER TABLE commerce.admin_user
    ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

-- 2. IDEMPOTENT PRE-SHIPMENT ORDER INVENTORY RESTORATION TIMESTAMP GUARD
ALTER TABLE commerce."order"
    ADD COLUMN IF NOT EXISTS restocked_on_cancel_at TIMESTAMPTZ;

-- 3. GRANT OUTBOX INSERT TO ADMIN ROLE (required by POST/PATCH /api/admin/products & PATCH /api/admin/orders)
GRANT INSERT ON commerce.outbox_event TO zequee_admin_auth;

DROP POLICY IF EXISTS zequee_admin_auth_outbox_insert ON commerce.outbox_event;
CREATE POLICY zequee_admin_auth_outbox_insert
    ON commerce.outbox_event FOR INSERT TO zequee_admin_auth WITH CHECK (true);

-- 4. SECURITY DEFINER ATOMIC DISCOUNT VALIDATION & CONSUMPTION
-- Allows zequee_app to atomically validate and increment uses_count without granting direct
-- UPDATE privilege on commerce.discount_code (prevents tampering with percentage/cap values).
CREATE OR REPLACE FUNCTION commerce.consume_discount_atomic(
    p_code TEXT,
    p_subtotal_cents INT,
    p_consume BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
    valid BOOLEAN,
    reason TEXT,
    normalized_code TEXT,
    discount_type TEXT,
    discount_value INT,
    free_shipping BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = commerce, pg_catalog
AS $$
DECLARE
    v_clean TEXT := UPPER(TRIM(COALESCE(p_code, '')));
    v_row commerce.discount_code%ROWTYPE;
BEGIN
    IF v_clean = '' THEN
        RETURN QUERY SELECT FALSE, 'EMPTY_CODE'::TEXT, NULL::TEXT, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    SELECT * INTO v_row
    FROM commerce.discount_code
    WHERE code = v_clean
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, 'DISCOUNT_NOT_FOUND'::TEXT, v_clean, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    IF NOT v_row.is_active THEN
        RETURN QUERY SELECT FALSE, 'DISCOUNT_INACTIVE'::TEXT, v_row.code, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    IF v_row.expires_at IS NOT NULL AND v_row.expires_at <= NOW() THEN
        RETURN QUERY SELECT FALSE, 'DISCOUNT_EXPIRED'::TEXT, v_row.code, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    IF p_subtotal_cents < v_row.min_order_usd_cents THEN
        RETURN QUERY SELECT FALSE, 'MIN_ORDER_NOT_MET'::TEXT, v_row.code, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    IF v_row.max_uses IS NOT NULL AND v_row.uses_count >= v_row.max_uses THEN
        RETURN QUERY SELECT FALSE, 'DISCOUNT_MAX_USES_REACHED'::TEXT, v_row.code, NULL::TEXT, 0, FALSE;
        RETURN;
    END IF;

    IF p_consume THEN
        UPDATE commerce.discount_code
        SET uses_count = uses_count + 1
        WHERE code = v_row.code
          AND is_active = TRUE
          AND (max_uses IS NULL OR uses_count < max_uses);

        IF NOT FOUND THEN
            RETURN QUERY SELECT FALSE, 'DISCOUNT_MAX_USES_REACHED'::TEXT, v_row.code, NULL::TEXT, 0, FALSE;
            RETURN;
        END IF;
    END IF;

    RETURN QUERY SELECT
        TRUE,
        'OK'::TEXT,
        v_row.code,
        v_row.discount_type,
        v_row.value,
        (v_row.discount_type = 'free_shipping');
END;
$$;

-- 5. SECURITY DEFINER ATOMIC ORDER CANCELLATION INVENTORY RESTORATION
-- Restores committed order_item quantities once (guarded by restocked_on_cancel_at IS NULL)
-- and appends immutable 'release' records to commerce.inventory_movement.
CREATE OR REPLACE FUNCTION commerce.restore_order_inventory_atomic(
    p_order_id TEXT,
    p_actor_id TEXT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = commerce, pg_catalog
AS $$
DECLARE
    v_claimed_id TEXT;
    r RECORD;
    v_restored INT := 0;
BEGIN
    UPDATE commerce."order"
    SET restocked_on_cancel_at = NOW(),
        updated_at = NOW()
    WHERE id = p_order_id
      AND restocked_on_cancel_at IS NULL
    RETURNING id INTO v_claimed_id;

    IF v_claimed_id IS NULL THEN
        RETURN 0;
    END IF;

    FOR r IN
        SELECT variant_id, quantity
        FROM commerce.order_item
        WHERE order_id = p_order_id
        ORDER BY variant_id ASC
    LOOP
        UPDATE commerce.inventory_level
        SET stocked_quantity = stocked_quantity + r.quantity,
            updated_at = NOW()
        WHERE variant_id = r.variant_id;

        INSERT INTO commerce.inventory_movement (
            variant_id, delta_stocked, delta_reserved, movement_type, actor_id, reference_id, reason
        ) VALUES (
            r.variant_id, r.quantity, 0, 'release', p_actor_id, p_order_id, 'Customer pre-shipment order cancellation restock'
        );

        v_restored := v_restored + 1;
    END LOOP;

    RETURN v_restored;
END;
$$;

-- Lock down execute grants on all new functions cleanly (zero PUBLIC/anon/authenticated access)
REVOKE ALL ON FUNCTION commerce.consume_discount_atomic(TEXT, INT, BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION commerce.restore_order_inventory_atomic(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION commerce.consume_discount_atomic(TEXT, INT, BOOLEAN) TO service_role, zequee_app, zequee_admin_auth;
GRANT EXECUTE ON FUNCTION commerce.restore_order_inventory_atomic(TEXT, TEXT) TO service_role, zequee_app, zequee_admin_auth;
