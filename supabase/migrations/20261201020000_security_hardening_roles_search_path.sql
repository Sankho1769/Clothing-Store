-- =============================================================================
-- ZEQUEE — PHASE 8.1 DATABASE AUTHORIZATION & FUNCTION SEARCH-PATH HARDENING
-- 1. Enforces SECURITY DEFINER + locked search_path (commerce, pg_catalog)
-- 2. Separates database privileges across specialized functional roles
-- 3. Restricts zequee_app from mutating catalogue, inventory levels, audit logs,
--    admin users, or migration tracking directly
-- =============================================================================

-- 1. PROVISION SEPARATED SPECIALIZED ROLES (NOLOGIN by default; mapped in Supabase)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_catalog_manager') THEN
        CREATE ROLE zequee_catalog_manager NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_inventory_admin') THEN
        CREATE ROLE zequee_inventory_admin NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_admin_auth') THEN
        CREATE ROLE zequee_admin_auth NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'zequee_finance') THEN
        CREATE ROLE zequee_finance NOLOGIN;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA commerce TO zequee_catalog_manager, zequee_inventory_admin, zequee_admin_auth, zequee_finance;

-- 2. LOCK SEARCH_PATH & SECURITY DEFINER ON ALL COMMERCE FUNCTIONS
ALTER FUNCTION commerce.prevent_audit_log_tampering()
    SET search_path = commerce, pg_catalog;

ALTER FUNCTION commerce.reserve_inventory_atomic(TEXT, TEXT, INT, INT)
    SECURITY DEFINER
    SET search_path = commerce, pg_catalog;

ALTER FUNCTION commerce.release_expired_reservations()
    SECURITY DEFINER
    SET search_path = commerce, pg_catalog;

ALTER FUNCTION commerce.commit_inventory_reservation(TEXT)
    SECURITY DEFINER
    SET search_path = commerce, pg_catalog;

ALTER FUNCTION commerce.release_cart_reservation(TEXT)
    SECURITY DEFINER
    SET search_path = commerce, pg_catalog;

ALTER FUNCTION commerce.check_rate_limit(TEXT, INT, INT)
    SECURITY DEFINER
    SET search_path = commerce, pg_catalog;

-- Lock down function execution permissions
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA commerce FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION commerce.reserve_inventory_atomic(TEXT, TEXT, INT, INT) TO service_role, zequee_app;
GRANT EXECUTE ON FUNCTION commerce.commit_inventory_reservation(TEXT) TO service_role, zequee_app;
GRANT EXECUTE ON FUNCTION commerce.release_cart_reservation(TEXT) TO service_role, zequee_app, zequee_worker;
GRANT EXECUTE ON FUNCTION commerce.release_expired_reservations() TO service_role, zequee_app, zequee_worker;
GRANT EXECUTE ON FUNCTION commerce.check_rate_limit(TEXT, INT, INT) TO service_role, zequee_app;

-- 3. STRICT ROLE SEPARATION ON COMMERCE TABLES
-- Reset overly broad DML grant on zequee_app
REVOKE ALL ON ALL TABLES IN SCHEMA commerce FROM PUBLIC, anon, authenticated, zequee_app;

-- A) Customer-facing runtime role (zequee_app):
-- Read-only on catalogue and stock levels (mutations must go through atomic SECURITY DEFINER functions)
GRANT SELECT ON
    commerce.department,
    commerce.category,
    commerce.collection,
    commerce.product,
    commerce.product_color,
    commerce.product_image,
    commerce.product_variant,
    commerce.inventory_level,
    commerce.inventory_reservation
TO zequee_app;

-- Append-only on audit_log
GRANT SELECT, INSERT ON commerce.audit_log TO zequee_app;

