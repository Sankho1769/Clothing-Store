import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const verifySchema = z
  .object({
    token: z.string().min(16).max(200),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/verify-email",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_verify_email", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const body = await parseBoundedJsonBody(req, verifySchema, { maxBytes: 4 * 1024 });
      const tokenHash = hashToken(body.token.trim());

      const customerId = await withTransaction(async (tx) => {
        const tokenRes = await tx.query<{ id: string; customer_id: string }>(
          `SELECT id, customer_id
           FROM commerce.auth_token
           WHERE token_hash = $1
             AND purpose = 'email_verification'
             AND consumed_at IS NULL
             AND expires_at > NOW()
           FOR UPDATE;`,
          [tokenHash]
        );

        if (tokenRes.rows.length === 0) return null;

        const row = tokenRes.rows[0];
        await tx.query(
          `UPDATE commerce.auth_token SET consumed_at = NOW() WHERE id = $1;`,
          [row.id]
        );
        await tx.query(
          `UPDATE commerce.customer
           SET is_verified = TRUE, verified_at = NOW(), updated_at = NOW()
           WHERE id = $1;`,
          [row.customer_id]
        );

        return row.customer_id;
      });

      if (!customerId) {
        throw new AppApiError(
          400,
          "INVALID_VERIFICATION_TOKEN",
          "Invalid verification token",
          "Verification token is invalid or expired"
        );
      }

      await writeAuditLog({
        actorId: customerId,
        actorRole: "customer",
        action: "EMAIL_VERIFIED",
        resourceType: "customer",
        resourceId: customerId,
        req,
      }).catch(() => {});

      return NextResponse.json({ message: "Email verified successfully" }, { status: 200 });
  }
);
