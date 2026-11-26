import { PRODUCTS } from "./products-data";
import { REGIONS, DEFAULT_REGION } from "./regions-data";
import { Product, Region, Department, Category } from "./types";

export interface FilterOptions {
  department?: Department;
  category?: Category | string;
  size?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: "featured" | "price-asc" | "price-desc" | "newest";
}

export class CommerceService {
  static getProducts(options?: FilterOptions): Product[] {
    let result = [...PRODUCTS];

    if (options?.department) {
      result = result.filter((p) => p.department === options.department);
    }

    if (options?.category && options.category !== "all") {
      result = result.filter((p) => p.category.toLowerCase() === options.category?.toLowerCase());
    }

    if (options?.size) {
      result = result.filter((p) => p.sizes.includes(options.size!));
    }

    if (options?.color) {
      result = result.filter((p) => p.colors.some((c) => c.name.toLowerCase() === options.color?.toLowerCase()));
    }

    if (options?.minPrice !== undefined) {
      result = result.filter((p) => p.basePriceUSD >= options.minPrice!);
    }

    if (options?.maxPrice !== undefined) {
      result = result.filter((p) => p.basePriceUSD <= options.maxPrice!);
    }

    if (options?.sortBy) {
      switch (options.sortBy) {
        case "price-asc":
          result.sort((a, b) => a.basePriceUSD - b.basePriceUSD);
          break;
        case "price-desc":
          result.sort((a, b) => b.basePriceUSD - a.basePriceUSD);
          break;
        case "newest":
          result.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
          break;
        case "featured":
        default:
          result.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
          break;
      }
    }

    return result;
  }

  static getProductBySlug(slug: string): Product | undefined {
    return PRODUCTS.find((p) => p.slug === slug);
  }

  static getProductsByDepartment(department: Department): Product[] {
    return PRODUCTS.filter((p) => p.department === department);
  }

  static getFeaturedProducts(): Product[] {
    return PRODUCTS.filter((p) => p.isFeatured).slice(0, 8);
  }

  static getNewArrivals(): Product[] {
    return PRODUCTS.filter((p) => p.isNewArrival).slice(0, 8);
  }

  static getBestsellers(): Product[] {
    return PRODUCTS.filter((p) => p.isBestseller).slice(0, 8);
  }

  static getRelatedProducts(product: Product, limit = 4): Product[] {
    return PRODUCTS.filter((p) => p.id !== product.id && (p.department === product.department || p.category === product.category)).slice(0, limit);
  }

  static search(query: string): Product[] {
    if (!query || query.trim().length === 0) return [];
    const q = query.toLowerCase().trim();
    return PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
    ).slice(0, 12);
  }

  static getRegions(): Region[] {
    return REGIONS;
  }

  static getRegionByCode(code: string): Region {
    return REGIONS.find((r) => r.code === code) || DEFAULT_REGION;
  }

  /**
   * Deterministic price calculation and formatting
   * basePriceUSD is integer cents (e.g. 68000 = $680.00)
   */
  static formatPrice(basePriceUSD: number, region: Region = DEFAULT_REGION): string {
    const converted = (basePriceUSD / 100) * region.exchangeRateFromUSD;

    if (region.currency === "JPY") {
      // JPY has no minor decimals
      return `${region.symbol}${Math.round(converted).toLocaleString("ja-JP")}`;
    }

    return `${region.symbol}${converted.toLocaleString(region.locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  static calculateRegionalAmount(basePriceUSD: number, region: Region = DEFAULT_REGION): number {
    return (basePriceUSD / 100) * region.exchangeRateFromUSD;
  }
}
