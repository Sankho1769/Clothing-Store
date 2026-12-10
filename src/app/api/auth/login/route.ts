import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  hashPassword,
  needsPasswordRehash,
  verifyPassword,
} from "@/lib/auth/password";
import {
  attachSessionCookie,
  createCustomerSession,
  extractRawSessionToken,
  GUEST_CART_COOKIE,
  hashToken,
  revokeCustomerSession,
} from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { writeAuditLog } from "@/lib/security/http";

const loginSchema = z
  .object({
    email: z.string().email().max(100),
    password: z.string().min(1).max(128),
    rememberMe: z.boolean().optional(),
  })
  .strict();

const DUMMY_ARGON2ID_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/login",
    lane: "auth",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_login", maxPerWindow: 15, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const { email, password, rememberMe } = await parseBoundedJsonBody(req, loginSchema);
    const normalizedEmail = email.toLowerCase().trim();

    const custRes = await dbQuery<{
      id: string;
      email: string;
      password_hash: string;
      first_name: string;
      last_name: string;
      tier: string;
      is_verified: boolean;
      is_active: boolean;
      deleted_at: string | null;
      failed_login_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT id, email, password_hash, first_name, last_name, tier, is_verified,
              COALESCE(is_active, TRUE) AS is_active, deleted_at,
              failed_login_attempts, locked_until
       FROM commerce.customer
       WHERE email = $1
       LIMIT 1;`,
      [normalizedEmail]
    );

    if (custRes.rows.length === 0) {
      await verifyPassword(password, DUMMY_ARGON2ID_HASH);
      throw new AppApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const customerRow = custRes.rows[0];
    const isLocked =
      customerRow.locked_until !== null && new Date(customerRow.locked_until).getTime() > Date.now();
    const isDisabledOrDeleted = !customerRow.is_active || customerRow.deleted_at !== null;

    const passwordValid = await verifyPassword(password, customerRow.password_hash);

    if (isLocked || isDisabledOrDeleted || !passwordValid) {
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
        action: isDisabledOrDeleted
          ? "LOGIN_DISABLED_OR_DELETED_BLOCKED"
          : isLocked
          ? "LOGIN_LOCKED_ATTEMPT"
          : "LOGIN_FAILED",
        resourceType: "customer",
        resourceId: customerRow.id,
        req,
      }).catch(() => {});

      throw new AppApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const shouldRehash = needsPasswordRehash(customerRow.password_hash);
    const upgradedHash = shouldRehash ? await hashPassword(password) : null;

    // Session fixation protection: revoke any pre-existing session token presented by caller
    const priorToken = extractRawSessionToken(req);
    if (priorToken) {
      await revokeCustomerSession(priorToken).catch(() => {});
    }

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

    const { rawToken } = await createCustomerSession(customerRow.id, req, { rememberMe });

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

    attachSessionCookie(response, rawToken, req, { rememberMe });
    return response;
  }
);
