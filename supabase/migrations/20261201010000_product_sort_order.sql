-- =============================================================================
-- ZEQUEE — ADD DETERMINISTIC CURATED SORT ORDER FOR CATALOGUE ITEMS
-- =============================================================================

ALTER TABLE commerce.product
    ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_product_sort_order ON commerce.product(sort_order ASC) WHERE status = 'published';
