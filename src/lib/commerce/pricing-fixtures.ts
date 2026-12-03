import { CommerceService } from "./commerce-service";
import type { Region } from "./types";

/**
 * ============================================================================
 * ZEQUEE — COMMERCIAL PRICING & TAX DEVELOPMENT FIXTURES
 * Clearly separates development/demonstration tax, shipping, and promo rules
 * from future merchant-approved live tax nexus and carrier rate engines.
 * ============================================================================
 */

export interface PricingFixtureMetadata {
  isDevelopmentPricingFixture: true;
  taxFixtureRate: number;
  taxFixtureLabel: string;
  taxFixtureNote: string;
  shippingFixtureNote: string;
}

export interface ServerOrderTotals {
  region: Region;
  rawSubtotalCents: number;
  discountUsdCents: number;
  discountedSubtotalCents: number;
  shippingUsdCents: number;
  taxUsdCents: number;
  totalUsdCents: number;
  pricingMetadata: PricingFixtureMetadata;
}

const FREE_SHIPPING_THRESHOLD_USD_CENTS = 25000; // Development fixture: $250.00
const STANDARD_SHIPPING_USD_CENTS = 2500; // Development fixture: $25.00

export function calculateDevelopmentFixtureTotals(params: {
  rawSubtotalCents: number;
  discountMultiplier: number;
  fixedDiscountCents?: number;
  freeShippingPromo: boolean;
  regionCode: string;
}): ServerOrderTotals {
  const region = CommerceService.getRegionByCode(params.regionCode);
  const afterPct = Math.round(params.rawSubtotalCents * params.discountMultiplier);
  const discountedSubtotalCents = Math.max(0, afterPct - (params.fixedDiscountCents ?? 0));
  const discountUsdCents = params.rawSubtotalCents - discountedSubtotalCents;

  const shippingUsdCents =
    params.freeShippingPromo || discountedSubtotalCents >= FREE_SHIPPING_THRESHOLD_USD_CENTS
      ? 0
      : STANDARD_SHIPPING_USD_CENTS;

  // Tax calculation uses explicit regional development fixture (e.g., 8% US estimated tax fixture)
  // until an approved tax nexus engine is enabled.
  const taxUsdCents = region.taxIncluded
    ? 0
    : Math.round(discountedSubtotalCents * region.taxRate);

  const totalUsdCents = discountedSubtotalCents + shippingUsdCents + taxUsdCents;

  return {
    region,
    rawSubtotalCents: params.rawSubtotalCents,
    discountUsdCents,
    discountedSubtotalCents,
    shippingUsdCents,
    taxUsdCents,
    totalUsdCents,
    pricingMetadata: {
      isDevelopmentPricingFixture: true,
      taxFixtureRate: region.taxRate,
      taxFixtureLabel: region.taxLabel,
      taxFixtureNote:
        "Development test fixture rate only (e.g. 8% US sales tax fixture). Do not rely on for commercial tax filing.",
      shippingFixtureNote:
        "Development shipping fixture ($25 flat / complimentary >= $250 USD) pending approved DHL contract.",
    },
  };
}
