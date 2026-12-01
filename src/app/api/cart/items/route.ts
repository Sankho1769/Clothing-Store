import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCartCookie } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery } from "@/lib/db/pool";
import { getOrCreateActiveCart, loadCartState } from "@/lib/commerce/cart-server";

export const dynamic = "force-dynamic";

const addItemSchema = z
  .object({
    productId: z.string().min(1).max(64),
    variantId: z.string().min(1).max(80),
    quantity: z.number().int().min(1).max(20).default(1),
  })
  .strict();

const updateQtySchema = z
  .object({
    variantId: z.string().min(1).max(80),
    quantity: z.number().int().min(0).max(20),
  })
  .strict();

export const POST = withApiPipeline(
  {
    routeName: "POST /api/cart/items",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "cart_items_write",
      maxPerWindow: 60,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const { productId, variantId, quantity } = await parseBoundedJsonBody(req, addItemSchema, {
        maxBytes: 8 * 1024,
      });

      const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
      if (!meta.cartId) {
        throw new AppApiError(503, "CART_UNAVAILABLE", "Cart unavailable");
      }

      const variantRes = await dbQuery<{
        variant_id: string;
        product_id: string;
        available_quantity: number;
      }>(
        `SELECT pv.id AS variant_id, pv.product_id,
                GREATEST(0, COALESCE(il.stocked_quantity, 0) - COALESCE(il.reserved_quantity, 0)) AS available_quantity
         FROM commerce.product_variant pv
         JOIN commerce.product p ON p.id = pv.product_id
         LEFT JOIN commerce.inventory_level il ON il.variant_id = pv.id
         WHERE pv.id = $1 AND pv.product_id = $2 AND p.status = 'published'
         LIMIT 1;`,
        [variantId, productId]
      );

      if (variantRes.rows.length === 0) {
        throw new AppApiError(404, "VARIANT_NOT_FOUND", "Product variant not found");
      }

      const available = Number(variantRes.rows[0].available_quantity);
      const existingQtyRes = await dbQuery<{ quantity: number }>(
        `SELECT quantity FROM commerce.cart_item WHERE cart_id = $1 AND variant_id = $2 LIMIT 1;`,
        [meta.cartId, variantId]
      );
      const currentQty = Number(existingQtyRes.rows[0]?.quantity ?? 0);
      if (currentQty + quantity > available) {
        return NextResponse.json(
          {
            error: "Requested quantity exceeds available inventory",
            availableQuantity: available,
          },
          { status: 409 }
        );
      }

      await dbQuery(
        `INSERT INTO commerce.cart_item (cart_id, product_id, variant_id, quantity)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (cart_id, variant_id) DO UPDATE
         SET quantity = LEAST(20, commerce.cart_item.quantity + EXCLUDED.quantity),
             updated_at = NOW();`,
        [meta.cartId, productId, variantId, quantity],
        { retryTransient: false }
      );

      await dbQuery(`UPDATE commerce.cart SET updated_at = NOW() WHERE id = $1;`, [meta.cartId], {
        retryTransient: false,
      });

      const cart = await loadCartState(meta.cartId, meta);
      const res = NextResponse.json({ cart }, { status: 200 });
      if (meta.newGuestToken) {
        attachGuestCartCookie(res, meta.newGuestToken, req);
      }
      return res;
  }
);

export const PATCH = withApiPipeline(
  {
    routeName: "PATCH /api/cart/items",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "cart_items_write",
      maxPerWindow: 60,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const { variantId, quantity } = await parseBoundedJsonBody(req, updateQtySchema, {
        maxBytes: 8 * 1024,
      });

      const meta = await getOrCreateActiveCart(req, { createIfMissing: false });
      if (!meta.cartId) {
        throw new AppApiError(404, "CART_NOT_FOUND", "Active cart not found");
      }

      if (quantity === 0) {
        await dbQuery(
          `DELETE FROM commerce.cart_item WHERE cart_id = $1 AND variant_id = $2;`,
          [meta.cartId, variantId],
          { retryTransient: false }
        );
      } else {
        const stockRes = await dbQuery<{ available_quantity: number }>(
          `SELECT GREATEST(0, stocked_quantity - reserved_quantity) AS available_quantity
           FROM commerce.inventory_level WHERE variant_id = $1 LIMIT 1;`,
          [variantId]
        );
        const available = Number(stockRes.rows[0]?.available_quantity ?? 0);
        if (quantity > available) {
          return NextResponse.json(
            {
              error: "Requested quantity exceeds available inventory",
              availableQuantity: available,
            },
            { status: 409 }
          );
        }
        await dbQuery(
          `UPDATE commerce.cart_item SET quantity = $1, updated_at = NOW()
           WHERE cart_id = $2 AND variant_id = $3;`,
          [quantity, meta.cartId, variantId],
          { retryTransient: false }
        );
      }

      const cart = await loadCartState(meta.cartId, meta);
      return NextResponse.json({ cart }, { status: 200 });
  }
);

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/cart/items",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "cart_items_write",
      maxPerWindow: 60,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const { searchParams } = new URL(req.url);
      const variantId = searchParams.get("variantId")?.trim();
      if (!variantId || variantId.length > 80) {
        throw new AppApiError(400, "VALIDATION_ERROR", "variantId is required");
      }

      const meta = await getOrCreateActiveCart(req, { createIfMissing: false });
      if (!meta.cartId) {
        throw new AppApiError(404, "CART_NOT_FOUND", "Active cart not found");
      }

      await dbQuery(
        `DELETE FROM commerce.cart_item WHERE cart_id = $1 AND variant_id = $2;`,
        [meta.cartId, variantId],
        { retryTransient: false }
      );

      const cart = await loadCartState(meta.cartId, meta);
      return NextResponse.json({ cart }, { status: 200 });
  }
);
