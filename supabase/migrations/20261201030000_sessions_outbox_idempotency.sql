-- =============================================================================
-- ZEQUEE — FINAL ENTERPRISE HARDENING: SESSIONS, OUTBOX, IDEMPOTENCY & FTS
-- Migration: 20261201030000_sessions_outbox_idempotency.sql
-- =============================================================================

-- 1. ENHANCED SERVER-MANAGED SESSIONS (IDLE + ABSOLUTE EXPIRY, VERSIONING, AAL)
ALTER TABLE commerce.customer_session
    ADD COLUMN IF NOT EXISTS idle_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 minutes'),
    ADD COLUMN IF NOT EXISTS absolute_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS aal TEXT NOT NULL DEFAULT 'aal1' CHECK (aal IN ('aal1', 'aal2')),
    ADD COLUMN IF NOT EXISTS auth_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS device_label TEXT;

CREATE INDEX IF NOT EXISTS idx_session_active_expiry
    ON commerce.customer_session(customer_id, idle_expires_at, absolute_expires_at)
    WHERE revoked_at IS NULL;

-- Separate Administrative Sessions Table (Mandatory MFA AAL2 Tracking)
CREATE TABLE IF NOT EXISTS commerce.admin_session (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES commerce.admin_user(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    aal TEXT NOT NULL DEFAULT 'aal1' CHECK (aal IN ('aal1', 'aal2')),
    mfa_verified_at TIMESTAMPTZ,
    ip_hash TEXT,
    user_agent TEXT,
    idle_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes'),
    absolute_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '8 hours'),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_session_hash
    ON commerce.admin_session(token_hash)
    WHERE revoked_at IS NULL;

-- 2. ACTOR-SCOPED DURABLE IDEMPOTENCY RECORD
ALTER TABLE commerce.idempotency_record
    ADD COLUMN IF NOT EXISTS actor_id TEXT NOT NULL DEFAULT 'anonymous',
    ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT 'completed' CHECK (state IN ('processing', 'completed', 'failed'));

ALTER TABLE commerce.idempotency_record
    DROP CONSTRAINT IF EXISTS uq_idempotency_key_scope;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_idempotency_actor_key_scope'
    ) THEN
        ALTER TABLE commerce.idempotency_record
            ADD CONSTRAINT uq_idempotency_actor_key_scope UNIQUE (actor_id, idempotency_key, scope);
    END IF;
END $$;

-- 3. TRANSACTIONAL OUTBOX FOR RELIABLE ASYNC EVENTS
CREATE TABLE IF NOT EXISTS commerce.outbox_event (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'published', 'dead_letter')),
    attempts INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_until TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending
    ON commerce.outbox_event(next_attempt_at ASC)
    WHERE status IN ('pending', 'processing');

-- 4. CATALOGUE QUERY OPTIMIZATION INDEXES
CREATE INDEX IF NOT EXISTS idx_product_search_title_lower
    ON commerce.product(LOWER(title))
    WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_product_collection_active
    ON commerce.product(collection_id, sort_order)
    WHERE status = 'published';

-- 5. RLS & LEAST-PRIVILEGE GRANTS FOR NEW TABLES
ALTER TABLE commerce.admin_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.outbox_event ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS deny_all_admin_session ON commerce.admin_session;
CREATE POLICY deny_all_admin_session ON commerce.admin_session FOR ALL TO PUBLIC USING (false);

DROP POLICY IF EXISTS deny_all_outbox ON commerce.outbox_event;
CREATE POLICY deny_all_outbox ON commerce.outbox_event FOR ALL TO PUBLIC USING (false);

DROP POLICY IF EXISTS zequee_admin_auth_sessions ON commerce.admin_session;
CREATE POLICY zequee_admin_auth_sessions ON commerce.admin_session FOR ALL TO zequee_admin_auth USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS zequee_app_outbox_insert ON commerce.outbox_event;
CREATE POLICY zequee_app_outbox_insert ON commerce.outbox_event FOR INSERT TO zequee_app WITH CHECK (true);

DROP POLICY IF EXISTS zequee_worker_outbox_all ON commerce.outbox_event;
CREATE POLICY zequee_worker_outbox_all ON commerce.outbox_event FOR ALL TO zequee_worker USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON commerce.admin_session TO zequee_admin_auth;
GRANT INSERT ON commerce.outbox_event TO zequee_app;
GRANT SELECT, INSERT, UPDATE ON commerce.outbox_event TO zequee_worker;
