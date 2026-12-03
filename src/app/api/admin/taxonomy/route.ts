import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const createTaxonomySchema = z
  .object({
    kind: z.enum(["category", "collection"]),
    id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/).optional(),
    slug: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).optional(),
    sortOrder: z.number().int().min(0).max(9999).default(0),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/taxonomy",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_taxonomy_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "catalog:read");
    const [departments, categories, collections] = await Promise.all([
      dbQuery<{ id: string; slug: string; name: string; sort_order: number }>(
        `SELECT id, slug, name, sort_order FROM commerce.department ORDER BY sort_order ASC;`,
        [],
        { role: "admin" }
      ),
      dbQuery<{ id: string; slug: string; name: string; sort_order: number }>(
        `SELECT id, slug, name, sort_order FROM commerce.category ORDER BY sort_order ASC, name ASC;`,
        [],
        { role: "admin" }
      ),
      dbQuery<{ id: string; slug: string; name: string; description: string | null }>(
        `SELECT id, slug, name, description FROM commerce.collection ORDER BY name ASC;`,
        [],
        { role: "admin" }
      ),
    ]);

    return NextResponse.json(
      {
        departments: departments.rows,
        categories: categories.rows,
        collections: collections.rows,
      },
      { status: 200 }
    );
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/taxonomy",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_taxonomy_write", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "catalog:write");
    const body = await parseBoundedJsonBody(req, createTaxonomySchema, { maxBytes: 8 * 1024 });
    const id = body.id ?? `${body.kind.slice(0, 3)}-${crypto.randomBytes(4).toString("hex")}`;

    if (body.kind === "category") {
      await dbQuery(
        `INSERT INTO commerce.category (id, slug, name, sort_order) VALUES ($1, $2, $3, $4);`,
        [id, body.slug, body.name, body.sortOrder],
        { role: "admin", retryTransient: false }
      );
    } else {
      await dbQuery(
        `INSERT INTO commerce.collection (id, slug, name, description) VALUES ($1, $2, $3, $4);`,
        [id, body.slug, body.name, body.description ?? null],
        { role: "admin", retryTransient: false }
      );
    }

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: `ADMIN_${body.kind.toUpperCase()}_CREATED`,
      resourceType: body.kind,
      resourceId: id,
      req,
    }).catch(() => {});

    return NextResponse.json({ kind: body.kind, id, slug: body.slug, name: body.name }, { status: 201 });
  }
);
