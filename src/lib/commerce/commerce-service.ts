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

/**
 * Principle 01: Postel's Law (Robustness Principle)
 * Clothing search synonyms, typo dictionaries, and input normalization
 */
export const CLOTHING_SYNONYMS: Record<string, string[]> = {
  blazer: ["jacket", "tailoring", "suit", "blazers", "coat"],
  jacket: ["blazer", "outerwear", "coat", "jackets"],
  trench: ["coat", "outerwear", "trenchcoat", "overcoat"],
  coat: ["trench", "outerwear", "jacket", "overcoat"],
  suit: ["tailoring", "formal", "blazer", "trousers"],
  formal: ["suit", "tailoring", "trousers", "blazer"],
  trouser: ["trousers", "pants", "pant", "slacks", "tailoring"],
  trousers: ["trouser", "pants", "pant", "slacks", "tailoring"],
  pant: ["pants", "trousers", "slacks"],
  pants: ["pant", "trousers", "slacks"],
  dress: ["gown", "dresses", "maxi", "midi", "evening"],
  gown: ["dress", "eveningwear", "couture", "silk"],
  hoodie: ["sweatshirt", "pullover", "hoodies", "streetwear", "knitwear", "outerwear", "tops"],
  sweatshirt: ["hoodie", "pullover", "knitwear", "tops", "outerwear"],
  sweater: ["knitwear", "pullover", "cardigan", "knit"],
  knitwear: ["sweater", "pullover", "cardigan"],
  shirt: ["blouse", "poplin", "shirts", "top"],
  tee: ["t-shirt", "tshirt", "top"],
  tshirt: ["t-shirt", "tee", "top"],
  kids: ["junior", "children", "youth", "playwear"],
  junior: ["kids", "children", "playwear"],
  silk: ["mulberry", "crepe", "satin", "chiffon"],
  wool: ["virgin wool", "gabardine", "twill"],
  denim: ["jeans", "cotton", "relaxed"],
};

