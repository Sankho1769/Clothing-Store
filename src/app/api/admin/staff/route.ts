import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const staffPatchSchema = z
  .object({
    adminId: z.string().min(1).max(64),
    role: z
      .enum([
        "super_admin",
        "merchandiser",
        "inventory_manager",
        "order_manager",
        "support_agent",
        "fulfillment_operator",
        "finance_operator",
        "read_only_auditor",
      ])
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/staff",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_staff_read", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "staff:read");
    const res = await dbQuery<{
      id: string;
      email: string;
      role: string;
      mfa_enabled: boolean;
      is_active: boolean;
      created_at: string;
    }>(
      `SELECT id, email, role, mfa_enabled, is_active, created_at
       FROM commerce.admin_user
       ORDER BY created_at DESC
       LIMIT 100;`,
      [],
      { role: "admin" }
    );
    return NextResponse.json({ staff: res.rows }, { status: 200 });
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/staff",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_staff_write", maxPerWindow: 15, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const caller = await requireAdminPermission(req, "staff:write");
    const body = await parseBoundedJsonBody(req, staffPatchSchema, { maxBytes: 4 * 1024 });

    if (body.role === undefined && body.isActive === undefined) {
      throw new AppApiError(
        400,
        "VALIDATION_ERROR",
        "At least one of role or isActive must be provided"
      );
    }

    if (body.adminId === caller.adminId && (body.isActive === false || body.role)) {
      throw new AppApiError(
        409,
        "SELF_MODIFICATION_BLOCKED",
        "Administrators cannot self-deactivate or modify their own RBAC role"
      );
    }

    const updated = await withTransaction(
      async (tx) => {
        const targetRes = await tx.query<{ id: string; role: string; is_active: boolean }>(
          `SELECT id, role, is_active FROM commerce.admin_user WHERE id = $1 FOR UPDATE;`,
          [body.adminId]
        );
        if (targetRes.rows.length === 0) return null;
        const target = targetRes.rows[0];

        const demotingOrDisablingSuperAdmin =
          target.role === "super_admin" &&
          target.is_active &&
          (body.isActive === false || (body.role !== undefined && body.role !== "super_admin"));

        if (demotingOrDisablingSuperAdmin) {
          // Lock all active super_admin rows in deterministic order to eliminate concurrent last-admin demotion race
          const lockedSuperAdmins = await tx.query<{ id: string }>(
            `SELECT id
             FROM commerce.admin_user
             WHERE role = 'super_admin' AND is_active = TRUE
             ORDER BY id ASC
             FOR UPDATE;`
          );
          const remainingSuperAdmins = lockedSuperAdmins.rows.filter((r) => r.id !== body.adminId);
          if (remainingSuperAdmins.length < 1) {
            throw new AppApiError(
              409,
              "LAST_SUPER_ADMIN_REQUIRED",
              "At least one active super_admin account must remain active"
            );
          }
        }

        const res = await tx.query<{ id: string; role: string; is_active: boolean }>(
          `UPDATE commerce.admin_user
           SET role = COALESCE($2, role),
               is_active = COALESCE($3, is_active)
           WHERE id = $1
           RETURNING id, role, is_active;`,
          [body.adminId, body.role ?? null, body.isActive ?? null]
        );
        if (res.rows.length === 0) return null;

        // Immediately revoke active admin sessions when role or active state changes
        await tx.query(
          `UPDATE commerce.admin_session
           SET revoked_at = NOW()
           WHERE admin_id = $1 AND revoked_at IS NULL;`,
          [body.adminId]
        );
        return res.rows[0];
      },
      { role: "admin" }
    );

    if (!updated) {
      throw new AppApiError(404, "ADMIN_NOT_FOUND", "Administrative user not found");
    }

    await writeAuditLog({
      actorId: caller.adminId,
      actorRole: "admin",
      action: "ADMIN_STAFF_PERMISSION_UPDATED",
      resourceType: "admin_user",
      resourceId: updated.id,
      req,
    }).catch(() => {});

    return NextResponse.json({ staffMember: updated }, { status: 200 });
  }
);
