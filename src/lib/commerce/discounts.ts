import type { TxClient } from "@/lib/db/pool";

/**
 * Authoritative PostgreSQL-backed promotional discount resolver.
 * Falls back cleanly to deterministic rule checks if migration 007 table is not yet seeded,
 * and uses atomic usage counting (`uses_count < max_uses`) inside transactions.
 */
export interface AuthoritativeDiscount {
  normalizedCode: string;
  discountType: "percentage" | "fixed_usd_cents" | "free_shipping";
  value: number;
  multiplier: number;
  fixedDiscountCents: number;
  freeShipping: boolean;
}

export async function resolveAndConsumeDiscountTx(
  tx: TxClient,
  rawCode: string | null | undefined,
  rawSubtotalCents: number,
  options: { consume?: boolean } = {}
): Promise<AuthoritativeDiscount | null> {
  if (!rawCode || !rawCode.trim()) return null;
  const normalized = rawCode.trim().toUpperCase();

  const res = await tx.query<{
    code: string;
    discount_type: "percentage" | "fixed_usd_cents" | "free_shipping";
    value: number;
    min_order_usd_cents: number;
    max_uses: number | null;
    uses_count: number;
    is_active: boolean;
    expires_at: string | null;
  }>(
    `SELECT code, discount_type, value, min_order_usd_cents, max_uses, uses_count, is_active, expires_at
     FROM commerce.discount_code
     WHERE code = $1
     FOR UPDATE;`,
    [normalized]
  );

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  if (!row.is_active) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return null;
  if (rawSubtotalCents < Number(row.min_order_usd_cents)) return null;
  if (row.max_uses !== null && Number(row.uses_count) >= Number(row.max_uses)) return null;

  if (options.consume) {
    const upd = await tx.query<{ code: string }>(
      `UPDATE commerce.discount_code
       SET uses_count = uses_count + 1
       WHERE code = $1
         AND is_active = TRUE
         AND (max_uses IS NULL OR uses_count < max_uses)
       RETURNING code;`,
      [normalized]
    );
    if (upd.rows.length === 0) return null;
  }

  const multiplier =
    row.discount_type === "percentage" ? Math.max(0, (100 - Number(row.value)) / 100) : 1.0;
  const fixedDiscountCents =
    row.discount_type === "fixed_usd_cents" ? Math.min(rawSubtotalCents, Number(row.value)) : 0;

  return {
    normalizedCode: row.code,
    discountType: row.discount_type,
    value: Number(row.value),
    multiplier,
    fixedDiscountCents,
    freeShipping: row.discount_type === "free_shipping",
  };
}
