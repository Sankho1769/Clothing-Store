import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const createDiscountSchema = z
  .object({
    code: z.string().trim().min(3).max(32).regex(/^[A-Za-z0-9_-]+$/),
    description: z.string().trim().min(3).max(160),
    discountType: z.enum(["percentage", "fixed_usd_cents", "free_shipping"]),
    value: z.number().int().min(0).max(1000000),
    minOrderUsdCents: z.number().int().min(0).default(0),
    maxUses: z.number().int().min(1).nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();

const patchDiscountSchema = z
  .object({
    code: z.string().trim().min(3).max(32),
    isActive: z.boolean().optional(),
    maxUses: z.number().int().min(1).nullable().optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/discounts",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_discounts_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "discounts:read");
    const res = await dbQuery<{
      code: string;
      description: string;
      discount_type: string;
      value: number;
      min_order_usd_cents: number;
      max_uses: number | null;
      uses_count: number;
      is_active: boolean;
      expires_at: string | null;
      created_at: string;
    }>(
      `SELECT code, description, discount_type, value, min_order_usd_cents,
              max_uses, uses_count, is_active, expires_at, created_at
       FROM commerce.discount_code
       ORDER BY created_at DESC
       LIMIT 100;`,
      [],
      { role: "admin" }
    );
    return NextResponse.json({ discounts: res.rows }, { status: 200 });
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/discounts",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_discounts_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "discounts:write");
    const body = await parseBoundedJsonBody(req, createDiscountSchema, { maxBytes: 8 * 1024 });
    const normalized = body.code.toUpperCase();

    if (body.discountType === "percentage" && (body.value <= 0 || body.value > 90)) {
      throw new AppApiError(400, "INVALID_PERCENTAGE", "Percentage discount must be between 1 and 90");
    }

    await dbQuery(
      `INSERT INTO commerce.discount_code (
         code, description, discount_type, value, min_order_usd_cents, max_uses, expires_at, is_active
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, TRUE);`,
      [
        normalized,
        body.description,
        body.discountType,
        body.value,
        body.minOrderUsdCents,
        body.maxUses ?? null,
        body.expiresAt ?? null,
      ],
      { role: "admin", retryTransient: false }
    );

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_DISCOUNT_CREATED",
      resourceType: "discount_code",
      resourceId: normalized,
      req,
    }).catch(() => {});

    return NextResponse.json({ code: normalized }, { status: 201 });
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/discounts",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_discounts_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "discounts:write");
    const body = await parseBoundedJsonBody(req, patchDiscountSchema, { maxBytes: 4 * 1024 });
    const normalized = body.code.toUpperCase();

    const res = await dbQuery<{ code: string; is_active: boolean; max_uses: number | null }>(
      `UPDATE commerce.discount_code
       SET is_active = COALESCE($2, is_active),
           max_uses = CASE WHEN $3::boolean THEN $4 ELSE max_uses END
       WHERE code = $1
       RETURNING code, is_active, max_uses;`,
      [normalized, body.isActive ?? null, body.maxUses !== undefined, body.maxUses ?? null],
      { role: "admin", retryTransient: false }
    );
    if (res.rows.length === 0) {
      throw new AppApiError(404, "DISCOUNT_NOT_FOUND", "Discount code not found");
    }

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_DISCOUNT_UPDATED",
      resourceType: "discount_code",
      resourceId: normalized,
      req,
    }).catch(() => {});

    return NextResponse.json({ discount: res.rows[0] }, { status: 200 });
  }
);
