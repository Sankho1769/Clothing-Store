import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { verifyTotpCode } from "@/lib/auth/admin-mfa";
import {
  generateOpaqueToken,
  hashToken,
  isSecureTransport,
} from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

const mfaVerifySchema = z
  .object({
    code: z.string().regex(/^\d{6}$/, "6-digit TOTP code required"),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/mfa",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_mfa_verify", maxPerWindow: 5, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const rawToken =
      req.cookies.get("__Host-zequee_admin_session")?.value ||
      req.cookies.get("zequee_admin_session")?.value;
    if (!rawToken || !rawToken.startsWith("adms_")) {
      throw new AppApiError(401, "UNAUTHORIZED", "Admin primary authentication required");
    }

    const { code } = await parseBoundedJsonBody(req, mfaVerifySchema);
    const tokenHash = hashToken(rawToken);

    const sessionRes = await dbQuery<{
      session_id: string;
      admin_id: string;
      role: string;
      totp_secret_encrypted: string | null;
    }>(
      `SELECT s.id AS session_id, a.id AS admin_id, a.role, a.totp_secret_encrypted
       FROM commerce.admin_session s
       JOIN commerce.admin_user a ON a.id = s.admin_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.idle_expires_at > NOW()
         AND s.absolute_expires_at > NOW()
         AND a.is_active = TRUE
       LIMIT 1;`,
      [tokenHash]
    );

    if (sessionRes.rows.length === 0) {
      throw new AppApiError(401, "SESSION_EXPIRED", "Admin session invalid or expired");
    }

    const row = sessionRes.rows[0];
    if (!row.totp_secret_encrypted || !verifyTotpCode(row.totp_secret_encrypted, code)) {
      await writeAuditLog({
        actorId: row.admin_id,
        actorRole: "admin",
        action: "ADMIN_MFA_FAILED",
        resourceType: "admin_session",
        resourceId: row.session_id,
        req,
      }).catch(() => {});
      throw new AppApiError(401, "INVALID_MFA_CODE", "Invalid authenticator code");
    }

    // Rotate admin session identifier upon privilege elevation (AAL1 -> AAL2)
    const rotatedToken = generateOpaqueToken("adms");
    const rotatedHash = hashToken(rotatedToken);
    const idleExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await withTransaction(async (tx) => {
      await tx.query(
        `UPDATE commerce.admin_session
         SET token_hash = $1,
             aal = 'aal2',
             mfa_verified_at = NOW(),
             last_active_at = NOW(),
             idle_expires_at = $2
         WHERE id = $3;`,
        [rotatedHash, idleExpires, row.session_id]
      );
    });

    await writeAuditLog({
      actorId: row.admin_id,
      actorRole: "admin",
      action: "ADMIN_MFA_VERIFIED_AAL2",
      resourceType: "admin_session",
      resourceId: row.session_id,
      req,
    }).catch(() => {});

    const cookieName = isSecureTransport(req) ? "__Host-zequee_admin_session" : "zequee_admin_session";
    const res = NextResponse.json(
      { authenticated: true, aal: "aal2", role: row.role },
      { status: 200 }
    );
    res.cookies.set({
      name: cookieName,
      value: rotatedToken,
      httpOnly: true,
      secure: isSecureTransport(req),
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });
    return res;
  }
);
