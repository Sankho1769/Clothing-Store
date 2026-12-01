import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCartCookie } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { getOrCreateActiveCart, loadCartState } from "@/lib/commerce/cart-server";
import { csrfForbiddenResponse, verifyAllowedOrigin } from "@/lib/security/http";

const addItemSchema = z.object({
  productId: z.string().min(1).max(64),
  variantId: z.string().min(1).max(80),
  quantity: z.number().int().min(1).max(20).default(1),
});

const updateQtySchema = z.object({
  variantId: z.string().min(1).max(80),
  quantity: z.number().int().min(0).max(20),
});

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const body = await req.json().catch(() => null);
    const parsed = addItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart item", details: parsed.error.issues }, { status: 400 });
    }

    const { productId, variantId, quantity } = parsed.data;
    const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Cart unavailable" }, { status: 503 });
    }

    // Validate variant belongs to published product and verify current available stock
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
      return NextResponse.json({ error: "Product variant not found" }, { status: 404 });
    }

    const available = Number(variantRes.rows[0].available_quantity);
    const existingQtyRes = await dbQuery<{ quantity: number }>(
      `SELECT quantity FROM commerce.cart_item WHERE cart_id = $1 AND variant_id = $2 LIMIT 1;`,
      [meta.cartId, variantId]
    );
    const currentQty = Number(existingQtyRes.rows[0]?.quantity ?? 0);
    if (currentQty + quantity > available) {
      return NextResponse.json(
        { error: "Requested quantity exceeds available inventory", availableQuantity: available },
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
  } catch (err) {
    console.error("[POST /api/cart/items] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cart service unavailable" }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const body = await req.json().catch(() => null);
    const parsed = updateQtySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quantity update" }, { status: 400 });
    }

    const meta = await getOrCreateActiveCart(req, { createIfMissing: false });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Active cart not found" }, { status: 404 });
    }

    const { variantId, quantity } = parsed.data;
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
          { error: "Requested quantity exceeds available inventory", availableQuantity: available },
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
  } catch (err) {
    console.error("[PATCH /api/cart/items] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cart service unavailable" }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();
    const { searchParams } = new URL(req.url);
    const variantId = searchParams.get("variantId")?.trim();
    if (!variantId) {
      return NextResponse.json({ error: "variantId is required" }, { status: 400 });
    }

    const meta = await getOrCreateActiveCart(req, { createIfMissing: false });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Active cart not found" }, { status: 404 });
    }

    await dbQuery(
      `DELETE FROM commerce.cart_item WHERE cart_id = $1 AND variant_id = $2;`,
      [meta.cartId, variantId],
      { retryTransient: false }
    );

    const cart = await loadCartState(meta.cartId, meta);
    return NextResponse.json({ cart }, { status: 200 });
  } catch (err) {
    console.error("[DELETE /api/cart/items] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cart service unavailable" }, { status: 503 });
  }
}
