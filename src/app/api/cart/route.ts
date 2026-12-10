import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCartCookie } from "@/lib/auth/session";
import { parseBoundedJsonBody, withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { dbQuery } from "@/lib/db/pool";
import {
  getOrCreateActiveCart,
  loadCartState,
} from "@/lib/commerce/cart-server";

export const dynamic = "force-dynamic";

const patchCartSchema = z
  .object({
    regionCode: z.enum(["US", "GB", "EU", "IN", "JP", "AE", "AU", "CA"]).optional(),
    discountCode: z.string().max(32).nullable().optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/cart",
    lane: "cart",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "cart_read", maxPerWindow: 120, windowSeconds: 60, preferActorScope: true },
  },
  async (req: NextRequest) => {
      const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
      if (!meta.cartId) {
        throw new AppApiError(503, "CART_UNAVAILABLE", "Cart unavailable");
      }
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
    routeName: "PATCH /api/cart",
    lane: "cart",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "cart_write", maxPerWindow: 60, windowSeconds: 60, preferActorScope: true },
  },
  async (req: NextRequest) => {
      const data = await parseBoundedJsonBody(req, patchCartSchema, { maxBytes: 8 * 1024 });

      const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
      if (!meta.cartId) {
        throw new AppApiError(503, "CART_UNAVAILABLE", "Cart unavailable");
      }

      let nextDiscount = meta.discountCode;
      if (data.discountCode !== undefined) {
        if (data.discountCode === null || data.discountCode === "") {
          nextDiscount = null;
        } else {
          const clean = data.discountCode.trim().toUpperCase();
          const discRes = await dbQuery<{ code: string }>(
            `SELECT code
             FROM commerce.discount_code
             WHERE code = $1
               AND is_active = TRUE
               AND (expires_at IS NULL OR expires_at > NOW())
               AND (max_uses IS NULL OR uses_count < max_uses)
             LIMIT 1;`,
            [clean]
          );
          if (discRes.rows.length === 0) {
            throw new AppApiError(
              400,
              "INVALID_PROMO_CODE",
              "Invalid promotional code",
              "Promotional code is invalid, inactive, expired, or has reached its redemption limit."
            );
          }
          nextDiscount = discRes.rows[0].code;
        }
      }

      const nextRegion = data.regionCode ?? meta.regionCode;

      await dbQuery(
        `UPDATE commerce.cart
         SET region_code = $1, discount_code = $2, updated_at = NOW()
         WHERE id = $3;`,
        [nextRegion, nextDiscount, meta.cartId],
        { retryTransient: false }
      );

      const cart = await loadCartState(meta.cartId, {
        ...meta,
        regionCode: nextRegion,
        discountCode: nextDiscount,
      });
      const res = NextResponse.json({ cart }, { status: 200 });
      if (meta.newGuestToken) {
        attachGuestCartCookie(res, meta.newGuestToken, req);
      }
      return res;
  }
);
