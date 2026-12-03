import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { writeAuditLog } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const adjustInventorySchema = z
  .object({
    variantId: z.string().min(1).max(80),
    deltaStocked: z.number().int().min(-10000).max(10000),
    movementType: z.enum(["restock", "adjustment", "return_restock"]).default("adjustment"),
    reason: z.string().trim().min(3).max(240),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/inventory",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_inventory_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "inventory:read");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "30") || 30));

    const [levelsRes, movementsRes] = await Promise.all([
      dbQuery<{
        variant_id: string;
        sku: string;
        product_title: string;
        size: string;
        stocked_quantity: number;
        reserved_quantity: number;
        available_quantity: number;
      }>(
        `SELECT pv.id AS variant_id, pv.sku, p.title AS product_title, pv.size,
                il.stocked_quantity, il.reserved_quantity,
                (il.stocked_quantity - il.reserved_quantity) AS available_quantity
         FROM commerce.inventory_level il
         JOIN commerce.product_variant pv ON pv.id = il.variant_id
         JOIN commerce.product p ON p.id = pv.product_id
         ORDER BY available_quantity ASC, pv.sku ASC
         LIMIT $1;`,
        [limit],
        { role: "admin" }
      ),
      dbQuery<{
        id: string;
        variant_id: string;
        delta_stocked: number;
        movement_type: string;
        actor_id: string;
        reason: string | null;
        created_at: string;
      }>(
        `SELECT id, variant_id, delta_stocked, movement_type, actor_id, reason, created_at
         FROM commerce.inventory_movement
         ORDER BY created_at DESC
         LIMIT 25;`,
        [],
        { role: "admin" }
      ),
    ]);

    return NextResponse.json(
      {
        levels: levelsRes.rows,
        recentMovements: movementsRes.rows,
      },
      { status: 200 }
    );
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/inventory",
    lane: "admin",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_inventory_write", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "inventory:write");
    const body = await parseBoundedJsonBody(req, adjustInventorySchema, { maxBytes: 8 * 1024 });

    const updated = await withTransaction(
      async (tx) => {
        const res = await tx.query<{
          variant_id: string;
          stocked_quantity: number;
          reserved_quantity: number;
        }>(
          `UPDATE commerce.inventory_level
           SET stocked_quantity = stocked_quantity + $2,
               updated_at = NOW()
           WHERE variant_id = $1
             AND (stocked_quantity + $2) >= reserved_quantity
             AND (stocked_quantity + $2) >= 0
           RETURNING variant_id, stocked_quantity, reserved_quantity;`,
          [body.variantId, body.deltaStocked]
        );

        if (res.rows.length === 0) {
          throw new AppApiError(
            409,
            "INVALID_INVENTORY_ADJUSTMENT",
            "Adjustment rejected: variant missing or resulting stock would fall below reserved units"
          );
        }

        await tx.query(
          `INSERT INTO commerce.inventory_movement (
             variant_id, delta_stocked, movement_type, actor_id, reason
           ) VALUES ($1, $2, $3, $4, $5);`,
          [body.variantId, body.deltaStocked, body.movementType, admin.adminId, body.reason]
        );

        return res.rows[0];
      },
      { role: "admin" }
    );

    await writeAuditLog({
      actorId: admin.adminId,
      actorRole: "admin",
      action: "ADMIN_INVENTORY_ADJUSTED",
      resourceType: "inventory_level",
      resourceId: body.variantId,
      req,
    }).catch(() => {});

    return NextResponse.json(
      {
        variantId: updated.variant_id,
        stockedQuantity: Number(updated.stocked_quantity),
        reservedQuantity: Number(updated.reserved_quantity),
        availableQuantity: Number(updated.stocked_quantity) - Number(updated.reserved_quantity),
      },
      { status: 200 }
    );
  }
);
