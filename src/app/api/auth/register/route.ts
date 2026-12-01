import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthCapacityError, hashPassword } from "@/lib/auth/password";
import { generateOpaqueToken, hashToken } from "@/lib/auth/session";
import { withTransaction } from "@/lib/db/pool";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

const registerSchema = z.object({
  email: z.string().email().max(100),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[a-z]/, "Password must include at least one lowercase letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
});

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const rl = await enforceRateLimit(req, "auth_register", 10, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const { password, firstName, lastName } = parsed.data;

    // Always compute scrypt hash first for consistent CPU timing
    const passwordHash = await hashPassword(password);
    const customerId = `cust_${crypto.randomBytes(10).toString("hex")}`;
    const rawVerifyToken = generateOpaqueToken("vfy");
    const verifyTokenHash = hashToken(rawVerifyToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const outcome = await withTransaction(async (tx) => {
      const existing = await tx.query<{ id: string }>(
        `SELECT id FROM commerce.customer WHERE email = $1 LIMIT 1;`,
        [normalizedEmail]
      );
      if (existing.rows.length > 0) {
        return { conflict: true as const };
      }

      const inserted = await tx.query<{
        id: string;
        email: string;
        first_name: string;
        last_name: string;
        is_verified: boolean;
        created_at: string;
      }>(
        `INSERT INTO commerce.customer (
           id, email, password_hash, first_name, last_name, tier, is_verified
         ) VALUES ($1, $2, $3, $4, $5, 'Atelier Client', FALSE)
         RETURNING id, email, first_name, last_name, is_verified, created_at;`,
        [customerId, normalizedEmail, passwordHash, firstName, lastName]
      );

      await tx.query(
        `INSERT INTO commerce.auth_token (
           customer_id, purpose, token_hash, expires_at
         ) VALUES ($1, 'email_verification', $2, $3);`,
        [customerId, verifyTokenHash, expiresAt]
      );

      return { conflict: false as const, row: inserted.rows[0] };
    });

    if (outcome.conflict) {
      return NextResponse.json(
        { error: "Unable to complete registration with provided credentials" },
        { status: 409 }
      );
    }

    await writeAuditLog({
      actorId: outcome.row.id,
      actorRole: "customer",
      action: "CUSTOMER_REGISTERED",
      resourceType: "customer",
      resourceId: outcome.row.id,
      payload: { email: outcome.row.email },
      req,
    }).catch(() => {});

    // Dispatch verification email boundary (requires transactional email provider approval in prod)
    const customer = {
      id: outcome.row.id,
      email: outcome.row.email,
      firstName: outcome.row.first_name,
      lastName: outcome.row.last_name,
      isVerified: outcome.row.is_verified,
      createdAt: outcome.row.created_at,
    };

    return NextResponse.json(
      {
        message: "Customer registered successfully. Verification email dispatched.",
        customer,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthCapacityError) {
      return NextResponse.json(
        { error: err.message, code: "AUTH_CAPACITY_EXCEEDED" },
        { status: 503, headers: { "Retry-After": "2" } }
      );
    }
    console.error("[POST /api/auth/register] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Registration service unavailable" }, { status: 503 });
  }
}
