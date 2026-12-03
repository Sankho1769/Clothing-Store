import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import {
  decryptTotpSecret,
  hashRecoveryCode,
  verifyTotpStep,
} from "@/lib/auth/admin-mfa";
import {
  generateOpaqueToken,
  hashToken,
  isSecureTransport,
} from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { getClientIp, hashIdentifier, writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const mfaVerifySchema = z.union([
  z
    .object({
      code: z.string().regex(/^\d{6}$/, "6-digit TOTP code required"),
    })
    .strict(),
  z
    .object({
      recoveryCode: z.string().min(8).max(40),
    })
    .strict(),
]);

const MAX_MFA_ATTEMPTS = 5;

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/mfa",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_mfa_verify", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const rawToken =
      req.cookies.get("__Host-zequee_admin_session")?.value ||
      req.cookies.get("zequee_admin_session")?.value;
    if (!rawToken || !rawToken.startsWith("adms_")) {
      throw new AppApiError(401, "UNAUTHORIZED", "Admin primary authentication required");
    }

    const body = await parseBoundedJsonBody(req, mfaVerifySchema, { maxBytes: 4 * 1024 });
    const tokenHash = hashToken(rawToken);

    const sessionRes = await dbQuery<{
      session_id: string;
      admin_id: string;
      role: string;
      totp_secret_encrypted: string | null;
      mfa_failed_attempts: number;
      mfa_locked_until: string | null;
    }>(
      `SELECT s.id AS session_id, a.id AS admin_id, a.role,
              a.totp_secret_encrypted,
              COALESCE(a.mfa_failed_attempts, 0) AS mfa_failed_attempts,
              a.mfa_locked_until
       FROM commerce.admin_session s
       JOIN commerce.admin_user a ON a.id = s.admin_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.idle_expires_at > NOW()
         AND s.absolute_expires_at > NOW()
         AND a.is_active = TRUE
       LIMIT 1;`,
      [tokenHash],
      { role: "admin" }
    );

    if (sessionRes.rows.length === 0) {
      throw new AppApiError(401, "SESSION_EXPIRED", "Admin session invalid or expired");
    }

    const row = sessionRes.rows[0];
    if (row.mfa_locked_until && new Date(row.mfa_locked_until).getTime() > Date.now()) {
      throw new AppApiError(
        429,
        "MFA_LOCKED",
        "MFA temporarily locked due to repeated invalid attempts"
      );
    }

    const recordMfaFailure = async (action: string) => {
      const nextFails = Number(row.mfa_failed_attempts) + 1;
      const lockUntil =
        nextFails >= MAX_MFA_ATTEMPTS
          ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
          : null;
      await dbQuery(
        `UPDATE commerce.admin_user
         SET mfa_failed_attempts = $2,
             mfa_locked_until = COALESCE($3::timestamptz, mfa_locked_until)
         WHERE id = $1;`,
        [row.admin_id, nextFails, lockUntil],
        { retryTransient: false, role: "admin" }
      ).catch(() => {});
      await writeAuditLog({
        actorId: row.admin_id,
        actorRole: "admin",
        action,
        resourceType: "admin_session",
        resourceId: row.session_id,
        req,
      }).catch(() => {});
    };

    const rotatedToken = generateOpaqueToken("adms");
    const rotatedHash = hashToken(rotatedToken);
    const newSessionId = `asid_${crypto.randomBytes(12).toString("hex")}`;
    const idleExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const absExpires = new Date(Date.now() + 8 * 3600 * 1000).toISOString();

    if ("code" in body) {
      if (!row.totp_secret_encrypted) {
        throw new AppApiError(400, "MFA_NOT_ENROLLED", "TOTP MFA is not configured for this administrator");
      }

      let plainSecret: string;
      try {
        plainSecret = decryptTotpSecret(row.totp_secret_encrypted);
      } catch {
        throw new AppApiError(500, "MFA_CONFIG_ERROR", "Unable to decrypt authenticator secret");
      }

      const matchedStep = verifyTotpStep(plainSecret, body.code);
      if (matchedStep === null) {
        await recordMfaFailure("ADMIN_MFA_FAILED");
        throw new AppApiError(401, "INVALID_MFA_CODE", "Invalid authenticator code");
      }

      const replayOk = await withTransaction(async (tx) => {
        const stepUpdate = await tx.query<{ id: string }>(
          `UPDATE commerce.admin_user
           SET last_used_totp_step = $2,
               mfa_failed_attempts = 0,
               mfa_locked_until = NULL
           WHERE id = $1
             AND (last_used_totp_step IS NULL OR last_used_totp_step < $2)
           RETURNING id;`,
          [row.admin_id, matchedStep]
        );
        if (stepUpdate.rows.length === 0) {
          return false;
        }

        // Revoke pre-MFA session row and issue fresh AAL2 session row
        await tx.query(
          `UPDATE commerce.admin_session
           SET revoked_at = NOW()
           WHERE id = $1 AND revoked_at IS NULL;`,
          [row.session_id]
        );
        await tx.query(
          `INSERT INTO commerce.admin_session (
             id, admin_id, token_hash, aal, ip_hash, user_agent,
             idle_expires_at, absolute_expires_at, mfa_verified_at, last_active_at
           ) VALUES ($1, $2, $3, 'aal2', $4, $5, $6, $7, NOW(), NOW());`,
          [
            newSessionId,
            row.admin_id,
            rotatedHash,
            hashIdentifier(getClientIp(req)),
            req.headers.get("user-agent")?.slice(0, 255) ?? null,
            idleExpires,
            absExpires,
          ]
        );
        return true;
      }, { role: "admin" });

      if (!replayOk) {
        await recordMfaFailure("ADMIN_MFA_REPLAY_BLOCKED");
        throw new AppApiError(
          401,
          "TOTP_CODE_REPLAYED",
          "Authenticator code has already been used. Wait for the next 30-second window."
        );
      }
    } else {
      const codeHash = hashRecoveryCode(body.recoveryCode);
      const recoveryOk = await withTransaction(async (tx) => {
        const consumed = await tx.query<{ id: string }>(
          `UPDATE commerce.admin_recovery_code
           SET used_at = NOW()
           WHERE admin_id = $1 AND code_hash = $2 AND used_at IS NULL
           RETURNING id;`,
          [row.admin_id, codeHash]
        );
        if (consumed.rows.length === 0) return false;

        await tx.query(
          `UPDATE commerce.admin_user
           SET mfa_failed_attempts = 0, mfa_locked_until = NULL
           WHERE id = $1;`,
          [row.admin_id]
        );
        await tx.query(
          `UPDATE commerce.admin_session
           SET revoked_at = NOW()
           WHERE id = $1 AND revoked_at IS NULL;`,
          [row.session_id]
        );
        await tx.query(
          `INSERT INTO commerce.admin_session (
             id, admin_id, token_hash, aal, ip_hash, user_agent,
             idle_expires_at, absolute_expires_at, mfa_verified_at, last_active_at
           ) VALUES ($1, $2, $3, 'aal2', $4, $5, $6, $7, NOW(), NOW());`,
          [
            newSessionId,
            row.admin_id,
            rotatedHash,
            hashIdentifier(getClientIp(req)),
            req.headers.get("user-agent")?.slice(0, 255) ?? null,
            idleExpires,
            absExpires,
          ]
        );
        return true;
      }, { role: "admin" });

      if (!recoveryOk) {
        await recordMfaFailure("ADMIN_RECOVERY_CODE_FAILED");
        throw new AppApiError(401, "INVALID_RECOVERY_CODE", "Invalid or already consumed recovery code");
      }
    }

    await writeAuditLog({
      actorId: row.admin_id,
      actorRole: "admin",
      action: "ADMIN_MFA_VERIFIED_AAL2",
      resourceType: "admin_session",
      resourceId: newSessionId,
      req,
    }).catch(() => {});

    const secure = isSecureTransport(req);
    const cookieName = secure ? "__Host-zequee_admin_session" : "zequee_admin_session";
    const res = NextResponse.json(
      { authenticated: true, aal: "aal2", role: row.role },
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
