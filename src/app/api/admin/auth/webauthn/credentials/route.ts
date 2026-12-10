import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const deleteCredSchema = z
  .object({
    credentialId: z.string().min(4).max(128),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/auth/webauthn/credentials",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_list", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal2" });
    const res = await dbQuery<{
      id: string;
      credential_id: string;
      cose_alg: number;
      sign_count: string | number;
      label: string;
      transports: string[];
      is_active: boolean;
      created_at: string;
      last_used_at: string | null;
    }>(
      `SELECT id, credential_id, cose_alg, sign_count, label, transports,
              is_active, created_at, last_used_at
       FROM commerce.admin_webauthn_credential
       WHERE admin_id = $1
       ORDER BY created_at DESC;`,
      [admin.adminId],
      { role: "admin" }
    );

    return NextResponse.json({ credentials: res.rows }, { status: 200 });
  }
);

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/admin/auth/webauthn/credentials",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_webauthn_delete", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal2" });
    const body = await parseBoundedJsonBody(req, deleteCredSchema, { maxBytes: 4 * 1024 });

    await withTransaction(
      async (tx) => {
        const userRes = await tx.query<{ mfa_enabled: boolean; totp_secret_encrypted: string | null }>(
          `SELECT mfa_enabled, totp_secret_encrypted
           FROM commerce.admin_user WHERE id = $1 FOR UPDATE;`,
          [admin.adminId]
        );
        const user = userRes.rows[0];

        const activeCreds = await tx.query<{ id: string }>(
          `SELECT id
           FROM commerce.admin_webauthn_credential
           WHERE admin_id = $1 AND is_active = TRUE
           ORDER BY id ASC
           FOR UPDATE;`,
          [admin.adminId]
        );

        const targetExists = activeCreds.rows.some((c) => c.id === body.credentialId);
        if (!targetExists) {
          throw new AppApiError(404, "WEBAUTHN_CREDENTIAL_NOT_FOUND", "Active security key not found");
        }

        const remainingKeys = activeCreds.rows.filter((c) => c.id !== body.credentialId);
        const hasTotpFallback = Boolean(user?.mfa_enabled && user?.totp_secret_encrypted);

        // Preserve strong MFA invariant: never leave an admin without either TOTP or another active security key
        if (remainingKeys.length === 0 && !hasTotpFallback) {
          throw new AppApiError(
            409,
            "MFA_FACTOR_REQUIRED",
            "Cannot revoke your final security key while TOTP MFA is not configured"
          );
        }

        await tx.query(
          `UPDATE commerce.admin_webauthn_credential
           SET is_active = FALSE
           WHERE id = $1 AND admin_id = $2;`,
          [body.credentialId, admin.adminId]
        );
      },
      { role: "admin" }
    );

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_WEBAUTHN_REVOKED",
      resourceType: "admin_webauthn_credential",
      resourceId: body.credentialId,
      req,
    }).catch(() => {});

    return NextResponse.json({ revoked: true, credentialId: body.credentialId }, { status: 200 });
  }
);
