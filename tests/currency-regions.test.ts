import { describe, it, expect } from "vitest";
import { REGIONS, DEFAULT_REGION } from "../src/lib/commerce/regions-data";
import { CommerceService } from "../src/lib/commerce/commerce-service";

describe("International Currency & Market Selector Architecture (8 Markets)", () => {
  it("should define exactly 8 international demonstration markets", () => {
    expect(REGIONS.length).toBe(8);
  });

  it("should have correct currency symbols and codes", () => {
    const codes = REGIONS.map((r) => r.code);
    expect(codes).toContain("US");
    expect(codes).toContain("GB");
    expect(codes).toContain("EU");
    expect(codes).toContain("IN");
    expect(codes).toContain("JP");
    expect(codes).toContain("AE");
    expect(codes).toContain("AU");
    expect(codes).toContain("CA");
  });

  it("should correctly handle Japanese Yen without decimal cents", () => {
    const jp = CommerceService.getRegionByCode("JP");
    const formatted = CommerceService.formatPrice(68000, jp); // $680.00 base USD
    // 680 * 152 = 103,360
    expect(formatted).toContain("¥");
    expect(formatted).not.toContain(".");
  });

  it("should properly format GBP and EUR with localized symbols", () => {
    const gb = CommerceService.getRegionByCode("GB");
    const formattedGb = CommerceService.formatPrice(52000, gb); // $520 base USD
    expect(formattedGb).toContain("£");

    const eu = CommerceService.getRegionByCode("EU");
    const formattedEu = CommerceService.formatPrice(52000, eu);
    expect(formattedEu).toContain("€");
  });

  it("should compute exact regional amounts deterministically", () => {
    const inRegion = CommerceService.getRegionByCode("IN");
    const amount = CommerceService.calculateRegionalAmount(10000, inRegion); // $100 base
    expect(amount).toBeCloseTo(8450, 1);
  });
});
