import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  clearSessionCookie,
  resolveCustomerFromRequest,
  syncCustomerRevocationToRedis,
} from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const profileUpdateSchema = z
  .object({
    firstName: z.string().trim().min(1).max(50).optional(),
    lastName: z.string().trim().min(1).max(50).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    preferences: z
      .object({
        preferredRegion: z.enum(["US", "GB", "EU", "IN", "JP", "AE", "AU", "CA"]).optional(),
        marketingOptIn: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const addressSchema = z
  .object({
    label: z.string().trim().min(1).max(40).default("Primary"),
    firstName: z.string().trim().min(1).max(50),
    lastName: z.string().trim().min(1).max(50),
    line1: z.string().trim().min(3).max(160),
    city: z.string().trim().min(1).max(80),
    postalCode: z.string().trim().min(2).max(20),
    countryCode: z.string().trim().min(2).max(2).toUpperCase(),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/account",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "account_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const [ordersRes, addressesRes] = await Promise.all([
        dbQuery<{
          id: string;
          status: string;
          total_usd_cents: number;
          currency: string;
          created_at: string;
          is_demo_order: boolean;
        }>(
          `SELECT id, status, total_usd_cents, currency, created_at, is_demo_order
           FROM commerce."order"
           WHERE customer_id = $1
           ORDER BY created_at DESC
           LIMIT 50;`,
          [customer.id]
        ),
        dbQuery<{
          id: string;
          label: string;
          first_name: string;
          last_name: string;
          line1: string;
          city: string;
          postal_code: string;
          country_code: string;
          phone: string | null;
          is_default: boolean;
        }>(
          `SELECT id, label, first_name, last_name, line1, city, postal_code, country_code, phone, is_default
           FROM commerce.customer_address
           WHERE customer_id = $1
           ORDER BY is_default DESC, created_at DESC;`,
          [customer.id]
        ),
      ]);

      return NextResponse.json(
        {
          customer,
          orders: ordersRes.rows.map((o) => ({
            id: o.id,
            status: o.status,
            totalUsdCents: o.total_usd_cents,
            currency: o.currency,
            createdAt: o.created_at,
            isDemoOrder: o.is_demo_order,
          })),
          addresses: addressesRes.rows.map((a) => ({
            id: a.id,
            label: a.label,
            firstName: a.first_name,
            lastName: a.last_name,
            line1: a.line1,
            city: a.city,
            postalCode: a.postal_code,
            countryCode: a.country_code,
            phone: a.phone,
            isDefault: a.is_default,
          })),
        },
        { status: 200 }
      );
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/account",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "account_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true });
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const d = await parseBoundedJsonBody(req, addressSchema, { maxBytes: 16 * 1024 });
      const inserted = await dbQuery<{ id: string }>(
        `INSERT INTO commerce.customer_address (
           customer_id, label, first_name, last_name, line1, city, postal_code, country_code, phone
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id;`,
        [
          customer.id,
          d.label,
          d.firstName,
          d.lastName,
          d.line1,
          d.city,
          d.postalCode,
          d.countryCode,
          d.phone ?? null,
        ],
        { retryTransient: false }
      );

      return NextResponse.json(
        { message: "Address saved", addressId: inserted.rows[0].id },
        { status: 201 }
      );
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/account",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "account_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const body = await parseBoundedJsonBody(req, profileUpdateSchema, { maxBytes: 8 * 1024 });
    const updated = await dbQuery<{
      id: string;
      first_name: string;
      last_name: string;
      phone: string | null;
      preferences: Record<string, unknown>;
    }>(
      `UPDATE commerce.customer
       SET first_name = COALESCE($2, first_name),
           last_name = COALESCE($3, last_name),
           phone = CASE WHEN $4::boolean THEN $5 ELSE phone END,
           preferences = COALESCE(preferences, '{}'::jsonb) || COALESCE($6::jsonb, '{}'::jsonb),
           updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id, first_name, last_name, phone, preferences;`,
      [
        customer.id,
        body.firstName ?? null,
        body.lastName ?? null,
        body.phone !== undefined,
        body.phone ?? null,
        body.preferences ? JSON.stringify(body.preferences) : null,
      ],
      { retryTransient: false }
    );

    if (updated.rows.length === 0) {
      throw new AppApiError(404, "CUSTOMER_NOT_FOUND", "Customer account unavailable");
    }

    await writeAuditLog({
      actorId: customer.id,
      actorRole: "customer",
      action: "CUSTOMER_PROFILE_UPDATED",
      resourceType: "customer",
      resourceId: customer.id,
      req,
    }).catch(() => {});

    return NextResponse.json(
      {
        message: "Profile updated",
        profile: {
          firstName: updated.rows[0].first_name,
          lastName: updated.rows[0].last_name,
          phone: updated.rows[0].phone,
          preferences: updated.rows[0].preferences,
        },
      },
      { status: 200 }
    );
  }
);

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/account",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "account_delete", maxPerWindow: 3, windowSeconds: 3600 },
  },
  async (req: NextRequest) => {
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const anonymizedEmail = `deleted+${customer.id}@anonymized.zequee.invalid`;
    const deletionRevocation = await withTransaction(async (tx) => {
      const epochRes = await tx.query<{ session_epoch: number }>(
        `UPDATE commerce.customer
         SET email = $2,
             first_name = 'Deleted',
             last_name = 'Client',
             phone = NULL,
             preferences = '{}'::jsonb,
             is_active = FALSE,
             deleted_at = NOW(),
             session_epoch = COALESCE(session_epoch, 1) + 1,
             updated_at = NOW()
         WHERE id = $1
         RETURNING COALESCE(session_epoch, 2) AS session_epoch;`,
        [customer.id, anonymizedEmail]
      );
      await tx.query(`DELETE FROM commerce.customer_address WHERE customer_id = $1;`, [customer.id]);
      await tx.query(`DELETE FROM commerce.wishlist WHERE customer_id = $1;`, [customer.id]);
      await tx.query(
        `UPDATE commerce.auth_token SET consumed_at = NOW()
         WHERE customer_id = $1 AND consumed_at IS NULL;`,
        [customer.id]
      );
      const revRes = await tx.query<{ token_hash: string }>(
        `UPDATE commerce.customer_session
         SET revoked_at = NOW()
         WHERE customer_id = $1 AND revoked_at IS NULL
         RETURNING token_hash;`,
        [customer.id]
      );
      return {
        newEpoch: Number(epochRes.rows[0]?.session_epoch ?? 2),
        revokedTokenHashes: revRes.rows.map((r) => r.token_hash),
      };
    });

    await syncCustomerRevocationToRedis(
      customer.id,
      deletionRevocation.newEpoch,
      deletionRevocation.revokedTokenHashes
    );

    await writeAuditLog({
      actorId: customer.id,
      actorRole: "customer",
      action: "CUSTOMER_ACCOUNT_DELETED",
      resourceType: "customer",
      resourceId: customer.id,
      req,
    }).catch(() => {});

    const res = NextResponse.json({ message: "Account deleted and sessions revoked" }, { status: 200 });
    clearSessionCookie(res, req);
    return res;
  }
);
