import crypto from "crypto";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import { verifyAdminWebAuthnAssertion } from "@/lib/auth/admin-webauthn";
import {
  generateOpaqueToken,
  hashToken,
  isSecureTransport,
} from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { getClientIp, hashIdentifier, writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const MAX_MFA_ATTEMPTS = 5;

const loginVerifySchema = z
  .object({
    challengeId: z.string().min(6).max(64),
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
            authenticatorData: z.string().min(32).max(2048),
            signature: z.string().min(16).max(2048),
            userHandle: z.string().optional(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/webauthn/login/verify",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_login_verify", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal1" });
    const body = await parseBoundedJsonBody(req, loginVerifySchema, { maxBytes: 16 * 1024 });

    const rotatedToken = generateOpaqueToken("adms");
    const rotatedHash = hashToken(rotatedToken);
    const newSessionId = `asid_${crypto.randomBytes(12).toString("hex")}`;
    const idleExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const absExpires = new Date(Date.now() + 8 * 3600 * 1000).toISOString();

    const recordFailure = async (action: string) => {
      await dbQuery(
        `UPDATE commerce.admin_user
         SET mfa_failed_attempts = COALESCE(mfa_failed_attempts, 0) + 1,
             mfa_locked_until = CASE
               WHEN COALESCE(mfa_failed_attempts, 0) + 1 >= $2 THEN NOW() + INTERVAL '15 minutes'
               ELSE mfa_locked_until
             END
         WHERE id = $1;`,
        [admin.adminId, MAX_MFA_ATTEMPTS],
        { retryTransient: false, role: "admin" }
      ).catch(() => {});
      await writeAuditLog({
        actorId: admin.adminId,
        actorRole: "admin",
        action,
        resourceType: "admin_session",
        resourceId: admin.sessionId,
        req,
      }).catch(() => {});
    };

    const outcome = await withTransaction(
      async (tx) => {
        const userRes = await tx.query<{ mfa_locked_until: string | null }>(
          `SELECT mfa_locked_until FROM commerce.admin_user WHERE id = $1 FOR UPDATE;`,
          [admin.adminId]
        );
        const lockedUntil = userRes.rows[0]?.mfa_locked_until;
        if (lockedUntil && new Date(lockedUntil).getTime() > Date.now()) {
          return { ok: false as const, status: 429 as const, code: "MFA_LOCKED", message: "MFA temporarily locked" };
        }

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
           WHERE id = $1 AND admin_id = $2 AND purpose = 'authentication'
           FOR UPDATE;`,
          [body.challengeId, admin.adminId]
        );

        if (chgRes.rows.length === 0) {
          return { ok: false as const, status: 400 as const, code: "WEBAUTHN_CHALLENGE_INVALID", message: "Challenge not found" };
        }
        const chg = chgRes.rows[0];
        if (chg.consumed_at !== null || new Date(chg.expires_at).getTime() <= Date.now()) {
          return { ok: false as const, status: 400 as const, code: "WEBAUTHN_CHALLENGE_EXPIRED", message: "Challenge expired or already consumed" };
        }

        await tx.query(
          `UPDATE commerce.admin_webauthn_challenge SET consumed_at = NOW() WHERE id = $1;`,
          [chg.id]
        );

        const credRes = await tx.query<{
          id: string;
          public_key_cose_b64: string | null;
          sign_count: string | number;
          transports: string[];
        }>(
          `SELECT id, public_key_cose_b64, sign_count, transports
           FROM commerce.admin_webauthn_credential
           WHERE credential_id = $1 AND admin_id = $2 AND is_active = TRUE
           FOR UPDATE;`,
          [body.credential.id, admin.adminId]
        );

        const cred = credRes.rows[0];
        const coseKeyB64 = cred?.public_key_cose_b64;
        if (!cred || !coseKeyB64) {
          return { ok: false as const, status: 401 as const, code: "WEBAUTHN_CREDENTIAL_NOT_FOUND", message: "Security key not recognized for this administrator" };
        }

        const verification = await verifyAdminWebAuthnAssertion({
          response: body.credential as unknown as AuthenticationResponseJSON,
          expectedChallenge: chg.challenge,
          expectedOrigin: chg.expected_origin,
          expectedRpId: chg.rp_id,
          credentialIdB64Url: body.credential.id,
          storedPublicKeyCoseB64: coseKeyB64,
          storedSignCount: Number(cred.sign_count),
          transports: cred.transports ?? [],
        });

        if (!verification.ok) {
          return { ok: false as const, status: 401 as const, code: verification.code, message: verification.reason };
        }

        await tx.query(
          `UPDATE commerce.admin_webauthn_credential
           SET sign_count = $1, last_used_at = NOW()
           WHERE id = $2;`,
          [verification.nextSignCount, cred.id]
        );

        await tx.query(
          `UPDATE commerce.admin_user
           SET mfa_failed_attempts = 0, mfa_locked_until = NULL
           WHERE id = $1;`,
          [admin.adminId]
        );

        await tx.query(
          `UPDATE commerce.admin_session SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL;`,
          [admin.sessionId]
        );
        await tx.query(
          `INSERT INTO commerce.admin_session (
             id, admin_id, token_hash, aal, ip_hash, user_agent,
             idle_expires_at, absolute_expires_at, mfa_verified_at, last_active_at
           ) VALUES ($1, $2, $3, 'aal2', $4, $5, $6, $7, NOW(), NOW());`,
          [
            newSessionId,
            admin.adminId,
            rotatedHash,
            hashIdentifier(getClientIp(req)),
            req.headers.get("user-agent")?.slice(0, 255) ?? null,
            idleExpires,
            absExpires,
          ]
        );

        return { ok: true as const, credentialRowId: cred.id };
      },
      { role: "admin" }
    );

    if (!outcome.ok) {
      await recordFailure(outcome.code);
      throw new AppApiError(outcome.status, outcome.code, outcome.message);
    }

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_MFA_VERIFIED_WEBAUTHN_AAL2",
      resourceType: "admin_session",
      resourceId: newSessionId,
      payload: { credentialRowId: outcome.credentialRowId },
      req,
    }).catch(() => {});

    const secure = isSecureTransport(req);
    const cookieName = secure ? "__Host-zequee_admin_session" : "zequee_admin_session";
    const res = NextResponse.json(
      { authenticated: true, aal: "aal2", method: "webauthn", role: admin.role },
      { status: 200 }
    );
    res.cookies.set({
      name: cookieName,
      value: rotatedToken,
      httpOnly: true,
      secure,
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });
    return res;
  }
);
