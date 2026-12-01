-- =============================================================================
-- ZEQUEE — ENTERPRISE DATABASE SCHEMA & SECURITY CONTROLS
-- Infrastructure: Supabase PostgreSQL 16
-- Schema Isolation: 'commerce' (Isolated from default client PostgREST Data API)
-- =============================================================================

-- 1. ISOLATED COMMERCE SCHEMA & LEAST-PRIVILEGE ROLES
CREATE SCHEMA IF NOT EXISTS commerce;

-- Ensure environment roles exist safely for both local PostgreSQL and Supabase
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_app') THEN
        CREATE ROLE zequee_app NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_migrator') THEN
        CREATE ROLE zequee_migrator NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_worker') THEN
        CREATE ROLE zequee_worker NOLOGIN;
    END IF;
END
$$;

-- Deny direct PostgREST access to public roles by default
REVOKE ALL ON SCHEMA commerce FROM anon, authenticated;
GRANT USAGE ON SCHEMA commerce TO postgres, service_role, zequee_app, zequee_migrator, zequee_worker;
GRANT ALL ON SCHEMA commerce TO zequee_migrator;

-- 2. IMMUTABLE AUDIT LOG (OWASP ASVS 7.1)
CREATE TABLE IF NOT EXISTS commerce.audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    payload_hash TEXT,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger to prevent any mutation or deletion of audit logs (Append-Only)
CREATE OR REPLACE FUNCTION commerce.prevent_audit_log_tampering()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit log entries are immutable and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_log_tamper_guard ON commerce.audit_log;
CREATE TRIGGER audit_log_tamper_guard
BEFORE UPDATE OR DELETE ON commerce.audit_log
FOR EACH ROW EXECUTE FUNCTION commerce.prevent_audit_log_tampering();