-- Read/write on customer identity, carts, wishlists, orders, idempotency, rate limits
GRANT SELECT, INSERT, UPDATE, DELETE ON
    commerce.customer,
    commerce.customer_session,
    commerce.auth_token,
    commerce.customer_address,
    commerce.wishlist,
    commerce.wishlist_item,
    commerce.newsletter_subscriber,
    commerce.product_review,
    commerce.cart,
    commerce.cart_item,
    commerce.idempotency_record,
    commerce."order",
    commerce.order_item,
    commerce.payment_record,
    commerce.payment_webhook_event,
    commerce.rate_limit_bucket
TO zequee_app;

-- B) Catalogue Manager Role (zequee_catalog_manager)
GRANT SELECT, INSERT, UPDATE, DELETE ON
    commerce.department,
    commerce.category,
    commerce.collection,
    commerce.product,
    commerce.product_color,
    commerce.product_image,
    commerce.product_variant
TO zequee_catalog_manager;
GRANT INSERT ON commerce.audit_log TO zequee_catalog_manager;

-- C) Inventory Admin Role (zequee_inventory_admin)
GRANT SELECT, INSERT, UPDATE ON commerce.inventory_level TO zequee_inventory_admin;
GRANT SELECT ON commerce.inventory_reservation, commerce.product_variant TO zequee_inventory_admin;
GRANT INSERT ON commerce.audit_log TO zequee_inventory_admin;

-- D) Admin Auth & Audit Role (zequee_admin_auth)
GRANT SELECT, INSERT, UPDATE ON commerce.admin_user TO zequee_admin_auth;
GRANT SELECT, INSERT ON commerce.audit_log TO zequee_admin_auth;

-- E) Financial Operations Role (zequee_finance)
GRANT SELECT, INSERT, UPDATE ON
    commerce.payment_record,
    commerce.payment_webhook_event,
    commerce.idempotency_record,
    commerce."order"
TO zequee_finance;
GRANT SELECT ON commerce.order_item TO zequee_finance;
GRANT INSERT ON commerce.audit_log TO zequee_finance;

-- 4. RLS POLICIES FOR SEPARATED ADMIN / SPECIALIZED ROLES
DO $$
DECLARE
    tbl TEXT;
    cat_tables TEXT[] := ARRAY['department', 'category', 'collection', 'product', 'product_color', 'product_image', 'product_variant'];
    fin_tables TEXT[] := ARRAY['payment_record', 'payment_webhook_event', 'idempotency_record', 'order', 'order_item'];
BEGIN
    FOREACH tbl IN ARRAY cat_tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_catalog_mgr_all ON commerce.%I;', tbl);
        EXECUTE format('CREATE POLICY zequee_catalog_mgr_all ON commerce.%I FOR ALL TO zequee_catalog_manager USING (true) WITH CHECK (true);', tbl);
    END LOOP;

    FOREACH tbl IN ARRAY fin_tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_finance_all ON commerce.%I;', tbl);
        EXECUTE format('CREATE POLICY zequee_finance_all ON commerce.%I FOR ALL TO zequee_finance USING (true) WITH CHECK (true);', tbl);
    END LOOP;
END $$;

DROP POLICY IF EXISTS zequee_inv_admin_level ON commerce.inventory_level;
CREATE POLICY zequee_inv_admin_level ON commerce.inventory_level FOR ALL TO zequee_inventory_admin USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_inv_admin_res ON commerce.inventory_reservation;
CREATE POLICY zequee_inv_admin_res ON commerce.inventory_reservation FOR SELECT TO zequee_inventory_admin USING (true);

DROP POLICY IF EXISTS zequee_admin_auth_users ON commerce.admin_user;
CREATE POLICY zequee_admin_auth_users ON commerce.admin_user FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_auth_audit ON commerce.audit_log;
CREATE POLICY zequee_admin_auth_audit ON commerce.audit_log FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

-- 5. DEFAULT PRIVILEGES LOCKDOWN FOR FUTURE TABLES & FUNCTIONS
ALTER DEFAULT PRIVILEGES IN SCHEMA commerce REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA commerce REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA commerce REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
