import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth/session";
import { withTransaction } from "@/lib/db/pool";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

const verifySchema = z.object({
  token: z.string().min(16).max(200),
});

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();
    const rl = await enforceRateLimit(req, "auth_verify_email", 10, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const body = await req.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verification token" }, { status: 400 });
    }

    const tokenHash = hashToken(parsed.data.token.trim());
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
      return NextResponse.json(
        { error: "Verification token is invalid or expired" },
        { status: 400 }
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
  } catch (err) {
    console.error("[POST /api/auth/verify-email] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Verification service unavailable" }, { status: 503 });
  }
}