export const COMMON_TYPOS: Record<string, string> = {
  blazr: "blazer",
  balzer: "blazer",
  blezer: "blazer",
  trnch: "trench",
  trenc: "trench",
  trensh: "trench",
  jackt: "jacket",
  jaket: "jacket",
  dres: "dress",
  dresse: "dress",
  drss: "dress",
  hoodi: "hoodie",
  hoddie: "hoodie",
  hudi: "hoodie",
  trouser: "trousers",
  troussr: "trousers",
  trauser: "trousers",
  pents: "pants",
  pant: "pants",
  shrt: "shirt",
  sweatr: "sweater",
  sweter: "sweater",
  wooll: "wool",
  cashemere: "cashmere",
  silkk: "silk",
};

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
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

  /**
   * Principle 01: Postel's Law — Typo-tolerant, synonym-expanding, whitespace-normalized search
   */
  static search(query: string): Product[] {
    if (!query || query.trim().length === 0) return [];

    // Normalize whitespace & casing
    const normalized = query.toLowerCase().trim().replace(/\s+/g, " ");
    const words = normalized.split(" ").filter(Boolean);

    // Collect query tokens, typo corrections, and synonyms
    const searchTokens = new Set<string>();

    for (const w of words) {
      searchTokens.add(w);
      const candidates = [w];

      // Check common typos
      if (COMMON_TYPOS[w]) {
        const corrected = COMMON_TYPOS[w];
        searchTokens.add(corrected);
        candidates.push(corrected);
      }

      // Check synonyms for token and its corrected form
      for (const cand of candidates) {
        if (CLOTHING_SYNONYMS[cand]) {
          for (const syn of CLOTHING_SYNONYMS[cand]) {
            searchTokens.add(syn);
          }
        }
      }
    }

    // Score and filter products
    const scoredProducts: { product: Product; score: number }[] = [];

    for (const p of PRODUCTS) {
      const titleLower = p.title.toLowerCase();
      const subtitleLower = p.subtitle.toLowerCase();
      const catLower = p.category.toLowerCase();
      const deptLower = p.department.toLowerCase();
      const matLower = p.material.toLowerCase();
      const descLower = p.description.toLowerCase();
      const colorNames = p.colors.map((c) => c.name.toLowerCase());

      let score = 0;

      // Exact full query match (highest priority)
      if (titleLower.includes(normalized)) score += 10;
      if (subtitleLower.includes(normalized)) score += 6;
      if (catLower.includes(normalized)) score += 5;

      // Token matches
      const tokensArray = Array.from(searchTokens);
      for (const token of tokensArray) {
        if (titleLower.includes(token)) score += 4;
        if (subtitleLower.includes(token)) score += 3;
        if (catLower.includes(token)) score += 3;
        if (deptLower === token) score += 3;
        if (matLower.includes(token)) score += 2;
        if (descLower.includes(token)) score += 1;
        if (colorNames.some((c) => c.includes(token))) score += 2;
      }

      // Fuzzy typo fallback for single terms with Levenshtein <= 2
      if (score === 0 && words.length === 1) {
        const queryWord = words[0];
        const titleWords = titleLower.split(/\s+/);
        const maxDist = queryWord.length > 4 ? 2 : 1;

        for (const tw of titleWords) {
          if (Math.abs(tw.length - queryWord.length) <= maxDist) {
            const dist = levenshteinDistance(queryWord, tw);
            if (dist <= maxDist) {
              score += 2;
              break;
            }
          }
        }
      }

      if (score > 0) {
        scoredProducts.push({ product: p, score });
      }
    }

    // Sort by relevance score descending
    scoredProducts.sort((a, b) => b.score - a.score);
    return scoredProducts.map((sp) => sp.product).slice(0, 16);
  }

  /**
   * Principle 01: Postel's Law — Helpful search suggestion resolver
   */
  static getSearchSuggestion(query: string): string | null {
    if (!query || query.trim().length < 2) return null;
    const normalized = query.toLowerCase().trim().replace(/\s+/g, " ");

    if (COMMON_TYPOS[normalized]) {
      return COMMON_TYPOS[normalized];
    }

    // Check individual words
    const words = normalized.split(" ");
    for (const w of words) {
      if (COMMON_TYPOS[w]) {
        return normalized.replace(w, COMMON_TYPOS[w]);
      }
    }

    return null;
  }

  /**
   * Principle 01: Postel's Law — International phone number normalization
   * Accepts various formats: +1 (555) 234-5678, 07123456789, +44 20 7946 0912
   */
  static normalizePhoneNumber(raw: string): { isValid: boolean; normalized: string; formatted: string } {
    if (!raw) return { isValid: false, normalized: "", formatted: "" };

    const trimmed = raw.trim();
    // Strip non-digit characters except leading plus
    const hasPlus = trimmed.startsWith("+");
    const digitsOnly = trimmed.replace(/\D/g, "");

    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return { isValid: false, normalized: trimmed, formatted: trimmed };
    }

    const normalized = hasPlus
      ? `+${digitsOnly}`
      : digitsOnly.length === 10
      ? `+1${digitsOnly}`
      : digitsOnly;

    // Format for readable presentation
    let formatted = normalized;
    if (normalized.startsWith("+1") && normalized.length === 12) {
      formatted = `+1 ${normalized.slice(2, 5)} ${normalized.slice(5, 8)} ${normalized.slice(8)}`;
    } else if (normalized.startsWith("+44") && normalized.length === 13) {
      formatted = `+44 ${normalized.slice(3, 5)} ${normalized.slice(5, 9)} ${normalized.slice(9)}`;
    }

    return { isValid: true, normalized, formatted };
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

  /**
   * =========================================================================
   * TYPED REMOTE API INTEGRATION METHODS (WITH ABORT TIMEOUT & FALLBACK)
   * =========================================================================
   */

  static async fetchProductsRemote(
    options?: FilterOptions,
    timeoutMs = 5000
  ): Promise<{ products: Product[]; total: number }> {
    const isMock = process.env.NEXT_PUBLIC_USE_MOCK_COMMERCE === "true";
    if (isMock || typeof window === "undefined") {
      const local = CommerceService.getProducts(options);
      return { products: local, total: local.length };
    }

    try {
      const params = new URLSearchParams();
      if (options?.department) params.set("department", options.department);
      if (options?.category && options.category !== "all") params.set("category", options.category);
      if (options?.size && options.size !== "all") params.set("size", options.size);
      if (options?.color && options.color !== "all") params.set("color", options.color);
      if (options?.minPrice !== undefined) params.set("minPrice", String(options.minPrice));
      if (options?.maxPrice !== undefined) params.set("maxPrice", String(options.maxPrice));
      if (options?.sortBy) params.set("sortBy", options.sortBy);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(`/api/products?${params.toString()}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return { products: data.products || [], total: data.pagination?.total || 0 };
    } catch {
      // Graceful fallback to verified in-memory catalogue
      const local = CommerceService.getProducts(options);
      return { products: local, total: local.length };
    }
  }

  static async fetchProductBySlugRemote(slug: string, timeoutMs = 5000): Promise<Product | null> {
    if (!slug) return null;
    const isMock = process.env.NEXT_PUBLIC_USE_MOCK_COMMERCE === "true";
    if (isMock || typeof window === "undefined") {
      return CommerceService.getProductBySlug(slug) || null;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(`/api/products/${encodeURIComponent(slug)}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timeoutId);

      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.product || null;
    } catch {
      return CommerceService.getProductBySlug(slug) || null;
    }
  }
}
