-- =============================================================================
-- ZEQUEE — MIGRATION 012: PHISHING-RESISTANT ADMIN WEBAUTHN / FIDO2 (SEC-011)
-- Additive & Idempotent — preserves TOTP MFA & all prior migration history
-- =============================================================================

CREATE TABLE IF NOT EXISTS commerce.admin_webauthn_credential (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES commerce.admin_user(id) ON DELETE CASCADE,
    credential_id TEXT UNIQUE NOT NULL,
    public_key_spki_b64 TEXT NOT NULL,
    cose_alg INT NOT NULL CHECK (cose_alg IN (-7, -257)),
    sign_count BIGINT NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
    transports TEXT[] NOT NULL DEFAULT '{}',
    aaguid TEXT,
    label TEXT NOT NULL DEFAULT 'Hardware Security Key',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_admin_webauthn_cred_admin_active
    ON commerce.admin_webauthn_credential (admin_id, is_active);

CREATE TABLE IF NOT EXISTS commerce.admin_webauthn_challenge (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES commerce.admin_user(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL CHECK (purpose IN ('registration', 'authentication')),
    challenge TEXT NOT NULL,
    rp_id TEXT NOT NULL,
    expected_origin TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_webauthn_challenge_admin_purpose
    ON commerce.admin_webauthn_challenge (admin_id, purpose, expires_at DESC);

ALTER TABLE commerce.admin_webauthn_credential ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.admin_webauthn_credential FORCE ROW LEVEL SECURITY;
ALTER TABLE commerce.admin_webauthn_challenge ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.admin_webauthn_challenge FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE commerce.admin_webauthn_credential, commerce.admin_webauthn_challenge
    FROM PUBLIC, anon, authenticated, zequee_app, zequee_worker;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON TABLE commerce.admin_webauthn_credential, commerce.admin_webauthn_challenge
    TO zequee_admin_auth;

DROP POLICY IF EXISTS zequee_admin_auth_webauthn_cred ON commerce.admin_webauthn_credential;
CREATE POLICY zequee_admin_auth_webauthn_cred
    ON commerce.admin_webauthn_credential
    FOR ALL
    TO zequee_admin_auth
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS zequee_admin_auth_webauthn_challenge ON commerce.admin_webauthn_challenge;
CREATE POLICY zequee_admin_auth_webauthn_challenge
    ON commerce.admin_webauthn_challenge
    FOR ALL
    TO zequee_admin_auth
    USING (true)
    WITH CHECK (true);
