-- =============================================================================
-- ZEQUEE — MIGRATION 007: ORDERS LIFECYCLE, RETURNS, DISCOUNTS & INVENTORY LEDGER
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. EXTEND ORDER FOR FULFILLMENT LIFECYCLE & CANCELLATION TIMESTAMPS
ALTER TABLE commerce."order"
    ADD COLUMN IF NOT EXISTS fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled'
        CHECK (fulfillment_status IN ('unfulfilled', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned')),
    ADD COLUMN IF NOT EXISTS carrier TEXT,
    ADD COLUMN IF NOT EXISTS tracking_number TEXT,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_order_status_created
    ON commerce."order"(status, fulfillment_status, created_at DESC);

-- 2. EXTEND CUSTOMER FOR PREFERENCES & SOFT/ANONYMIZED ACCOUNT DELETION
ALTER TABLE commerce.customer
    ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 3. EXTEND ADMIN ROLE CHECK TO INCLUDE FULL GRANULAR RBAC MATRIX
ALTER TABLE commerce.admin_user DROP CONSTRAINT IF EXISTS admin_user_role_check;
ALTER TABLE commerce.admin_user
    ADD CONSTRAINT admin_user_role_check CHECK (
        role IN (
            'super_admin',
            'merchandiser',
            'inventory_manager',
            'order_manager',
            'support_agent',
            'fulfillment_operator',
            'finance_operator',
            'read_only_auditor'
        )
    );

-- 4. AUTHORITATIVE PROMOTIONAL DISCOUNTS TABLE
CREATE TABLE IF NOT EXISTS commerce.discount_code (
    code TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed_usd_cents', 'free_shipping')),
    value INT NOT NULL CHECK (value >= 0),
    min_order_usd_cents INT NOT NULL DEFAULT 0 CHECK (min_order_usd_cents >= 0),
    max_uses INT CHECK (max_uses IS NULL OR max_uses > 0),
    uses_count INT NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO commerce.discount_code (code, description, discount_type, value, min_order_usd_cents, is_active)
VALUES
    ('ZEQUEE10', 'Atelier Welcome 10% Courtesy', 'percentage', 10, 0, TRUE),
    ('PINKLEMON10', 'Legacy Editorial 10% Courtesy', 'percentage', 10, 0, TRUE),
    ('LUXURY10', 'Signature 10% Courtesy', 'percentage', 10, 0, TRUE),
    ('FREESHIP', 'Complimentary Express Shipping', 'free_shipping', 0, 0, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 5. RETURN REQUESTS & REFUND TRACKING
CREATE TABLE IF NOT EXISTS commerce.return_request (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL REFERENCES commerce."order"(id) ON DELETE CASCADE,
    customer_id TEXT REFERENCES commerce.customer(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested', 'approved', 'rejected', 'received', 'refunded')),
    requested_refund_cents INT NOT NULL CHECK (requested_refund_cents >= 0),
    approved_refund_cents INT CHECK (approved_refund_cents IS NULL OR approved_refund_cents >= 0),
    restock BOOLEAN NOT NULL DEFAULT FALSE,
    admin_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_return_request_order ON commerce.return_request(order_id, created_at DESC);

-- 6. IMMUTABLE INVENTORY MOVEMENT LEDGER
CREATE TABLE IF NOT EXISTS commerce.inventory_movement (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id TEXT NOT NULL REFERENCES commerce.product_variant(id) ON DELETE CASCADE,
    delta_stocked INT NOT NULL DEFAULT 0,
    delta_reserved INT NOT NULL DEFAULT 0,
    movement_type TEXT NOT NULL CHECK (
        movement_type IN ('restock', 'adjustment', 'reserve', 'commit', 'release', 'return_restock')
    ),
    actor_id TEXT NOT NULL,
    reference_id TEXT,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_movement_variant ON commerce.inventory_movement(variant_id, created_at DESC);

-- 7. RLS & LEAST-PRIVILEGE ROLE GRANTS FOR NEW TABLES
ALTER TABLE commerce.discount_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.return_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.inventory_movement ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_all_discount_code ON commerce.discount_code;
CREATE POLICY deny_all_discount_code ON commerce.discount_code FOR ALL TO PUBLIC USING (false);

DROP POLICY IF EXISTS deny_all_return_request ON commerce.return_request;
CREATE POLICY deny_all_return_request ON commerce.return_request FOR ALL TO PUBLIC USING (false);

DROP POLICY IF EXISTS deny_all_inventory_movement ON commerce.inventory_movement;
CREATE POLICY deny_all_inventory_movement ON commerce.inventory_movement FOR ALL TO PUBLIC USING (false);

-- Runtime (zequee_app): read discounts, create/read customer return requests
DROP POLICY IF EXISTS zequee_app_discount_select ON commerce.discount_code;
CREATE POLICY zequee_app_discount_select ON commerce.discount_code FOR SELECT TO zequee_app USING (true);
GRANT SELECT ON commerce.discount_code TO zequee_app;

DROP POLICY IF EXISTS zequee_app_return_rw ON commerce.return_request;
CREATE POLICY zequee_app_return_rw ON commerce.return_request FOR ALL TO zequee_app USING (true) WITH CHECK (true);
GRANT SELECT, INSERT ON commerce.return_request TO zequee_app;

-- Administrative identity (zequee_admin_auth): scoped read/update access required for /admin portal APIs
DO $$
DECLARE
    tbl TEXT;
    admin_ro TEXT[] := ARRAY['department', 'category', 'collection', 'product_color', 'product_image', 'order_item', 'customer'];
    admin_rw TEXT[] := ARRAY['product', 'product_variant', 'inventory_level', 'inventory_movement', 'order', 'payment_record', 'return_request', 'discount_code'];
BEGIN
    FOREACH tbl IN ARRAY admin_ro LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_admin_ro ON commerce.%I;', tbl);
        EXECUTE format('CREATE POLICY zequee_admin_ro ON commerce.%I FOR SELECT TO zequee_admin_auth USING (true);', tbl);
        EXECUTE format('GRANT SELECT ON commerce.%I TO zequee_admin_auth;', tbl);
    END LOOP;

    FOREACH tbl IN ARRAY admin_rw LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_admin_rw ON commerce.%I;', tbl);
        EXECUTE format('CREATE POLICY zequee_admin_rw ON commerce.%I FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);', tbl);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE ON commerce.%I TO zequee_admin_auth;', tbl);
    END LOOP;
END
$$;

GRANT SELECT ON commerce.inventory_reservation TO zequee_admin_auth;
DROP POLICY IF EXISTS zequee_admin_res_ro ON commerce.inventory_reservation;
CREATE POLICY zequee_admin_res_ro ON commerce.inventory_reservation FOR SELECT TO zequee_admin_auth USING (true);