-- 3. IDEMPOTENCY RECORD TABLE (OWASP ASVS 13.2)
CREATE TABLE IF NOT EXISTS commerce.idempotency_record (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    idempotency_key TEXT NOT NULL,
    scope TEXT NOT NULL, -- e.g. 'checkout_submit', 'order_capture'
    request_hash TEXT NOT NULL,
    response_status INT,
    response_body JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    CONSTRAINT uq_idempotency_key_scope UNIQUE (idempotency_key, scope)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_lookup 
ON commerce.idempotency_record(idempotency_key, scope);

-- 4. ATOMIC INVENTORY CONCURRENCY RESERVATION
CREATE TABLE IF NOT EXISTS commerce.inventory_reservation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id TEXT NOT NULL,
    cart_id TEXT NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    expires_at TIMESTAMPTZ NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservation_variant_cart 
ON commerce.inventory_reservation(variant_id, cart_id) 
WHERE is_completed = FALSE;

-- Standalone Inventory Levels Table (Mirrored / Extensible for Medusa)
CREATE TABLE IF NOT EXISTS commerce.inventory_level (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id TEXT NOT NULL UNIQUE,
    location_id TEXT NOT NULL DEFAULT 'loc_flagship_london',
    stocked_quantity INT NOT NULL DEFAULT 0,
    reserved_quantity INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_positive_available CHECK (stocked_quantity - reserved_quantity >= 0)
);

-- Concurrency-Safe Atomic Reservation Function (Prevents overselling under 10k users)
CREATE OR REPLACE FUNCTION commerce.reserve_inventory_atomic(
    p_variant_id TEXT,
    p_cart_id TEXT,
    p_quantity INT,
    p_timeout_minutes INT DEFAULT 15
)
RETURNS BOOLEAN AS $$
DECLARE
    v_available INT;
BEGIN
    -- 1. Attempt atomic reservation directly on inventory_level row with row-level lock
    UPDATE commerce.inventory_level
    SET reserved_quantity = reserved_quantity + p_quantity,
        updated_at = NOW()
    WHERE variant_id = p_variant_id
      AND (stocked_quantity - reserved_quantity) >= p_quantity;

    -- If no row was updated, insufficient stock was available
    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    -- 2. Record individual reservation entry with TTL
    INSERT INTO commerce.inventory_reservation (
        variant_id,
        cart_id,
        quantity,
        expires_at
    ) VALUES (
        p_variant_id,
        p_cart_id,
        p_quantity,
        NOW() + (p_timeout_minutes || ' minutes')::INTERVAL
    );

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Periodic Expirations Release Function
CREATE OR REPLACE FUNCTION commerce.release_expired_reservations()
RETURNS INT AS $$
DECLARE
    r RECORD;
    v_released_count INT := 0;
BEGIN
    FOR r IN 
        SELECT id, variant_id, quantity 
        FROM commerce.inventory_reservation
        WHERE is_completed = FALSE 
          AND expires_at < NOW()
        FOR UPDATE SKIP LOCKED
    LOOP
        -- Restore stock on inventory level
        UPDATE commerce.inventory_level
        SET reserved_quantity = GREATEST(0, reserved_quantity - r.quantity),
            updated_at = NOW()
        WHERE variant_id = r.variant_id;

        -- Mark reservation completed/released
        UPDATE commerce.inventory_reservation
        SET is_completed = TRUE
        WHERE id = r.id;

        v_released_count := v_released_count + 1;
    END LOOP;

    RETURN v_released_count;
END;
$$ LANGUAGE plpgsql;

-- 5. WISHLIST & WISHLIST ITEMS
CREATE TABLE IF NOT EXISTS commerce.wishlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS commerce.wishlist_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wishlist_id UUID NOT NULL REFERENCES commerce.wishlist(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_wishlist_product UNIQUE (wishlist_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_customer ON commerce.wishlist(customer_id);

-- 6. NEWSLETTER SUBSCRIBERS WITH CONSENT AUDIT
CREATE TABLE IF NOT EXISTS commerce.newsletter_subscriber (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    consent_given BOOLEAN NOT NULL DEFAULT TRUE,
    consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source TEXT NOT NULL DEFAULT 'storefront_footer',
    ip_hash TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_newsletter_email ON commerce.newsletter_subscriber(email);

-- 7. VERIFIED CUSTOMER REVIEWS (Anti-Fabrication Enforcement)
CREATE TABLE IF NOT EXISTS commerce.product_review (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(120),
    review_body TEXT NOT NULL,
    is_verified_purchaser BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'pending_moderation' CHECK (status IN ('pending_moderation', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product ON commerce.product_review(product_id) WHERE status = 'approved';

-- 8. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE commerce.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.idempotency_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.inventory_reservation ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.inventory_level ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.wishlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.wishlist_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.newsletter_subscriber ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product_review ENABLE ROW LEVEL SECURITY;

-- Deny-by-default for anonymous and standard authenticated roles
-- Server backend connects with service_role / dedicated application role which has explicit grants
DROP POLICY IF EXISTS deny_all_audit ON commerce.audit_log;
CREATE POLICY deny_all_audit ON commerce.audit_log FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_idempotency ON commerce.idempotency_record;
CREATE POLICY deny_all_idempotency ON commerce.idempotency_record FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_reservations ON commerce.inventory_reservation;
CREATE POLICY deny_all_reservations ON commerce.inventory_reservation FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_inventory ON commerce.inventory_level;
CREATE POLICY deny_all_inventory ON commerce.inventory_level FOR ALL TO PUBLIC USING (false);
DROP POLICY IF EXISTS deny_all_newsletter ON commerce.newsletter_subscriber;
CREATE POLICY deny_all_newsletter ON commerce.newsletter_subscriber FOR ALL TO PUBLIC USING (false);

-- Public read for approved reviews only
DROP POLICY IF EXISTS public_read_approved_reviews ON commerce.product_review;
CREATE POLICY public_read_approved_reviews ON commerce.product_review
FOR SELECT TO PUBLIC USING (status = 'approved');

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA commerce TO service_role, zequee_app;
GRANT SELECT, INSERT, UPDATE ON commerce.audit_log, commerce.inventory_reservation, commerce.inventory_level TO zequee_worker;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA commerce TO service_role, zequee_app, zequee_worker;
