import crypto from "crypto";
import { NextRequest } from "next/server";
import { dbQuery, type TxClient } from "@/lib/db/pool";
import {
  GUEST_CART_COOKIE,
  generateOpaqueToken,
  hashToken,
  resolveCustomerFromRequest,
} from "@/lib/auth/session";

export interface ServerCartLineItem {
  id: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  productImage: string;
  variantId: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  unitPriceUSD: number;
  quantity: number;
  availableQuantity: number;
}

export interface ServerCartState {
  cartId: string;
  customerId: string | null;
  regionCode: string;
  discountCode: string | null;
  discountMultiplier: number;
  items: ServerCartLineItem[];
  subtotalUSD: number;
  newGuestToken?: string;
}

export function resolvePromoDiscount(code: string | null | undefined): {
  normalizedCode: string | null;
  multiplier: number;
  freeShipping: boolean;
} {
  if (!code) return { normalizedCode: null, multiplier: 1.0, freeShipping: false };
  const clean = code.trim().toUpperCase();
  if (clean === "ZEQUEE10" || clean === "PINKLEMON10" || clean === "LUXURY10") {
    return { normalizedCode: clean, multiplier: 0.9, freeShipping: false };
  }
  if (clean === "FREESHIP") {
    return { normalizedCode: clean, multiplier: 1.0, freeShipping: true };
  }
  return { normalizedCode: null, multiplier: 1.0, freeShipping: false };
}

export async function getOrCreateActiveCart(
  req: NextRequest,
  options: { createIfMissing?: boolean } = { createIfMissing: true }
): Promise<{
  cartId: string | null;
  customerId: string | null;
  regionCode: string;
  discountCode: string | null;
  newGuestToken?: string;
}> {
  const customer = await resolveCustomerFromRequest(req);
  if (customer) {
    const existing = await dbQuery<{
      id: string;
      region_code: string;
      discount_code: string | null;
    }>(
      `SELECT id, region_code, discount_code
       FROM commerce.cart
       WHERE customer_id = $1 AND status = 'active'
       ORDER BY updated_at DESC
       LIMIT 1;`,
      [customer.id]
    );
    if (existing.rows.length > 0) {
      return {
        cartId: existing.rows[0].id,
        customerId: customer.id,
        regionCode: existing.rows[0].region_code,
        discountCode: existing.rows[0].discount_code,
      };
    }

    if (!options.createIfMissing) {
      return { cartId: null, customerId: customer.id, regionCode: "US", discountCode: null };
    }

    const cartId = `cart_${crypto.randomBytes(12).toString("hex")}`;
    await dbQuery(
      `INSERT INTO commerce.cart (id, customer_id, region_code, status)
       VALUES ($1, $2, 'US', 'active');`,
      [cartId, customer.id],
      { retryTransient: false }
    );
    return { cartId, customerId: customer.id, regionCode: "US", discountCode: null };
  }

  const existingGuestToken = req.cookies.get(GUEST_CART_COOKIE)?.value;
  if (existingGuestToken) {
    const tokenHash = hashToken(existingGuestToken);
    const existing = await dbQuery<{
      id: string;
      region_code: string;
      discount_code: string | null;
    }>(
      `SELECT id, region_code, discount_code
       FROM commerce.cart
       WHERE guest_token_hash = $1 AND status = 'active'
       LIMIT 1;`,
      [tokenHash]
    );
    if (existing.rows.length > 0) {
      return {
        cartId: existing.rows[0].id,
        customerId: null,
        regionCode: existing.rows[0].region_code,
        discountCode: existing.rows[0].discount_code,
      };
    }
  }

  if (!options.createIfMissing) {
    return { cartId: null, customerId: null, regionCode: "US", discountCode: null };
  }

  const newGuestToken = generateOpaqueToken("gcart");
  const guestTokenHash = hashToken(newGuestToken);
  const cartId = `cart_${crypto.randomBytes(12).toString("hex")}`;
  await dbQuery(
    `INSERT INTO commerce.cart (id, guest_token_hash, region_code, status)
     VALUES ($1, $2, 'US', 'active');`,
    [cartId, guestTokenHash],
    { retryTransient: false }
  );

  return {
    cartId,
    customerId: null,
    regionCode: "US",
    discountCode: null,
    newGuestToken,
  };
}

