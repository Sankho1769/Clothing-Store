-- =============================================================================
-- ZEQUEE MIGRATION 005: MFA REPLAY GUARD, RECOVERY CODES & SESSION EPOCHS
-- Target Engine: PostgreSQL 16 (Supabase & PGlite compatible)
-- =============================================================================

-- 1. Monotonic customer session_epoch prevents race-condition session resurrection
ALTER TABLE commerce.customer
  ADD COLUMN IF NOT EXISTS session_epoch BIGINT NOT NULL DEFAULT 1;

ALTER TABLE commerce.customer_session
  ADD COLUMN IF NOT EXISTS session_epoch BIGINT NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_customer_session_epoch
  ON commerce.customer_session (customer_id, session_epoch)
  WHERE revoked_at IS NULL;

-- 2. Administrative MFA anti-replay step & lockout tracking
ALTER TABLE commerce.admin_user
  ADD COLUMN IF NOT EXISTS last_used_totp_step BIGINT,
  ADD COLUMN IF NOT EXISTS mfa_failed_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mfa_locked_until TIMESTAMPTZ;

-- 3. Single-use encrypted/hashed administrative MFA recovery codes
CREATE TABLE IF NOT EXISTS commerce.admin_recovery_code (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id TEXT NOT NULL REFERENCES commerce.admin_user(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_admin_recovery_hash UNIQUE (admin_id, code_hash)
);

CREATE INDEX IF NOT EXISTS idx_admin_recovery_unused
  ON commerce.admin_recovery_code (admin_id)
  WHERE used_at IS NULL;

ALTER TABLE commerce.admin_recovery_code ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'zequee_admin_auth') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON commerce.admin_recovery_code TO zequee_admin_auth;
  END IF;
END $$;

-- 4. Durable Outbox lease fencing tokens & worker ownership
ALTER TABLE commerce.outbox_event
  ADD COLUMN IF NOT EXISTS lease_token TEXT,
  ADD COLUMN IF NOT EXISTS locked_by TEXT;

