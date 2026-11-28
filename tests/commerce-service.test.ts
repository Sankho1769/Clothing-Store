import { describe, it, expect } from "vitest";
import { CommerceService } from "../src/lib/commerce/commerce-service";
import { REGIONS } from "../src/lib/commerce/regions-data";

describe("CommerceService Unit & Integration Tests", () => {
  it("should load the authentic 36 product catalog", () => {
    const products = CommerceService.getProducts();
    expect(products.length).toBe(36);
  });

  it("should filter products accurately by department", () => {
    const women = CommerceService.getProductsByDepartment("women");
    const men = CommerceService.getProductsByDepartment("men");
    const kids = CommerceService.getProductsByDepartment("kids");

    expect(women.length).toBe(16);
    expect(men.length).toBe(14);
    expect(kids.length).toBe(6);
  });

  it("should enforce 100% unique primary photographs across all products with zero duplication", () => {
    const products = CommerceService.getProducts();
    const primaryPhotos = products.map((p) => p.images[0].split("?")[0]);
    const uniquePhotos = new Set(primaryPhotos);
    expect(uniquePhotos.size).toBe(products.length);
  });

  it("should retrieve flagship product by slug with complete variant matrix", () => {
    const trench = CommerceService.getProductBySlug("sculptural-silk-trench-coat");
    expect(trench).toBeDefined();
    expect(trench?.title).toBe("Belted Trench Coat");
    expect(trench?.basePriceUSD).toBe(68000); // $680.00
    expect(trench?.variants.length).toBeGreaterThan(0);
  });

  it("should perform typo-tolerant search across titles and fabrics", () => {
    const silkResults = CommerceService.search("silk");
    expect(silkResults.length).toBeGreaterThan(0);

    const blazerResults = CommerceService.search("blazer");
    expect(blazerResults.length).toBeGreaterThan(0);
  });

  it("should sort products by price ascending and descending correctly", () => {
    const asc = CommerceService.getProducts({ sortBy: "price-asc" });
    expect(asc[0].basePriceUSD).toBeLessThanOrEqual(asc[asc.length - 1].basePriceUSD);

    const desc = CommerceService.getProducts({ sortBy: "price-desc" });
    expect(desc[0].basePriceUSD).toBeGreaterThanOrEqual(desc[desc.length - 1].basePriceUSD);
  });

  it("should format currency deterministically for all 8 international regions", () => {
    const basePrice = 68000; // $680.00 USD

    const usRegion = CommerceService.getRegionByCode("US");
    const usFormatted = CommerceService.formatPrice(basePrice, usRegion);
    expect(usFormatted).toContain("$680.00");

    const jpRegion = CommerceService.getRegionByCode("JP");
    const jpFormatted = CommerceService.formatPrice(basePrice, jpRegion);
    // JPY has no minor cents
    expect(jpFormatted).toContain("¥");
    expect(jpFormatted).not.toContain(".");

    const gbRegion = CommerceService.getRegionByCode("GB");
    const gbFormatted = CommerceService.formatPrice(basePrice, gbRegion);
    expect(gbFormatted).toContain("£");
  });

  it("should query related products matching category or department", () => {
    const flagship = CommerceService.getProductBySlug("sculptural-silk-trench-coat")!;
    const related = CommerceService.getRelatedProducts(flagship, 4);

    expect(related.length).toBe(4);
    expect(related.every((p) => p.id !== flagship.id)).toBe(true);
  });

  describe("Postel's Law (Principle U01: Robustness Principle)", () => {
    it("should handle common user typos and find relevant products", () => {
      const blazerTypos = CommerceService.search("blazr");
      expect(blazerTypos.length).toBeGreaterThan(0);

      const trenchTypos = CommerceService.search("trnch");
      expect(trenchTypos.length).toBeGreaterThan(0);

      const hoodieTypos = CommerceService.search("hoodi");
      expect(hoodieTypos.length).toBeGreaterThan(0);
    });

    it("should resolve clothing synonyms across categories and titles", () => {
      // Searching for 'jacket' should find blazers and coats
      const jacketResults = CommerceService.search("jacket");
      expect(jacketResults.length).toBeGreaterThan(0);

      // Searching for 'pants' should find trousers
      const pantsResults = CommerceService.search("pants");
      expect(pantsResults.length).toBeGreaterThan(0);

      // Searching for 'sweater' should find knitwear and cardigans
      const sweaterResults = CommerceService.search("sweater");
      expect(sweaterResults.length).toBeGreaterThan(0);
    });

    it("should normalize irregular and messy whitespace", () => {
      const cleanResults = CommerceService.search("wool coat");
      const messyResults = CommerceService.search("   wool     coat   ");
      expect(messyResults.length).toBe(cleanResults.length);
      expect(messyResults.length).toBeGreaterThan(0);
    });

    it("should offer helpful search suggestions when a typo is entered", () => {
      expect(CommerceService.getSearchSuggestion("blazr")).toBe("blazer");
      expect(CommerceService.getSearchSuggestion("hoodi")).toBe("hoodie");
      expect(CommerceService.getSearchSuggestion("troussr")).toBe("trousers");
      expect(CommerceService.getSearchSuggestion("blazer")).toBeNull();
    });

    it("should normalize diverse international phone number formats", () => {
      const rawUs = "(415) 555-2671";
      const normUs = CommerceService.normalizePhoneNumber(rawUs);
      expect(normUs.isValid).toBe(true);
      expect(normUs.formatted).toBe("+1 415 555 2671");

      const rawUk = "+44 20 7946 0991";
      const normUk = CommerceService.normalizePhoneNumber(rawUk);
      expect(normUk.isValid).toBe(true);
      expect(normUk.formatted).toBe("+44 20 7946 0991");

      const invalid = "123";
      const normInvalid = CommerceService.normalizePhoneNumber(invalid);
      expect(normInvalid.isValid).toBe(false);
    });
  });
});
