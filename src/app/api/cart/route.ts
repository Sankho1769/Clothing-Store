import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachGuestCartCookie } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import {
  getOrCreateActiveCart,
  loadCartState,
  resolvePromoDiscount,
} from "@/lib/commerce/cart-server";
import { csrfForbiddenResponse, verifyAllowedOrigin } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const patchCartSchema = z.object({
  regionCode: z.enum(["US", "GB", "EU", "IN", "JP", "AE", "AU", "CA"]).optional(),
  discountCode: z.string().max(32).nullable().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Cart unavailable" }, { status: 503 });
    }
    const cart = await loadCartState(meta.cartId, meta);
    const res = NextResponse.json({ cart }, { status: 200 });
    if (meta.newGuestToken) {
      attachGuestCartCookie(res, meta.newGuestToken, req);
    }
    return res;
  } catch (err) {
    console.error("[GET /api/cart] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cart service unavailable" }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

    const body = await req.json().catch(() => null);
    const parsed = patchCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart update", details: parsed.error.issues }, { status: 400 });
    }

    const meta = await getOrCreateActiveCart(req, { createIfMissing: true });
    if (!meta.cartId) {
      return NextResponse.json({ error: "Cart unavailable" }, { status: 503 });
    }

    let nextDiscount = meta.discountCode;
    if (parsed.data.discountCode !== undefined) {
      if (parsed.data.discountCode === null || parsed.data.discountCode === "") {
        nextDiscount = null;
      } else {
        const promo = resolvePromoDiscount(parsed.data.discountCode);
        if (!promo.normalizedCode) {
          return NextResponse.json(
            { error: "Invalid promotional code. Please try ZEQUEE10." },
            { status: 400 }
          );
        }
        nextDiscount = promo.normalizedCode;
      }
    }

    const nextRegion = parsed.data.regionCode ?? meta.regionCode;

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
  } catch (err) {
    console.error("[PATCH /api/cart] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Cart service unavailable" }, { status: 503 });
  }
}
