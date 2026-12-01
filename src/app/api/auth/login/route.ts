import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthCapacityError,
  hashPassword,
  needsPasswordRehash,
  verifyPassword,
} from "@/lib/auth/password";
import {
  attachSessionCookie,
  createCustomerSession,
  CUSTOMER_SESSION_COOKIE,
  GUEST_CART_COOKIE,
  hashToken,
  revokeCustomerSession,
} from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import {
  csrfForbiddenResponse,
  enforceRateLimit,
  rateLimitedResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

const loginSchema = z.object({
  email: z.string().email().max(100),
  password: z.string().min(1).max(128),
});

// Precomputed valid Argon2id dummy hash (m=19456,t=2,p=1) for constant-time resistance on unknown emails
const DUMMY_ARGON2ID_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const rl = await enforceRateLimit(req, "auth_login", 15, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
    }

    const normalizedEmail = parsed.data.email.toLowerCase().trim();
    const { password } = parsed.data;

    const custRes = await dbQuery<{
      id: string;
      email: string;
      password_hash: string;
      first_name: string;
      last_name: string;
      tier: string;
      is_verified: boolean;
      failed_login_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT id, email, password_hash, first_name, last_name, tier, is_verified,
              failed_login_attempts, locked_until
       FROM commerce.customer
       WHERE email = $1
       LIMIT 1;`,
      [normalizedEmail]
    );

    if (custRes.rows.length === 0) {
      // Constant-time mitigation against user enumeration timing side-channels
      await verifyPassword(password, DUMMY_ARGON2ID_HASH);
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const customerRow = custRes.rows[0];
    const isLocked =
      customerRow.locked_until !== null && new Date(customerRow.locked_until).getTime() > Date.now();

    const passwordValid = await verifyPassword(password, customerRow.password_hash);

    if (isLocked || !passwordValid) {
      await dbQuery(
        `UPDATE commerce.customer
         SET failed_login_attempts = failed_login_attempts + 1,
             locked_until = CASE
               WHEN failed_login_attempts + 1 >= 10 THEN NOW() + INTERVAL '15 minutes'
               ELSE locked_until
             END,
             updated_at = NOW()
         WHERE id = $1;`,
        [customerRow.id],
        { retryTransient: false }
      ).catch(() => {});

      await writeAuditLog({
        actorId: customerRow.id,
        actorRole: "customer",
        action: isLocked ? "LOGIN_LOCKED_ATTEMPT" : "LOGIN_FAILED",
        resourceType: "customer",
        resourceId: customerRow.id,
        req,
      }).catch(() => {});

      // Uniform generic error to prevent account enumeration
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    // Transparently upgrade legacy scrypt or weaker hashes to OWASP Argon2id on login
    const shouldRehash = needsPasswordRehash(customerRow.password_hash);
    const upgradedHash = shouldRehash ? await hashPassword(password) : null;

    // Session fixation protection: revoke any pre-existing session token presented by caller
    const priorToken = req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
    if (priorToken) {
      await revokeCustomerSession(priorToken).catch(() => {});
    }

    // Reset lockout counters, upgrade hash if needed, and merge any active guest cart into customer cart
    const guestCartCookie = req.cookies.get(GUEST_CART_COOKIE)?.value;
    await withTransaction(async (tx) => {
      await tx.query(
        `UPDATE commerce.customer
         SET failed_login_attempts = 0,
             locked_until = NULL,
             password_hash = COALESCE($2, password_hash),
             updated_at = NOW()
         WHERE id = $1;`,
        [customerRow.id, upgradedHash]
      );

      if (guestCartCookie) {
        const guestTokenHash = hashToken(guestCartCookie);
        const guestCart = await tx.query<{ id: string }>(
          `SELECT id FROM commerce.cart
           WHERE guest_token_hash = $1 AND status = 'active'
           LIMIT 1;`,
          [guestTokenHash]
        );
        if (guestCart.rows.length > 0) {
          const guestCartId = guestCart.rows[0].id;
          const existingCustCart = await tx.query<{ id: string }>(
            `SELECT id FROM commerce.cart
             WHERE customer_id = $1 AND status = 'active'
             LIMIT 1;`,
            [customerRow.id]
          );
          if (existingCustCart.rows.length === 0) {
            await tx.query(
              `UPDATE commerce.cart
               SET customer_id = $1, guest_token_hash = NULL, updated_at = NOW()
               WHERE id = $2;`,
              [customerRow.id, guestCartId]
            );
          } else if (existingCustCart.rows[0].id !== guestCartId) {
            const targetCartId = existingCustCart.rows[0].id;
            await tx.query(
              `INSERT INTO commerce.cart_item (cart_id, product_id, variant_id, quantity)
               SELECT $1, product_id, variant_id, quantity FROM commerce.cart_item WHERE cart_id = $2
               ON CONFLICT (cart_id, variant_id) DO UPDATE
               SET quantity = LEAST(20, commerce.cart_item.quantity + EXCLUDED.quantity),
                   updated_at = NOW();`,
              [targetCartId, guestCartId]
            );
            await tx.query(
              `UPDATE commerce.cart SET status = 'converted', updated_at = NOW() WHERE id = $1;`,
              [guestCartId]
            );
          }
        }
      }
    });

    const { rawToken } = await createCustomerSession(customerRow.id, req);

    await writeAuditLog({
      actorId: customerRow.id,
      actorRole: "customer",
      action: "LOGIN_SUCCESS",
      resourceType: "customer",
      resourceId: customerRow.id,
      req,
    }).catch(() => {});

    if (upgradedHash) {
      await writeAuditLog({
        actorId: customerRow.id,
        actorRole: "customer",
        action: "PASSWORD_REHASHED_ARGON2ID",
        resourceType: "customer",
        resourceId: customerRow.id,
        req,
      }).catch(() => {});
    }

    const response = NextResponse.json(
      {
        message: "Authentication successful",
        customer: {
          id: customerRow.id,
          email: customerRow.email,
          firstName: customerRow.first_name,
          lastName: customerRow.last_name,
          tier: customerRow.tier,
          isVerified: customerRow.is_verified,
        },
      },
      { status: 200 }
    );

    attachSessionCookie(response, rawToken, req);
    return response;
  } catch (err) {
    if (err instanceof AuthCapacityError) {
      return NextResponse.json(
        { error: err.message, code: "AUTH_CAPACITY_EXCEEDED" },
        { status: 503, headers: { "Retry-After": "2" } }
      );
    }
    console.error("[POST /api/auth/login] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 });
  }
}
