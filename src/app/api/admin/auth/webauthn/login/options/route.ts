import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import {
  resolveWebAuthnRpAndOrigin,
  toBase64Url,
  WEBAUTHN_CHALLENGE_TTL_MS,
} from "@/lib/auth/admin-webauthn";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/webauthn/login/options",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_login_opts", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal1" });
    const { rpId, expectedOrigin } = resolveWebAuthnRpAndOrigin(req);

    const adminState = await dbQuery<{ mfa_locked_until: string | null }>(
      `SELECT mfa_locked_until FROM commerce.admin_user WHERE id = $1 LIMIT 1;`,
      [admin.adminId],
      { role: "admin" }
    );
    const lockedUntil = adminState.rows[0]?.mfa_locked_until;
    if (lockedUntil && new Date(lockedUntil).getTime() > Date.now()) {
      throw new AppApiError(
        429,
        "MFA_LOCKED",
        "MFA temporarily locked due to repeated invalid attempts"
      );
    }

    const creds = await dbQuery<{ credential_id: string; transports: string[] }>(
      `SELECT credential_id, transports
       FROM commerce.admin_webauthn_credential
       WHERE admin_id = $1 AND is_active = TRUE;`,
      [admin.adminId],
      { role: "admin" }
    );

    if (creds.rows.length === 0) {
      throw new AppApiError(
        400,
        "WEBAUTHN_NOT_ENROLLED",
        "No WebAuthn security keys are registered for this administrator"
      );
    }

    const challenge = toBase64Url(crypto.randomBytes(32));
    const challengeId = `wchg_${crypto.randomBytes(12).toString("hex")}`;
    const expiresAt = new Date(Date.now() + WEBAUTHN_CHALLENGE_TTL_MS).toISOString();

    await dbQuery(
      `INSERT INTO commerce.admin_webauthn_challenge (
         id, admin_id, purpose, challenge, rp_id, expected_origin, expires_at
       ) VALUES ($1, $2, 'authentication', $3, $4, $5, $6);`,
      [challengeId, admin.adminId, challenge, rpId, expectedOrigin, expiresAt],
      { retryTransient: false, role: "admin" }
    );

    return NextResponse.json(
      {
        challengeId,
        publicKey: {
          challenge,
          rpId,
          timeout: 120000,
          userVerification: "required",
          allowCredentials: creds.rows.map((c) => ({
            type: "public-key",
            id: c.credential_id,
            transports: c.transports ?? [],
          })),
        },
      },
      { status: 200 }
    );
  }
);
