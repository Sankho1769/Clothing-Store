import crypto from "crypto";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import { verifyAdminWebAuthnRegistration } from "@/lib/auth/admin-webauthn";
import { withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const transportEnum = z.enum(["ble", "cable", "hybrid", "internal", "nfc", "smart-card", "usb"]);

const registerVerifySchema = z
  .object({
    challengeId: z.string().min(6).max(64),
    label: z.string().trim().min(1).max(64).optional(),
    credential: z
      .object({
        id: z.string().min(8).max(1024),
        rawId: z.string().min(8).max(1024),
        type: z.literal("public-key"),
        authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
        clientExtensionResults: z.record(z.string(), z.unknown()).default({}),
        response: z
          .object({
            clientDataJSON: z.string().min(20).max(4096),
            attestationObject: z.string().min(40).max(16384),
            transports: z.array(transportEnum).max(7).optional(),
            publicKeyAlgorithm: z.number().int().optional(),
            publicKey: z.string().optional(),
            authenticatorData: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/webauthn/register/verify",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_reg_verify", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal2" });
    const body = await parseBoundedJsonBody(req, registerVerifySchema, { maxBytes: 24 * 1024 });

    const created = await withTransaction(
      async (tx) => {
        const chgRes = await tx.query<{
          id: string;
          challenge: string;
          rp_id: string;
          expected_origin: string;
          expires_at: string;
          consumed_at: string | null;
        }>(
          `SELECT id, challenge, rp_id, expected_origin, expires_at, consumed_at
           FROM commerce.admin_webauthn_challenge
           WHERE id = $1
             AND admin_id = $2
             AND purpose = 'registration'
           FOR UPDATE;`,
          [body.challengeId, admin.adminId]
        );

        if (chgRes.rows.length === 0) {
          throw new AppApiError(400, "WEBAUTHN_CHALLENGE_INVALID", "WebAuthn registration challenge not found");
        }
        const chg = chgRes.rows[0];
        if (chg.consumed_at !== null || new Date(chg.expires_at).getTime() <= Date.now()) {
          throw new AppApiError(400, "WEBAUTHN_CHALLENGE_EXPIRED", "WebAuthn registration challenge expired or already consumed");
        }

        // Single-use challenge: consume atomically prior to verification to prevent concurrent replay
        await tx.query(
          `UPDATE commerce.admin_webauthn_challenge SET consumed_at = NOW() WHERE id = $1;`,
          [chg.id]
        );

        const verification = await verifyAdminWebAuthnRegistration({
          response: body.credential as unknown as RegistrationResponseJSON,
          expectedChallenge: chg.challenge,
          expectedOrigin: chg.expected_origin,
          expectedRpId: chg.rp_id,
        });

        if (!verification.ok) {
          throw new AppApiError(400, verification.code, verification.reason);
        }

        const dupCheck = await tx.query<{ id: string }>(
          `SELECT id FROM commerce.admin_webauthn_credential WHERE credential_id = $1 LIMIT 1;`,
          [verification.credentialIdB64Url]
        );
        if (dupCheck.rows.length > 0) {
          throw new AppApiError(409, "WEBAUTHN_CREDENTIAL_EXISTS", "This security key is already registered");
        }

        const credRowId = `wcred_${crypto.randomBytes(12).toString("hex")}`;
        await tx.query(
          `INSERT INTO commerce.admin_webauthn_credential (
             id, admin_id, credential_id, public_key_cose_b64, cose_alg,
             sign_count, transports, aaguid, device_type, backed_up, label
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);`,
          [
            credRowId,
            admin.adminId,
            verification.credentialIdB64Url,
            verification.publicKeyCoseB64,
            verification.coseAlg,
            verification.signCount,
            body.credential.response.transports ?? [],
            verification.aaguid,
            verification.deviceType,
            verification.backedUp,
            body.label ?? "Hardware Security Key",
          ]
        );

        return {
          id: credRowId,
          credentialId: verification.credentialIdB64Url,
          coseAlg: verification.coseAlg,
          deviceType: verification.deviceType,
          backedUp: verification.backedUp,
          label: body.label ?? "Hardware Security Key",
        };
      },
      { role: "admin" }
    );

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_WEBAUTHN_REGISTERED",
      resourceType: "admin_webauthn_credential",
      resourceId: created.id,
      payload: {
        coseAlg: created.coseAlg,
        deviceType: created.deviceType,
        backedUp: created.backedUp,
        label: created.label,
      },
      req,
    }).catch(() => {});

    return NextResponse.json({ registered: true, credential: created }, { status: 201 });
  }
);
