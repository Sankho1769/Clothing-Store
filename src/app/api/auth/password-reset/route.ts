import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthCapacityError, hashPassword } from "@/lib/auth/password";
import { generateOpaqueToken, hashToken } from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

const requestResetSchema = z.object({
  action: z.literal("request"),
  email: z.string().email().max(100),
});

const confirmResetSchema = z.object({
  action: z.literal("confirm"),
  token: z.string().min(16).max(200),
  newPassword: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[a-z]/, "Password must include at least one lowercase letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

const resetPayloadSchema = z.discriminatedUnion("action", [
  requestResetSchema,
  confirmResetSchema,
]);

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const rl = await enforceRateLimit(req, "auth_password_reset", 5, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const body = await req.json().catch(() => null);
    const parsed = resetPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    if (parsed.data.action === "request") {
      const normalizedEmail = parsed.data.email.toLowerCase().trim();
      const custRes = await dbQuery<{ id: string }>(
        `SELECT id FROM commerce.customer WHERE email = $1 LIMIT 1;`,
        [normalizedEmail]
      );

      if (custRes.rows.length > 0) {
        const customerId = custRes.rows[0].id;
        const rawToken = generateOpaqueToken("rst");
        const tokenHash = hashToken(rawToken);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

        await dbQuery(
          `INSERT INTO commerce.auth_token (customer_id, purpose, token_hash, expires_at)
           VALUES ($1, 'password_reset', $2, $3);`,
          [customerId, tokenHash, expiresAt],
          { retryTransient: false }
        );

        await writeAuditLog({
          actorId: customerId,
          actorRole: "customer",
          action: "PASSWORD_RESET_REQUESTED",
          resourceType: "customer",
          resourceId: customerId,
          req,
        }).catch(() => {});
      }

      // Uniform response regardless of whether email exists (prevents account enumeration)
      return NextResponse.json(
        {
          message:
            "If an account matches that email, password reset instructions have been queued.",
        },
        { status: 200 }
      );
    }

    const { token, newPassword } = parsed.data;
    const tokenHash = hashToken(token.trim());
    const newHash = await hashPassword(newPassword);

    const customerId = await withTransaction(async (tx) => {
      const tokenRes = await tx.query<{ id: string; customer_id: string }>(
        `SELECT id, customer_id
         FROM commerce.auth_token
         WHERE token_hash = $1
           AND purpose = 'password_reset'
           AND consumed_at IS NULL
           AND expires_at > NOW()
         FOR UPDATE;`,
        [tokenHash]
      );

      if (tokenRes.rows.length === 0) return null;

      const row = tokenRes.rows[0];
      await tx.query(`UPDATE commerce.auth_token SET consumed_at = NOW() WHERE id = $1;`, [
        row.id,
      ]);
      await tx.query(
        `UPDATE commerce.customer
         SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $2;`,
        [newHash, row.customer_id]
      );
      // Revoke all active sessions after password reset (OWASP ASVS V3.3)
      await tx.query(
        `UPDATE commerce.customer_session
         SET revoked_at = NOW()
         WHERE customer_id = $1 AND revoked_at IS NULL;`,
        [row.customer_id]
      );

      return row.customer_id;
    });

    if (!customerId) {
      return NextResponse.json(
        { error: "Password reset token is invalid or expired" },
        { status: 400 }
      );
    }

    await writeAuditLog({
      actorId: customerId,
      actorRole: "customer",
      action: "PASSWORD_RESET_COMPLETED",
      resourceType: "customer",
      resourceId: customerId,
      req,
    }).catch(() => {});

    return NextResponse.json({ message: "Password updated successfully" }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthCapacityError) {
      return NextResponse.json(
        { error: err.message, code: "AUTH_CAPACITY_EXCEEDED" },
        { status: 503, headers: { "Retry-After": "2" } }
      );
    }
    console.error("[POST /api/auth/password-reset] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Password reset service unavailable" }, { status: 503 });
  }
}