export async function loadCartState(
  cartId: string,
  meta: { customerId: string | null; regionCode: string; discountCode: string | null; newGuestToken?: string },
  executor: Pick<TxClient, "query"> = { query: (sql, params) => dbQuery(sql, params) }
): Promise<ServerCartState> {
  const rowsRes = await executor.query<{
    id: string;
    product_id: string;
    product_slug: string;
    product_title: string;
    product_image: string | null;
    variant_id: string;
    sku: string;
    size: string;
    color_name: string;
    color_hex: string;
    unit_price_usd: number;
    quantity: number;
    available_quantity: number;
  }>(
    `SELECT ci.id,
            ci.product_id,
            p.slug AS product_slug,
            p.title AS product_title,
            (
              SELECT pi.url FROM commerce.product_image pi
              WHERE pi.product_id = p.id
              ORDER BY pi.sort_order ASC LIMIT 1
            ) AS product_image,
            ci.variant_id,
            pv.sku,
            pv.size,
            pv.color_name,
            pv.color_hex,
            COALESCE(pv.price_override_usd, p.base_price_usd) AS unit_price_usd,
            ci.quantity,
            GREATEST(0, COALESCE(il.stocked_quantity, 0) - COALESCE(il.reserved_quantity, 0)) AS available_quantity
     FROM commerce.cart_item ci
     JOIN commerce.product p ON p.id = ci.product_id
     JOIN commerce.product_variant pv ON pv.id = ci.variant_id
     LEFT JOIN commerce.inventory_level il ON il.variant_id = pv.id
     WHERE ci.cart_id = $1
     ORDER BY ci.created_at ASC;`,
    [cartId]
  );

  let normalizedDiscountCode: string | null = null;
  let discountMultiplier = 1.0;
  if (meta.discountCode) {
    const cleanDisc = meta.discountCode.trim().toUpperCase();
    const dRes = await executor
      .query<{
        code: string;
        discount_type: string;
        value: number;
      }>(
        `SELECT code, discount_type, value
         FROM commerce.discount_code
         WHERE code = $1
           AND is_active = TRUE
           AND (expires_at IS NULL OR expires_at > NOW())
           AND (max_uses IS NULL OR uses_count < max_uses)
         LIMIT 1;`,
        [cleanDisc]
      )
      .catch(() => ({ rows: [] }));
    if (dRes.rows.length > 0) {
      normalizedDiscountCode = dRes.rows[0].code;
      if (dRes.rows[0].discount_type === "percentage") {
        discountMultiplier = Math.max(0, (100 - Number(dRes.rows[0].value)) / 100);
      }
    }
  }

  const items: ServerCartLineItem[] = rowsRes.rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productSlug: r.product_slug,
    productTitle: r.product_title,
    productImage: r.product_image || "/images/product-placeholder.svg",
    variantId: r.variant_id,
    sku: r.sku,
    size: r.size,
    colorName: r.color_name,
    colorHex: r.color_hex,
    unitPriceUSD: Number(r.unit_price_usd),
    quantity: Number(r.quantity),
    availableQuantity: Number(r.available_quantity),
  }));

  const rawSubtotal = items.reduce((acc, it) => acc + it.unitPriceUSD * it.quantity, 0);

  return {
    cartId,
    customerId: meta.customerId,
    regionCode: meta.regionCode,
    discountCode: normalizedDiscountCode,
    discountMultiplier,
    items,
    subtotalUSD: Math.round(rawSubtotal * discountMultiplier),
    newGuestToken: meta.newGuestToken,
  };
}
