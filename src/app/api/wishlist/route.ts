import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { dbQuery, withTransaction } from "@/lib/db/pool";
import { csrfForbiddenResponse, verifyAllowedOrigin } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const wishlistSchema = z.object({
  productId: z.string().min(1).max(64),
});

export async function GET(req: NextRequest) {
  try {
    const customer = await resolveCustomerFromRequest(req);
    if (!customer) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const res = await dbQuery<{ product_id: string }>(
      `SELECT wi.product_id
       FROM commerce.wishlist w
       JOIN commerce.wishlist_item wi ON wi.wishlist_id = w.id
       WHERE w.customer_id = $1
       ORDER BY wi.created_at DESC;`,
      [customer.id]
    );

    return NextResponse.json({ productIds: res.rows.map((r) => r.product_id) }, { status: 200 });
  } catch (err) {
    console.error("[GET /api/wishlist] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Wishlist service unavailable" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const customer = await resolveCustomerFromRequest(req);
    if (!customer) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = wishlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const productExists = await dbQuery<{ id: string }>(
      `SELECT id FROM commerce.product WHERE id = $1 AND status = 'published' LIMIT 1;`,
      [parsed.data.productId]
    );
    if (productExists.rows.length === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const productIds = await withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO commerce.wishlist (customer_id) VALUES ($1) ON CONFLICT (customer_id) DO NOTHING;`,
        [customer.id]
      );
      const wRes = await tx.query<{ id: string }>(
        `SELECT id FROM commerce.wishlist WHERE customer_id = $1 LIMIT 1;`,
        [customer.id]
      );
      const wishlistId = wRes.rows[0].id;
      await tx.query(
        `INSERT INTO commerce.wishlist_item (wishlist_id, product_id)
         VALUES ($1, $2) ON CONFLICT (wishlist_id, product_id) DO NOTHING;`,
        [wishlistId, parsed.data.productId]
      );
      const itemsRes = await tx.query<{ product_id: string }>(
        `SELECT product_id FROM commerce.wishlist_item WHERE wishlist_id = $1 ORDER BY created_at DESC;`,
        [wishlistId]
      );
      return itemsRes.rows.map((r) => r.product_id);
    });

    return NextResponse.json({ productIds }, { status: 200 });
  } catch (err) {
    console.error("[POST /api/wishlist] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Wishlist service unavailable" }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const customer = await resolveCustomerFromRequest(req);
    if (!customer) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId")?.trim();
    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    await dbQuery(
      `DELETE FROM commerce.wishlist_item wi
       USING commerce.wishlist w
       WHERE wi.wishlist_id = w.id
         AND w.customer_id = $1
         AND wi.product_id = $2;`,
      [customer.id, productId],
      { retryTransient: false }
    );

    const res = await dbQuery<{ product_id: string }>(
      `SELECT wi.product_id
       FROM commerce.wishlist w
       JOIN commerce.wishlist_item wi ON wi.wishlist_id = w.id
       WHERE w.customer_id = $1
       ORDER BY wi.created_at DESC;`,
      [customer.id]
    );

    return NextResponse.json({ productIds: res.rows.map((r) => r.product_id) }, { status: 200 });
  } catch (err) {
    console.error("[DELETE /api/wishlist] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Wishlist service unavailable" }, { status: 503 });
  }
}
