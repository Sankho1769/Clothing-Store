import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery, withTransaction } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

const wishlistSchema = z
  .object({
    productId: z.string().min(1).max(64),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/wishlist",
    lane: "cart",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: {
      scope: "wishlist_read",
      maxPerWindow: 60,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req);
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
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
  }
);

export const POST = withApiPipeline(
  {
    routeName: "POST /api/wishlist",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "wishlist_write",
      maxPerWindow: 40,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req);
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const { productId } = await parseBoundedJsonBody(req, wishlistSchema, { maxBytes: 4 * 1024 });

      const productExists = await dbQuery<{ id: string }>(
        `SELECT id FROM commerce.product WHERE id = $1 AND status = 'published' LIMIT 1;`,
        [productId]
      );
      if (productExists.rows.length === 0) {
        throw new AppApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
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
          [wishlistId, productId]
        );
        const itemsRes = await tx.query<{ product_id: string }>(
          `SELECT product_id FROM commerce.wishlist_item WHERE wishlist_id = $1 ORDER BY created_at DESC;`,
          [wishlistId]
        );
        return itemsRes.rows.map((r) => r.product_id);
      });

      return NextResponse.json({ productIds }, { status: 200 });
  }
);

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/wishlist",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: {
      scope: "wishlist_write",
      maxPerWindow: 40,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
      const customer = await resolveCustomerFromRequest(req);
      if (!customer) {
        throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
      }

      const { searchParams } = new URL(req.url);
      const productId = searchParams.get("productId")?.trim();
      if (!productId || productId.length > 64) {
        throw new AppApiError(400, "VALIDATION_ERROR", "productId is required");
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
  }
);
