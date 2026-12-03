import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const updateProductSchema = z
  .object({
    productId: z.string().min(1).max(64),
    status: z.enum(["draft", "published", "archived"]).optional(),
    basePriceUsd: z.number().int().min(1).max(50000).optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/products",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_products_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "catalog:read");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "25") || 25));
    const offset = Math.max(0, Number(searchParams.get("offset") || "0") || 0);

    const res = await dbQuery<{
      id: string;
      slug: string;
      title: string;
      department_id: string;
      category_id: string;
      base_price_usd: number;
      status: string;
      is_featured: boolean;
      variant_count: string;
    }>(
      `SELECT p.id, p.slug, p.title, p.department_id, p.category_id,
              p.base_price_usd, p.status, p.is_featured,
              COUNT(pv.id)::text AS variant_count
       FROM commerce.product p
       LEFT JOIN commerce.product_variant pv ON pv.product_id = p.id
       GROUP BY p.id
       ORDER BY p.sort_order ASC, p.created_at DESC
       LIMIT $1 OFFSET $2;`,
      [limit, offset],
      { role: "admin" }
    );

    return NextResponse.json(
      {
        products: res.rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          department: r.department_id,
          category: r.category_id,
          basePriceUsd: Number(r.base_price_usd),
          status: r.status,
          isFeatured: r.is_featured,
          variantCount: Number(r.variant_count),
        })),
        pagination: { limit, offset },
      },
      { status: 200 }
    );
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/products",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_products_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "catalog:write");
    const body = await parseBoundedJsonBody(req, updateProductSchema, { maxBytes: 8 * 1024 });

    const updated = await withTransaction(
      async (tx) => {
        const res = await tx.query<{ id: string; status: string; base_price_usd: number }>(
          `UPDATE commerce.product
           SET status = COALESCE($2, status),
               base_price_usd = COALESCE($3, base_price_usd),
               is_featured = COALESCE($4, is_featured),
               updated_at = NOW()
           WHERE id = $1
           RETURNING id, status, base_price_usd;`,
          [body.productId, body.status ?? null, body.basePriceUsd ?? null, body.isFeatured ?? null]
        );
        if (res.rows.length === 0) return null;

        await tx.query(
          `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
           VALUES ('product', $1, 'CATALOGUE_UPDATED', $2::jsonb);`,
          [body.productId, JSON.stringify({ productId: body.productId, updatedBy: admin.adminId })]
        );
        return res.rows[0];
      },
      { role: "admin" }
    );

    if (!updated) {
      throw new AppApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
    }

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_PRODUCT_UPDATED",
      resourceType: "product",
      resourceId: updated.id,
      req,
    }).catch(() => {});

    return NextResponse.json({ product: updated }, { status: 200 });
  }
);
