import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import {
  createAdminRegistrationOptions,
  resolveWebAuthnRpAndOrigin,
  WEBAUTHN_CHALLENGE_TTL_MS,
} from "@/lib/auth/admin-webauthn";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/webauthn/register/options",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_reg_opts", maxPerWindow: 15, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal2" });
    let rpId: string;
    let expectedOrigin: string;
    try {
      ({ rpId, expectedOrigin } = resolveWebAuthnRpAndOrigin(req));
    } catch {
      throw new AppApiError(400, "UNTRUSTED_WEBAUTHN_HOST", "Untrusted WebAuthn host header");
    }

    const existingCreds = await dbQuery<{ credential_id: string; transports: string[] }>(
      `SELECT credential_id, transports
       FROM commerce.admin_webauthn_credential
       WHERE admin_id = $1 AND is_active = TRUE;`,
      [admin.adminId],
      { role: "admin" }
    );

    const publicKey = await createAdminRegistrationOptions({
      adminId: admin.adminId,
      email: admin.email,
      rpId,
      excludeCredentials: existingCreds.rows.map((c) => ({
        id: c.credential_id,
        transports: c.transports ?? [],
      })),
    });

    const challengeId = `wchg_${crypto.randomBytes(12).toString("hex")}`;
    const expiresAt = new Date(Date.now() + WEBAUTHN_CHALLENGE_TTL_MS).toISOString();

    await dbQuery(
      `INSERT INTO commerce.admin_webauthn_challenge (
         id, admin_id, purpose, challenge, rp_id, expected_origin, expires_at
       ) VALUES ($1, $2, 'registration', $3, $4, $5, $6);`,
      [challengeId, admin.adminId, publicKey.challenge, rpId, expectedOrigin, expiresAt],
      { retryTransient: false, role: "admin" }
    );

    return NextResponse.json({ challengeId, publicKey }, { status: 200 });
  }
);
