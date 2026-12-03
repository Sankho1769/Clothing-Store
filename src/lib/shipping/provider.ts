/**
 * Provider-independent shipping & logistics boundary.
 * Returns development sandbox quotes until a merchant-approved carrier contract
 * is configured cleanly via environment credentials.
 */

export interface ShippingQuote {
  carrier: string;
  methodCode: string;
  label: string;
  amountUsdCents: number;
  currency: "USD";
  isDevelopmentEstimate: true;
  estimatedBusinessDays: { min: number; max: number } | null;
}

const REGION_BASE_RATES_USD_CENTS: Record<string, number> = {
  US: 2500,
  CA: 2800,
  GB: 2500,
  EU: 2800,
  AE: 3500,
  AU: 3800,
  JP: 3500,
  IN: 2500,
};

export function getSandboxShippingQuotes(params: {
  regionCode: string;
  subtotalUsdCents: number;
  freeShippingPromo?: boolean;
}): ShippingQuote[] {
  const code = params.regionCode.toUpperCase();
  const baseStandard = REGION_BASE_RATES_USD_CENTS[code] ?? 3000;
  const complimentaryStandard =
    Boolean(params.freeShippingPromo) || params.subtotalUsdCents >= 25000;

  return [
    {
      carrier: "unassigned_courier_sandbox",
      methodCode: "standard_atelier",
      label: complimentaryStandard
        ? "Complimentary Atelier Standard Courier (Sandbox Estimate)"
        : "Atelier Standard Courier (Sandbox Estimate)",
      amountUsdCents: complimentaryStandard ? 0 : baseStandard,
      currency: "USD",
      isDevelopmentEstimate: true,
      estimatedBusinessDays: null,
    },
    {
      carrier: "unassigned_courier_sandbox",
      methodCode: "express_air",
      label: "Atelier Express Air (Sandbox Estimate)",
      amountUsdCents: baseStandard + 2500,
      currency: "USD",
      isDevelopmentEstimate: true,
      estimatedBusinessDays: null,
    },
  ];
}
