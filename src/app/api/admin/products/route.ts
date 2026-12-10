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

const createProductSchema = z
  .object({
    id: z.string().min(3).max(64).regex(/^[a-z0-9-]+$/).optional(),
    slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
    title: z.string().trim().min(2).max(120),
    subtitle: z.string().trim().min(2).max(160),
    description: z.string().trim().min(10).max(2000),
    departmentId: z.enum(["women", "men", "kids"]),
    categoryId: z.string().min(1).max(64),
    collectionId: z.string().min(1).max(64),
    material: z.string().trim().min(2).max(160),
    careInstructions: z.string().trim().min(2).max(300),
    basePriceUsd: z.number().int().min(1).max(50000),
    sizes: z.array(z.string().min(1).max(12)).min(1).max(12).default(["S", "M", "L"]),
    sizeChart: z.record(z.string(), z.record(z.string(), z.string())).default({}),
    initialColorName: z.string().trim().min(1).max(40).default("Ink Black"),
    initialColorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#111111"),
    initialImageUrl: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .refine(
        (val) => {
          if (val.startsWith("/") && !val.startsWith("//") && !val.includes("..")) {
            return /^\/[a-zA-Z0-9._\-\/]+$/.test(val);
          }
          try {
            const u = new URL(val);
            return (
              u.protocol === "https:" &&
              ["images.unsplash.com", "res.cloudinary.com"].includes(u.hostname.toLowerCase())
            );
          } catch {
            return false;
          }
        },
        { message: "initialImageUrl must be a safe local asset path or allowlisted HTTPS CDN URL" }
      )
      .default("/campaigns/campaign-01-partywear.webp"),
    initialStock: z.number().int().min(0).max(10000).default(10),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
  })
  .strict();

const updateProductSchema = z
  .object({
    productId: z.string().min(1).max(64),
    title: z.string().trim().min(2).max(120).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    basePriceUsd: z.number().int().min(1).max(50000).optional(),
    isFeatured: z.boolean().optional(),
    sizeChart: z.record(z.string(), z.record(z.string(), z.string())).optional(),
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
      collection_id: string;
      base_price_usd: number;
      status: string;
      is_featured: boolean;
      size_chart: Record<string, Record<string, string>>;
      variant_count: string;
    }>(
      `SELECT p.id, p.slug, p.title, p.department_id, p.category_id, p.collection_id,
              p.base_price_usd, p.status, p.is_featured, p.size_chart,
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
          collection: r.collection_id,
          basePriceUsd: Number(r.base_price_usd),
          status: r.status,
          isFeatured: r.is_featured,
          sizeChart: r.size_chart ?? {},
          variantCount: Number(r.variant_count),
        })),
        pagination: { limit, offset },
      },
      { status: 200 }
    );
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/products",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_products_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "catalog:write");
    const body = await parseBoundedJsonBody(req, createProductSchema, { maxBytes: 16 * 1024 });
    const productId = body.id ?? `prod-${crypto.randomBytes(4).toString("hex")}`;

    await withTransaction(
      async (tx) => {
        await tx.query(
          `INSERT INTO commerce.product (
             id, slug, title, subtitle, description,
             department_id, category_id, collection_id,
             material, care_instructions, base_price_usd, sizes, size_chart,
             is_demo_catalogue, status
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $8,
             $9, $10, $11, $12::jsonb, $13::jsonb,
             FALSE, $14
           );`,
          [
            productId,
            body.slug,
            body.title,
            body.subtitle,
            body.description,
            body.departmentId,
            body.categoryId,
            body.collectionId,
            body.material,
            body.careInstructions,
            body.basePriceUsd,
            JSON.stringify(body.sizes),
            JSON.stringify(body.sizeChart),
            body.status,
          ]
        );

        await tx.query(
          `INSERT INTO commerce.product_color (product_id, name, hex, sort_order)
           VALUES ($1, $2, $3, 0);`,
          [productId, body.initialColorName, body.initialColorHex]
        );

        await tx.query(
          `INSERT INTO commerce.product_image (product_id, color_name, url, alt_text, sort_order)
           VALUES ($1, $2, $3, $4, 0);`,
          [productId, body.initialColorName, body.initialImageUrl, body.title]
        );

        for (const size of body.sizes) {
          const variantId = `var-${productId}-${size.toLowerCase()}`;
          const sku = `ZKQ-${productId.toUpperCase()}-${size.toUpperCase()}`;
          await tx.query(
            `INSERT INTO commerce.product_variant (
               id, product_id, sku, title, size, color_name, color_hex, is_sample_inventory
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE);`,
            [
              variantId,
              productId,
              sku,
              `${body.title} — ${body.initialColorName} (${size})`,
              size,
              body.initialColorName,
              body.initialColorHex,
            ]
          );
          await tx.query(
            `INSERT INTO commerce.inventory_level (
               variant_id, stocked_quantity, reserved_quantity, is_sample_inventory
             ) VALUES ($1, $2, 0, FALSE);`,
            [variantId, body.initialStock]
          );
        }

        await tx.query(
          `INSERT INTO commerce.outbox_event (aggregate_type, aggregate_id, event_type, payload)
           VALUES ('product', $1, 'CATALOGUE_UPDATED', $2::jsonb);`,
          [productId, JSON.stringify({ productId, action: "created", updatedBy: admin.adminId })]
        );
      },
      { role: "admin" }
    );

    await invalidateCatalogCache().catch(() => {});
    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_PRODUCT_CREATED",
      resourceType: "product",
      resourceId: productId,
      req,
    }).catch(() => {});

    return NextResponse.json({ id: productId, slug: body.slug, status: body.status }, { status: 201 });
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
    const body = await parseBoundedJsonBody(req, updateProductSchema, { maxBytes: 12 * 1024 });

    const updated = await withTransaction(
      async (tx) => {
        const res = await tx.query<{ id: string; title: string; status: string; base_price_usd: number }>(
          `UPDATE commerce.product
           SET title = COALESCE($2, title),
               status = COALESCE($3, status),
               base_price_usd = COALESCE($4, base_price_usd),
               is_featured = COALESCE($5, is_featured),
               size_chart = COALESCE($6::jsonb, size_chart),
               updated_at = NOW()
           WHERE id = $1
           RETURNING id, title, status, base_price_usd;`,
          [
            body.productId,
            body.title ?? null,
            body.status ?? null,
            body.basePriceUsd ?? null,
            body.isFeatured ?? null,
            body.sizeChart ? JSON.stringify(body.sizeChart) : null,
          ]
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

    await invalidateCatalogCache().catch(() => {});
    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: body.status === "archived" ? "ADMIN_PRODUCT_ARCHIVED" : "ADMIN_PRODUCT_UPDATED",
      resourceType: "product",
      resourceId: updated.id,
      req,
    }).catch(() => {});

    return NextResponse.json({ product: updated }, { status: 200 });
  }
);
