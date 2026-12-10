import type { TxClient } from "@/lib/db/pool";

/**
 * Authoritative PostgreSQL-backed promotional discount resolver.
 * Uses SECURITY DEFINER `commerce.consume_discount_atomic(...)` so runtime `zequee_app`
 * can validate & atomically increment `uses_count` without direct table UPDATE grants.
 */
export interface AuthoritativeDiscount {
  status: "valid";
  normalizedCode: string;
  discountType: "percentage" | "fixed_usd_cents" | "free_shipping";
  value: number;
  multiplier: number;
  fixedDiscountCents: number;
  freeShipping: boolean;
}

export type DiscountResolution =
  | { status: "none" }
  | { status: "rejected"; reason: string }
  | AuthoritativeDiscount;

export async function resolveAndConsumeDiscountResultTx(
  tx: TxClient,
  rawCode: string | null | undefined,
  rawSubtotalCents: number,
  options: { consume?: boolean } = {}
): Promise<DiscountResolution> {
  if (!rawCode || !rawCode.trim()) return { status: "none" };
  const normalized = rawCode.trim().toUpperCase();

  const res = await tx.query<{
    valid: boolean;
    reason: string;
    normalized_code: string | null;
    discount_type: "percentage" | "fixed_usd_cents" | "free_shipping" | null;
    discount_value: number;
    free_shipping: boolean;
  }>(
    `SELECT valid, reason, normalized_code, discount_type, discount_value, free_shipping
     FROM commerce.consume_discount_atomic($1, $2, $3);`,
    [normalized, rawSubtotalCents, Boolean(options.consume)]
  );

  const row = res.rows[0];
  if (!row || !row.valid || !row.normalized_code || !row.discount_type) {
    return { status: "rejected", reason: row?.reason || "DISCOUNT_NOT_FOUND" };
  }

  const multiplier =
    row.discount_type === "percentage" ? Math.max(0, (100 - Number(row.discount_value)) / 100) : 1.0;
  const fixedDiscountCents =
    row.discount_type === "fixed_usd_cents" ? Math.min(rawSubtotalCents, Number(row.discount_value)) : 0;

  return {
    status: "valid",
    normalizedCode: row.normalized_code,
    discountType: row.discount_type,
    value: Number(row.discount_value),
    multiplier,
    fixedDiscountCents,
    freeShipping: Boolean(row.free_shipping),
  };
}

export async function resolveAndConsumeDiscountTx(
  tx: TxClient,
  rawCode: string | null | undefined,
  rawSubtotalCents: number,
  options: { consume?: boolean } = {}
): Promise<AuthoritativeDiscount | null> {
  const result = await resolveAndConsumeDiscountResultTx(tx, rawCode, rawSubtotalCents, options);
  return result.status === "valid" ? result : null;
}
