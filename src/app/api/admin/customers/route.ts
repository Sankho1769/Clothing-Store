import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { syncCustomerRevocationToRedis } from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const customerPatchSchema = z
  .object({
    customerId: z.string().min(1).max(64),
    isActive: z.boolean(),
    tier: z.string().trim().min(2).max(40).optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/customers",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_customers_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "customers:read");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "25") || 25));
    const offset = Math.max(0, Number(searchParams.get("offset") || "0") || 0);

    const res = await dbQuery<{
      id: string;
      email: string;
      first_name: string;
      last_name: string;
      tier: string;
      is_verified: boolean;
      is_active: boolean;
      deleted_at: string | null;
      created_at: string;
      order_count: string;
    }>(
      `SELECT c.id, c.email, c.first_name, c.last_name, c.tier, c.is_verified,
              COALESCE(c.is_active, TRUE) AS is_active, c.deleted_at, c.created_at,
              COUNT(o.id)::text AS order_count
       FROM commerce.customer c
       LEFT JOIN commerce."order" o ON o.customer_id = c.id
       GROUP BY c.id
       ORDER BY c.created_at DESC
       LIMIT $1 OFFSET $2;`,
      [limit, offset],
      { role: "admin" }
    );

    return NextResponse.json(
      {
        customers: res.rows.map((c) => ({
          id: c.id,
          email: c.email,
          firstName: c.first_name,
          lastName: c.last_name,
          tier: c.tier,
          isVerified: c.is_verified,
          isActive: c.is_active,
          deletedAt: c.deleted_at,
          createdAt: c.created_at,
          orderCount: Number(c.order_count),
        })),
        pagination: { limit, offset },
      },
      { status: 200 }
    );
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/customers",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_customers_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "customers:write");
    const body = await parseBoundedJsonBody(req, customerPatchSchema, { maxBytes: 4 * 1024 });

    const outcome = await withTransaction(
      async (tx) => {
        const existingRes = await tx.query<{ id: string; deleted_at: string | null }>(
          `SELECT id, deleted_at FROM commerce.customer WHERE id = $1 FOR UPDATE;`,
          [body.customerId]
        );
        if (existingRes.rows.length === 0) return null;
        if (existingRes.rows[0].deleted_at !== null) {
          throw new AppApiError(
            409,
            "ACCOUNT_DELETED",
            "Deleted accounts cannot be reactivated or modified"
          );
        }

        const res = await tx.query<{
          id: string;
          is_active: boolean;
          tier: string;
          session_epoch: number;
        }>(
          `UPDATE commerce.customer
           SET is_active = $2,
               tier = COALESCE($3, tier),
               session_epoch = CASE WHEN $2 = FALSE THEN COALESCE(session_epoch, 1) + 1 ELSE COALESCE(session_epoch, 1) END,
               updated_at = NOW()
           WHERE id = $1 AND deleted_at IS NULL
           RETURNING id, is_active, tier, COALESCE(session_epoch, 1) AS session_epoch;`,
          [body.customerId, body.isActive, body.tier ?? null]
        );
        if (res.rows.length === 0) return null;

        let revokedTokenHashes: string[] = [];
        if (!body.isActive) {
          const revRes = await tx.query<{ token_hash: string }>(
            `UPDATE commerce.customer_session
             SET revoked_at = NOW()
             WHERE customer_id = $1 AND revoked_at IS NULL
             RETURNING token_hash;`,
            [body.customerId]
          );
          revokedTokenHashes = revRes.rows.map((r) => r.token_hash);
        }
        return { row: res.rows[0], revokedTokenHashes };
      },
      { role: "admin" }
    );

    if (!outcome) {
      throw new AppApiError(404, "CUSTOMER_NOT_FOUND", "Customer not found");
    }

    if (!body.isActive) {
      await syncCustomerRevocationToRedis(
        outcome.row.id,
        Number(outcome.row.session_epoch),
        outcome.revokedTokenHashes
      );
    }

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: body.isActive ? "ADMIN_CUSTOMER_ACTIVATED" : "ADMIN_CUSTOMER_SUSPENDED",
      resourceType: "customer",
      resourceId: outcome.row.id,
      req,
    }).catch(() => {});

    return NextResponse.json(
      { customer: { id: outcome.row.id, is_active: outcome.row.is_active, tier: outcome.row.tier } },
      { status: 200 }
    );
  }
);
