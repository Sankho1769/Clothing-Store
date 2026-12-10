import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";
import { generateOpaqueToken, hashToken } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const registerSchema = z
  .object({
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
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/register",
    lane: "auth",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_register", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const body = await parseBoundedJsonBody(req, registerSchema, { maxBytes: 8 * 1024 });
      const normalizedEmail = body.email.toLowerCase().trim();
      const { password, firstName, lastName } = body;

      // Always compute password hash first for consistent CPU timing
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
        await writeAuditLog({
          actorId: normalizedEmail,
          actorRole: "customer",
          action: "CUSTOMER_REGISTRATION_DUPLICATE_SUPPRESSED",
          resourceType: "customer",
          resourceId: customerId,
          req,
        }).catch(() => {});

        // Anti-enumeration: identical status & response shape without leaking existing account state
        return NextResponse.json(
          {
            message: "Registration request accepted. Verification instructions have been queued if eligible.",
            customer: {
              email: normalizedEmail,
              firstName,
              lastName,
              isVerified: false,
            },
          },
          { status: 201 }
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

      return NextResponse.json(
        {
          message: "Registration request accepted. Verification instructions have been queued if eligible.",
          customer: {
            email: outcome.row.email,
            firstName: outcome.row.first_name,
            lastName: outcome.row.last_name,
            isVerified: outcome.row.is_verified,
          },
        },
        { status: 201 }
      );
  }
);
