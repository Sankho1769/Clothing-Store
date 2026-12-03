-- =============================================================================
-- ZEQUEE — MIGRATION 006: FINALIZE ROLE PERMISSIONS, RLS HYGIENE & FUNCTION SAFETY
-- Target Engine: PostgreSQL 16 (Supabase & PGlite compatible)
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. ENSURE STRICT LEAST-PRIVILEGE ROLE ATTRIBUTES (NO SUPERUSER / NO BYPASSRLS)
DO $$
DECLARE
    r TEXT;
BEGIN
    FOREACH r IN ARRAY ARRAY[
        'zequee_app',
        'zequee_migrator',
        'zequee_worker',
        'zequee_catalog_manager',
        'zequee_inventory_admin',
        'zequee_admin_auth',
        'zequee_finance'
    ] LOOP
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = r) THEN
            EXECUTE format(
                'ALTER ROLE %I NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;',
                r
            );
        END IF;
    END LOOP;
EXCEPTION
    WHEN insufficient_privilege THEN
        -- Managed Supabase non-superuser roles without permission to ALTER certain role attributes
        NULL;
END
$$;

-- 2. COMPLETE RLS POLICIES ON commerce.admin_recovery_code (ADDED IN MIGRATION 005)
ALTER TABLE commerce.admin_recovery_code ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_all_admin_recovery_code ON commerce.admin_recovery_code;
CREATE POLICY deny_all_admin_recovery_code
    ON commerce.admin_recovery_code FOR ALL TO PUBLIC USING (false);

DROP POLICY IF EXISTS zequee_admin_auth_recovery_codes ON commerce.admin_recovery_code;
CREATE POLICY zequee_admin_auth_recovery_codes
    ON commerce.admin_recovery_code FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON commerce.admin_recovery_code TO zequee_admin_auth;

-- 3. ALLOW ADMIN AUTH ROLE READ-ONLY ACCESS TO OUTBOX STATS (/api/admin/outbox)
DROP POLICY IF EXISTS zequee_admin_auth_outbox_select ON commerce.outbox_event;
CREATE POLICY zequee_admin_auth_outbox_select
    ON commerce.outbox_event FOR SELECT TO zequee_admin_auth USING (true);

GRANT SELECT ON commerce.outbox_event TO zequee_admin_auth;

-- 4. REPLACE STALE BROAD 'zequee_app_runtime_all' RLS POLICIES ON READ-ONLY TABLES
DO $$
DECLARE
    tbl TEXT;
    readonly_tables TEXT[] := ARRAY[
        'department',
        'category',
        'collection',
        'product',
        'product_color',
        'product_image',
        'product_variant',
        'inventory_level',
        'inventory_reservation'
    ];
BEGIN
    FOREACH tbl IN ARRAY readonly_tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS zequee_app_runtime_all ON commerce.%I;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS zequee_app_runtime_select ON commerce.%I;', tbl);
        EXECUTE format(
            'CREATE POLICY zequee_app_runtime_select ON commerce.%I FOR SELECT TO zequee_app USING (true);',
            tbl
        );
    END LOOP;
END
$$;

-- Append-only enforcement on audit_log at both SQL GRANT and RLS policy layers
DROP POLICY IF EXISTS zequee_app_runtime_all ON commerce.audit_log;
DROP POLICY IF EXISTS zequee_app_audit_select ON commerce.audit_log;
CREATE POLICY zequee_app_audit_select
    ON commerce.audit_log FOR SELECT TO zequee_app USING (true);

DROP POLICY IF EXISTS zequee_app_audit_insert ON commerce.audit_log;
CREATE POLICY zequee_app_audit_insert
    ON commerce.audit_log FOR INSERT TO zequee_app WITH CHECK (true);

-- 5. RE-VERIFY FUNCTION SECURITY DEFINER, SEARCH_PATH & EXECUTE LOCKDOWN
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

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA commerce FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION commerce.reserve_inventory_atomic(TEXT, TEXT, INT, INT) TO service_role, zequee_app;
GRANT EXECUTE ON FUNCTION commerce.commit_inventory_reservation(TEXT) TO service_role, zequee_app;
GRANT EXECUTE ON FUNCTION commerce.release_cart_reservation(TEXT) TO service_role, zequee_app, zequee_worker;
GRANT EXECUTE ON FUNCTION commerce.release_expired_reservations() TO service_role, zequee_app, zequee_worker;
GRANT EXECUTE ON FUNCTION commerce.check_rate_limit(TEXT, INT, INT) TO service_role, zequee_app, zequee_admin_auth, zequee_worker;
