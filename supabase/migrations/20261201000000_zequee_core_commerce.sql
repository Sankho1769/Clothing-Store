-- =============================================================================
-- ZEQUEE — CORE COMMERCE, CATALOGUE, AUTHENTICATION & ORDER SCHEMA
-- Infrastructure: Supabase PostgreSQL 16 (Isolated 'commerce' schema)
-- Repeatable / Idempotent DDL Migration
-- =============================================================================

-- 0. SCHEMA MIGRATION TRACKING
CREATE TABLE IF NOT EXISTS commerce.schema_migrations (
    version TEXT PRIMARY KEY,
    checksum TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure sample flag exists on inventory_level for clear demo data identification
ALTER TABLE commerce.inventory_level
    ADD COLUMN IF NOT EXISTS is_sample_inventory BOOLEAN NOT NULL DEFAULT TRUE;

-- 1. CATALOGUE TAXONOMY (DEPARTMENTS, CATEGORIES, COLLECTIONS)
CREATE TABLE IF NOT EXISTS commerce.department (
    id TEXT PRIMARY KEY CHECK (id IN ('women', 'men', 'kids')),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS commerce.category (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS commerce.collection (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PRODUCTS, COLORS, MEDIA & VARIANTS
CREATE TABLE IF NOT EXISTS commerce.product (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    description TEXT NOT NULL,
    department_id TEXT NOT NULL REFERENCES commerce.department(id) ON DELETE RESTRICT,
    category_id TEXT NOT NULL REFERENCES commerce.category(id) ON DELETE RESTRICT,
    collection_id TEXT NOT NULL REFERENCES commerce.collection(id) ON DELETE RESTRICT,
    material TEXT NOT NULL,
    care_instructions TEXT NOT NULL,
    base_price_usd INT NOT NULL CHECK (base_price_usd >= 0),
    sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
    has_3d_model BOOLEAN NOT NULL DEFAULT FALSE,
    model_3d_type TEXT CHECK (model_3d_type IS NULL OR model_3d_type IN ('coat', 'dress', 'shirt', 'knit')),
    is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
    is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_demo_catalogue BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_dept_cat ON commerce.product(department_id, category_id) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_product_featured ON commerce.product(is_featured, is_new_arrival) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_product_price ON commerce.product(base_price_usd) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS commerce.product_color (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL REFERENCES commerce.product(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    hex TEXT NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT uq_product_color UNIQUE (product_id, name)
);

CREATE INDEX IF NOT EXISTS idx_product_color_pid ON commerce.product_color(product_id);

CREATE TABLE IF NOT EXISTS commerce.product_image (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL REFERENCES commerce.product(id) ON DELETE CASCADE,
    color_name TEXT,
    url TEXT NOT NULL,
    alt_text TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    CONSTRAINT uq_product_image_sort UNIQUE (product_id, sort_order, url)
);

CREATE INDEX IF NOT EXISTS idx_product_image_pid ON commerce.product_image(product_id);

CREATE TABLE IF NOT EXISTS commerce.product_variant (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES commerce.product(id) ON DELETE CASCADE,
    sku TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    size TEXT NOT NULL,
    color_name TEXT NOT NULL,
    color_hex TEXT NOT NULL,
    price_override_usd INT CHECK (price_override_usd IS NULL OR price_override_usd >= 0),
    is_sample_inventory BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_variant_product_size_color UNIQUE (product_id, size, color_name)
);

CREATE INDEX IF NOT EXISTS idx_variant_product ON commerce.product_variant(product_id);
CREATE INDEX IF NOT EXISTS idx_variant_size ON commerce.product_variant(size);
CREATE INDEX IF NOT EXISTS idx_variant_color ON commerce.product_variant(color_name);

-- 3. CUSTOMER IDENTITY, SESSIONS, TOKENS & ADDRESSES
CREATE TABLE IF NOT EXISTS commerce.customer (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    phone TEXT,
    tier TEXT NOT NULL DEFAULT 'Atelier Client',
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMPTZ,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_email ON commerce.customer(email);

CREATE TABLE IF NOT EXISTS commerce.customer_session (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES commerce.customer(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    ip_hash TEXT,
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_token_hash ON commerce.customer_session(token_hash) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_session_customer ON commerce.customer_session(customer_id);

CREATE TABLE IF NOT EXISTS commerce.auth_token (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id TEXT NOT NULL REFERENCES commerce.customer(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_token_hash ON commerce.auth_token(token_hash) WHERE consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS commerce.customer_address (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id TEXT NOT NULL REFERENCES commerce.customer(id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT 'Primary',
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    line1 TEXT NOT NULL,
    city TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country_code TEXT NOT NULL DEFAULT 'US',
    phone TEXT,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_address_cid ON commerce.customer_address(customer_id);

-- Administrative Identity & MFA Boundary
CREATE TABLE IF NOT EXISTS commerce.admin_user (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'merchandiser', 'inventory_manager', 'support_agent', 'fulfillment_operator')),
    mfa_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    totp_secret_encrypted TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. PERSISTENT SHOPPING CARTS (GUEST & AUTHENTICATED)
CREATE TABLE IF NOT EXISTS commerce.cart (
    id TEXT PRIMARY KEY,
    customer_id TEXT REFERENCES commerce.customer(id) ON DELETE SET NULL,
    guest_token_hash TEXT UNIQUE,
    region_code TEXT NOT NULL DEFAULT 'US',
    discount_code TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'converted', 'abandoned')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_customer_active ON commerce.cart(customer_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS commerce.cart_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id TEXT NOT NULL REFERENCES commerce.cart(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES commerce.product(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES commerce.product_variant(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity > 0 AND quantity <= 20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_cart_item_variant UNIQUE (cart_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_item_cart ON commerce.cart_item(cart_id);

-- 5. ORDERS, ORDER LINE ITEMS & PAYMENT BOUNDARY
CREATE TABLE IF NOT EXISTS commerce."order" (
    id TEXT PRIMARY KEY,
    customer_id TEXT REFERENCES commerce.customer(id) ON DELETE SET NULL,
    cart_id TEXT REFERENCES commerce.cart(id) ON DELETE SET NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    shipping_address JSONB NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    region_code TEXT NOT NULL DEFAULT 'US',
    subtotal_usd_cents INT NOT NULL CHECK (subtotal_usd_cents >= 0),
    discount_usd_cents INT NOT NULL DEFAULT 0 CHECK (discount_usd_cents >= 0),
    tax_usd_cents INT NOT NULL DEFAULT 0 CHECK (tax_usd_cents >= 0),
    shipping_usd_cents INT NOT NULL DEFAULT 0 CHECK (shipping_usd_cents >= 0),
    total_usd_cents INT NOT NULL CHECK (total_usd_cents >= 0),
    discount_code TEXT,
    status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'authorized', 'paid', 'payment_failed', 'fulfilled', 'cancelled', 'refunded')),
    payment_provider TEXT NOT NULL DEFAULT 'unassigned_sandbox',
    payment_intent_id TEXT,
    is_demo_order BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_customer ON commerce."order"(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS commerce.order_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL REFERENCES commerce."order"(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES commerce.product(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES commerce.product_variant(id) ON DELETE RESTRICT,
    sku TEXT NOT NULL,
    product_title TEXT NOT NULL,
    size TEXT NOT NULL,
    color_name TEXT NOT NULL,
    unit_price_usd_cents INT NOT NULL CHECK (unit_price_usd_cents >= 0),
    quantity INT NOT NULL CHECK (quantity > 0),
    line_total_usd_cents INT NOT NULL CHECK (line_total_usd_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_item_order ON commerce.order_item(order_id);

CREATE TABLE IF NOT EXISTS commerce.payment_record (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id TEXT NOT NULL REFERENCES commerce."order"(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_intent_id TEXT UNIQUE,
    amount_usd_cents INT NOT NULL CHECK (amount_usd_cents >= 0),
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'requires_provider_approval' CHECK (status IN ('requires_provider_approval', 'requires_payment_method', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded')),
    refunded_usd_cents INT NOT NULL DEFAULT 0 CHECK (refunded_usd_cents >= 0),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_order ON commerce.payment_record(order_id);

CREATE TABLE IF NOT EXISTS commerce.payment_webhook_event (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL,
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_webhook_provider_event UNIQUE (provider, provider_event_id)
);

-- 6. DATABASE-BACKED RATE LIMITING BUCKET
CREATE TABLE IF NOT EXISTS commerce.rate_limit_bucket (
    bucket_key TEXT PRIMARY KEY,
    window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attempt_count INT NOT NULL DEFAULT 1
);

-- 7. TRANSACTIONAL INVENTORY & RATE LIMIT FUNCTIONS
CREATE OR REPLACE FUNCTION commerce.commit_inventory_reservation(
    p_cart_id TEXT
)
RETURNS INT AS $$
DECLARE
    r RECORD;
    v_committed INT := 0;
BEGIN
    FOR r IN
        SELECT id, variant_id, quantity
        FROM commerce.inventory_reservation
        WHERE cart_id = p_cart_id
          AND is_completed = FALSE
          AND expires_at >= NOW()
        FOR UPDATE
    LOOP
        UPDATE commerce.inventory_level
        SET stocked_quantity = stocked_quantity - r.quantity,
            reserved_quantity = GREATEST(0, reserved_quantity - r.quantity),
            updated_at = NOW()
        WHERE variant_id = r.variant_id
          AND stocked_quantity >= r.quantity;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Insufficient stocked inventory during reservation commit for variant %', r.variant_id;
        END IF;

        UPDATE commerce.inventory_reservation
        SET is_completed = TRUE
        WHERE id = r.id;

        v_committed := v_committed + 1;
    END LOOP;

    RETURN v_committed;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION commerce.release_cart_reservation(
    p_cart_id TEXT
)
RETURNS INT AS $$
DECLARE
    r RECORD;
    v_released INT := 0;
BEGIN
    FOR r IN
        SELECT id, variant_id, quantity
        FROM commerce.inventory_reservation
        WHERE cart_id = p_cart_id
          AND is_completed = FALSE
        FOR UPDATE
    LOOP
        UPDATE commerce.inventory_level
        SET reserved_quantity = GREATEST(0, reserved_quantity - r.quantity),
            updated_at = NOW()
        WHERE variant_id = r.variant_id;

        UPDATE commerce.inventory_reservation
        SET is_completed = TRUE
        WHERE id = r.id;

        v_released := v_released + 1;
    END LOOP;

    RETURN v_released;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION commerce.check_rate_limit(
    p_bucket_key TEXT,
    p_max_attempts INT,
    p_window_seconds INT
)
RETURNS BOOLEAN AS $$
DECLARE
    v_count INT;
    v_window_start TIMESTAMPTZ;
BEGIN
    INSERT INTO commerce.rate_limit_bucket (bucket_key, window_start, attempt_count)
    VALUES (p_bucket_key, NOW(), 1)
    ON CONFLICT (bucket_key) DO UPDATE
    SET attempt_count = CASE
            WHEN commerce.rate_limit_bucket.window_start + (p_window_seconds || ' seconds')::INTERVAL < NOW() THEN 1
            ELSE commerce.rate_limit_bucket.attempt_count + 1
        END,
        window_start = CASE
            WHEN commerce.rate_limit_bucket.window_start + (p_window_seconds || ' seconds')::INTERVAL < NOW() THEN NOW()
            ELSE commerce.rate_limit_bucket.window_start
        END
    RETURNING attempt_count, window_start INTO v_count, v_window_start;

    RETURN v_count <= p_max_attempts;
END;
$$ LANGUAGE plpgsql;

-- 8. ROW LEVEL SECURITY & LEAST-PRIVILEGE ROLE POLICIES
ALTER TABLE commerce.department ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.category ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.collection ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product_color ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product_image ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product_variant ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.customer_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.auth_token ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.customer_address ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.admin_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.cart ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.cart_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce."order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.order_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.payment_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.payment_webhook_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.rate_limit_bucket ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.schema_migrations ENABLE ROW LEVEL SECURITY;

-- Deny public/anon PostgREST access across sensitive tables; allow read only on published catalog if ever exposed internally
DROP POLICY IF EXISTS deny_all_customer ON commerce.customer;
CREATE POLICY deny_all_customer ON commerce.customer FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_customer_session ON commerce.customer_session;
CREATE POLICY deny_all_customer_session ON commerce.customer_session FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_auth_token ON commerce.auth_token;
CREATE POLICY deny_all_auth_token ON commerce.auth_token FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_customer_address ON commerce.customer_address;
CREATE POLICY deny_all_customer_address ON commerce.customer_address FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_admin_user ON commerce.admin_user;
CREATE POLICY deny_all_admin_user ON commerce.admin_user FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_cart ON commerce.cart;
CREATE POLICY deny_all_cart ON commerce.cart FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_cart_item ON commerce.cart_item;
CREATE POLICY deny_all_cart_item ON commerce.cart_item FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_order ON commerce."order";
CREATE POLICY deny_all_order ON commerce."order" FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_order_item ON commerce.order_item;
CREATE POLICY deny_all_order_item ON commerce.order_item FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_payment_record ON commerce.payment_record;
CREATE POLICY deny_all_payment_record ON commerce.payment_record FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_webhook_event ON commerce.payment_webhook_event;
CREATE POLICY deny_all_webhook_event ON commerce.payment_webhook_event FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_rate_limit ON commerce.rate_limit_bucket;
CREATE POLICY deny_all_rate_limit ON commerce.rate_limit_bucket FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_schema_migrations ON commerce.schema_migrations;
CREATE POLICY deny_all_schema_migrations ON commerce.schema_migrations FOR ALL TO PUBLIC USING (false);

-- Grant full runtime DML access to least-privilege application role (zequee_app) via explicit RLS policies
-- NOTE: Schema usage itself remains revoked from anon and authenticated!
DO $$
DECLARE
    tbl TEXT;
    all_tables TEXT[] := ARRAY[
        'audit_log', 'idempotency_record', 'inventory_reservation', 'inventory_level',
        'wishlist', 'wishlist_item', 'newsletter_subscriber', 'product_review',
        'department', 'category', 'collection', 'product', 'product_color',
        'product_image', 'product_variant', 'customer', 'customer_session',
        'auth_token', 'customer_address', 'cart', 'cart_item',
        'order', 'order_item', 'payment_record', 'payment_webhook_event', 'rate_limit_bucket'
    ];
BEGIN
    FOREACH tbl IN ARRAY all_tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_app_runtime_all ON commerce.%I;', tbl);
        EXECUTE format('CREATE POLICY zequee_app_runtime_all ON commerce.%I FOR ALL TO zequee_app USING (true) WITH CHECK (true);', tbl);
    END LOOP;
END $$;

-- Worker role policies (background inventory release & audit logging only)
DROP POLICY IF EXISTS zequee_worker_audit ON commerce.audit_log;
CREATE POLICY zequee_worker_audit ON commerce.audit_log FOR ALL TO zequee_worker USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS zequee_worker_inv_level ON commerce.inventory_level;
CREATE POLICY zequee_worker_inv_level ON commerce.inventory_level FOR ALL TO zequee_worker USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS zequee_worker_inv_res ON commerce.inventory_reservation;
CREATE POLICY zequee_worker_inv_res ON commerce.inventory_reservation FOR ALL TO zequee_worker USING (true) WITH CHECK (true);

-- Re-enforce schema lockdown & explicit DML/EXEC grants
REVOKE ALL ON SCHEMA commerce FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA commerce FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA commerce TO postgres, service_role, zequee_app, zequee_migrator, zequee_worker;
GRANT ALL ON SCHEMA commerce TO zequee_migrator;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA commerce TO service_role, zequee_app;
REVOKE ALL ON commerce.admin_user, commerce.schema_migrations FROM zequee_app;
GRANT SELECT, INSERT, UPDATE ON commerce.audit_log, commerce.inventory_reservation, commerce.inventory_level TO zequee_worker;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA commerce TO service_role, zequee_app, zequee_worker;
