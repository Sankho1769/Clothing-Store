import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import {
  resolveWebAuthnRpAndOrigin,
  SUPPORTED_COSE_ALGS,
  toBase64Url,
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
    const { rpId, expectedOrigin } = resolveWebAuthnRpAndOrigin(req);

    const existingCreds = await dbQuery<{ credential_id: string; transports: string[] }>(
      `SELECT credential_id, transports
       FROM commerce.admin_webauthn_credential
       WHERE admin_id = $1 AND is_active = TRUE;`,
      [admin.adminId],
      { role: "admin" }
    );

    const challenge = toBase64Url(crypto.randomBytes(32));
    const challengeId = `wchg_${crypto.randomBytes(12).toString("hex")}`;
    const expiresAt = new Date(Date.now() + WEBAUTHN_CHALLENGE_TTL_MS).toISOString();

    await dbQuery(
      `INSERT INTO commerce.admin_webauthn_challenge (
         id, admin_id, purpose, challenge, rp_id, expected_origin, expires_at
       ) VALUES ($1, $2, 'registration', $3, $4, $5, $6);`,
      [challengeId, admin.adminId, challenge, rpId, expectedOrigin, expiresAt],
      { retryTransient: false, role: "admin" }
    );

    return NextResponse.json(
      {
        challengeId,
        publicKey: {
          challenge,
          rp: { name: "Zequee Maison Admin", id: rpId },
          user: {
            id: toBase64Url(Buffer.from(admin.adminId, "utf8")),
            name: admin.email,
            displayName: admin.email,
          },
          pubKeyCredParams: SUPPORTED_COSE_ALGS.map((alg) => ({ type: "public-key", alg })),
          timeout: 120000,
          attestation: "none",
          authenticatorSelection: {
            residentKey: "preferred",
            userVerification: "required",
          },
          excludeCredentials: existingCreds.rows.map((c) => ({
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
