-- =============================================================================
-- ZEQUEE — MIGRATION 008: SIZE CHARTS, CUSTOMER SUSPENSION & ADMIN PERMISSIONS
-- Additive & Idempotent — preserves all prior migration history & checksums
-- =============================================================================

-- 1. ADD STRUCTURED SIZE CHART METADATA ON PRODUCTS
ALTER TABLE commerce.product
    ADD COLUMN IF NOT EXISTS size_chart JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. EXPAND GRANULAR ADMIN GRANTS FOR COMPLETED ADMIN WORKBENCH
-- (Note: zequee_app remains strictly customer-scoped and read-only on catalogue/inventory)
GRANT SELECT, INSERT, UPDATE, DELETE ON
    commerce.category,
    commerce.collection,
    commerce.product_color,
    commerce.product_image
TO zequee_admin_auth;

GRANT SELECT, INSERT, UPDATE ON
    commerce.inventory_level,
    commerce.inventory_reservation,
    commerce.product_variant
TO zequee_admin_auth;

GRANT SELECT, UPDATE ON
    commerce.customer,
    commerce.customer_session
TO zequee_admin_auth;

-- RLS policies matching administrative permissions cleanly
DROP POLICY IF EXISTS zequee_admin_cat_col_rw ON commerce.category;
CREATE POLICY zequee_admin_cat_col_rw ON commerce.category FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_collection_rw ON commerce.collection;
CREATE POLICY zequee_admin_collection_rw ON commerce.collection FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_color_rw ON commerce.product_color;
CREATE POLICY zequee_admin_color_rw ON commerce.product_color FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_image_rw ON commerce.product_image;
CREATE POLICY zequee_admin_image_rw ON commerce.product_image FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_customer_rw ON commerce.customer;
CREATE POLICY zequee_admin_customer_rw ON commerce.customer FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_customer_session_rw ON commerce.customer_session;
CREATE POLICY zequee_admin_customer_session_rw ON commerce.customer_session FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);
