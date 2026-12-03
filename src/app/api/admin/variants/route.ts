import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { invalidateCatalogCache } from "@/lib/cache/redis";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const createVariantSchema = z
  .object({
    productId: z.string().min(1).max(64),
    sku: z.string().trim().min(3).max(64),
    title: z.string().trim().min(2).max(160),
    size: z.string().trim().min(1).max(16),
    colorName: z.string().trim().min(1).max(40),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    priceOverrideUsd: z.number().int().min(1).max(50000).nullable().optional(),
    initialStock: z.number().int().min(0).max(10000).default(0),
  })
  .strict();

const patchVariantSchema = z
  .object({
    variantId: z.string().min(1).max(80),
    priceOverrideUsd: z.number().int().min(1).max(50000).nullable(),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/variants",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_variants_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "catalog:write");
    const body = await parseBoundedJsonBody(req, createVariantSchema, { maxBytes: 8 * 1024 });
    const variantId = `var-${crypto.randomBytes(6).toString("hex")}`;

    await withTransaction(
      async (tx) => {
        const prod = await tx.query<{ id: string }>(
          `SELECT id FROM commerce.product WHERE id = $1 LIMIT 1;`,
          [body.productId]
        );
        if (prod.rows.length === 0) {
          throw new AppApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
        }

        await tx.query(
          `INSERT INTO commerce.product_variant (
             id, product_id, sku, title, size, color_name, color_hex, price_override_usd, is_sample_inventory
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE);`,
          [
            variantId,
            body.productId,
            body.sku,
            body.title,
            body.size,
            body.colorName,
            body.colorHex,
            body.priceOverrideUsd ?? null,
          ]
        );

        await tx.query(
          `INSERT INTO commerce.inventory_level (variant_id, stocked_quantity, reserved_quantity, is_sample_inventory)
           VALUES ($1, $2, 0, FALSE);`,
          [variantId, body.initialStock]
        );
      },
      { role: "admin" }
    );

    await invalidateCatalogCache().catch(() => {});
    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_VARIANT_CREATED",
      resourceType: "product_variant",
      resourceId: variantId,
      req,
    }).catch(() => {});

    return NextResponse.json({ variantId, sku: body.sku }, { status: 201 });
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/admin/variants",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_variants_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "catalog:write");
    const body = await parseBoundedJsonBody(req, patchVariantSchema, { maxBytes: 4 * 1024 });

    const res = await dbQuery<{ id: string; price_override_usd: number | null }>(
      `UPDATE commerce.product_variant
       SET price_override_usd = $2
       WHERE id = $1
       RETURNING id, price_override_usd;`,
      [body.variantId, body.priceOverrideUsd],
      { role: "admin", retryTransient: false }
    );
    if (res.rows.length === 0) {
      throw new AppApiError(404, "VARIANT_NOT_FOUND", "Variant not found");
    }

    await invalidateCatalogCache().catch(() => {});
    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_VARIANT_UPDATED",
      resourceType: "product_variant",
      resourceId: body.variantId,
      req,
    }).catch(() => {});

    return NextResponse.json({ variant: res.rows[0] }, { status: 200 });
  }
);
