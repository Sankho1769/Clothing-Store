import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import {
  generateOpaqueToken,
  hashToken,
  revokeAllCustomerSessions,
} from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const requestResetSchema = z
  .object({
    action: z.literal("request"),
    email: z.string().email().max(100),
  })
  .strict();

const confirmResetSchema = z
  .object({
    action: z.literal("confirm"),
    token: z.string().min(16).max(200),
    newPassword: z
      .string()
      .min(10, "Password must be at least 10 characters")
      .max(128)
      .regex(/[A-Z]/, "Password must include at least one uppercase letter")
      .regex(/[a-z]/, "Password must include at least one lowercase letter")
      .regex(/[0-9]/, "Password must include at least one number"),
  })
  .strict();

const resetPayloadSchema = z.discriminatedUnion("action", [
  requestResetSchema,
  confirmResetSchema,
]);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/password-reset",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_password_reset", maxPerWindow: 5, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const body = await parseBoundedJsonBody(req, resetPayloadSchema, { maxBytes: 8 * 1024 });

      if (body.action === "request") {
        const normalizedEmail = body.email.toLowerCase().trim();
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

        return NextResponse.json(
          {
            message:
              "If an account matches that email, password reset instructions have been queued.",
          },
          { status: 200 }
        );
      }

      const tokenHash = hashToken(body.token.trim());
      const newHash = await hashPassword(body.newPassword);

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

        return row.customer_id;
      });

      if (!customerId) {
        throw new AppApiError(
          400,
          "INVALID_RESET_TOKEN",
          "Invalid reset token",
          "Password reset token is invalid or expired"
        );
      }

      // Revoke all DB sessions and write distributed Redis tombstones
      await revokeAllCustomerSessions(customerId);

      await writeAuditLog({
        actorId: customerId,
        actorRole: "customer",
        action: "PASSWORD_RESET_COMPLETED",
        resourceType: "customer",
        resourceId: customerId,
        req,
      }).catch(() => {});

      return NextResponse.json({ message: "Password updated successfully" }, { status: 200 });
  }
);
