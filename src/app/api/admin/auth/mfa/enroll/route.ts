import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readBoundedText, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpBase32Secret,
  hashRecoveryCode,
  requireAdminSession,
  verifyTotpStep,
} from "@/lib/auth/admin-mfa";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const confirmEnrollSchema = z
  .object({
    secret: z.string().min(16).max(64).optional(),
    code: z.string().regex(/^\d{6}$/, "6-digit TOTP code required"),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/mfa/enroll",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_mfa_enroll", maxPerWindow: 5, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal1" });
    const rawBody = await readBoundedText(req, 4 * 1024);
    const existing = await dbQuery<{
      mfa_enabled: boolean;
      totp_secret_encrypted: string | null;
    }>(
      `SELECT mfa_enabled, totp_secret_encrypted FROM commerce.admin_user WHERE id = $1 LIMIT 1;`,
      [admin.adminId],
      { role: "admin" }
    );
    if (existing.rows[0]?.mfa_enabled && admin.aal !== "aal2") {
      throw new AppApiError(
        403,
        "MFA_REQUIRED",
        "Modifying an active MFA configuration requires an AAL2 session"
      );
    }

    // Step 1: Begin enrollment by issuing encrypted candidate secret + otpauth URI
    if (!rawBody.trim()) {
      const plainSecret = generateTotpBase32Secret();
      const encrypted = encryptTotpSecret(plainSecret);
      await dbQuery(
        `UPDATE commerce.admin_user
         SET totp_secret_encrypted = $2
         WHERE id = $1;`,
        [admin.adminId, encrypted],
        { retryTransient: false, role: "admin" }
      );

      const otpauthUri = `otpauth://totp/Zequee:${encodeURIComponent(
        admin.email
      )}?secret=${plainSecret}&issuer=Zequee&algorithm=SHA1&digits=6&period=30`;

      return NextResponse.json(
        {
          enrolled: false,
          secret: plainSecret,
          otpauthUri,
        },
        { status: 200 }
      );
    }

    // Step 2: Confirm enrollment by validating a live 6-digit TOTP code & generating recovery codes
    const contentType = req.headers.get("content-type")?.toLowerCase() || "";
    if (contentType && !contentType.includes("application/json")) {
      throw new AppApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      throw new AppApiError(400, "INVALID_JSON", "Malformed JSON request payload");
    }
    const parsedEnroll = confirmEnrollSchema.safeParse(parsedJson);
    if (!parsedEnroll.success) {
      throw new AppApiError(
        400,
        "VALIDATION_ERROR",
        "Input validation failed",
        parsedEnroll.error.issues.map((i) => i.message).join("; ")
      );
    }
    const { code } = parsedEnroll.data;
    const enc = existing.rows[0]?.totp_secret_encrypted;
    if (!enc) {
      throw new AppApiError(400, "ENROLLMENT_NOT_STARTED", "Start MFA enrollment before confirming");
    }

    const plain = decryptTotpSecret(enc);
    const step = verifyTotpStep(plain, code);
    if (step === null) {
      throw new AppApiError(400, "INVALID_MFA_CODE", "Confirmation TOTP code is invalid");
    }

    const recoveryCodes = generateRecoveryCodes(8);

    await withTransaction(async (tx) => {
      await tx.query(
        `UPDATE commerce.admin_user
         SET mfa_enabled = TRUE, last_used_totp_step = $2
         WHERE id = $1;`,
        [admin.adminId, step]
      );
      await tx.query(`DELETE FROM commerce.admin_recovery_code WHERE admin_id = $1;`, [
        admin.adminId,
      ]);
      for (const rc of recoveryCodes) {
        await tx.query(
          `INSERT INTO commerce.admin_recovery_code (admin_id, code_hash)
           VALUES ($1, $2);`,
          [admin.adminId, hashRecoveryCode(rc)]
        );
      }
    }, { role: "admin" });

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_MFA_ENROLLED",
      resourceType: "admin_user",
      resourceId: admin.adminId,
      req,
    }).catch(() => {});

    return NextResponse.json(
      {
        enrolled: true,
        recoveryCodes,
      },
      { status: 200 }
    );
  }
);
