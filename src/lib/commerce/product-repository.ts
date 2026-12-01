import { dbQuery } from "@/lib/db/pool";
import { cacheGetJson, cacheSetJson } from "@/lib/cache/redis";
import { PRODUCTS } from "./products-data";
import { COMMON_TYPOS, CLOTHING_SYNONYMS, levenshteinDistance, type FilterOptions } from "./commerce-service";
import type { Category, Department, Product, ProductVariant } from "./types";

/**
 * ============================================================================
 * ZEQUEE — AUTHORITATIVE POSTGRESQL PRODUCT REPOSITORY
 * Queries commerce.product, product_color, product_image, product_variant,
 * and inventory_level with optional Redis caching.
 * Never silently returns mock catalogue data on database errors.
 * ============================================================================
 */

export interface PaginatedProductsResult {
  products: Product[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface ProductRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  department_id: Department;
  category_id: Category;
  collection_name: string;
  material: string;
  care_instructions: string;
  base_price_usd: number;
  sizes: string[];
  has_3d_model: boolean;
  model_3d_type: "coat" | "dress" | "shirt" | "knit" | null;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_featured: boolean;
}

interface ColorRow {
  product_id: string;
  name: string;
  hex: string;
}

interface ImageRow {
  product_id: string;
  url: string;
}

interface VariantRow {
  id: string;
  product_id: string;
  sku: string;
  title: string;
  size: string;
  color_name: string;
  color_hex: string;
  stocked_quantity: number;
  reserved_quantity: number;
}

function isExplicitDevMockMode(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ZEQUEE_USE_MOCK_CATALOG === "true";
}

async function hydrateProducts(productRows: ProductRow[]): Promise<Product[]> {
  if (productRows.length === 0) return [];
  const productIds = productRows.map((p) => p.id);

  const [colorsRes, imagesRes, variantsRes] = await Promise.all([
    dbQuery<ColorRow>(
      `SELECT product_id, name, hex
       FROM commerce.product_color
       WHERE product_id = ANY($1::text[])
       ORDER BY sort_order ASC;`,
      [productIds]
    ),
    dbQuery<ImageRow>(
      `SELECT product_id, url
       FROM commerce.product_image
       WHERE product_id = ANY($1::text[])
       ORDER BY sort_order ASC;`,
      [productIds]
    ),
    dbQuery<VariantRow>(
      `SELECT v.id, v.product_id, v.sku, v.title, v.size, v.color_name, v.color_hex,
              COALESCE(il.stocked_quantity, 0) AS stocked_quantity,
              COALESCE(il.reserved_quantity, 0) AS reserved_quantity
       FROM commerce.product_variant v
       LEFT JOIN commerce.inventory_level il ON il.variant_id = v.id
       WHERE v.product_id = ANY($1::text[])
       ORDER BY v.id ASC;`,
      [productIds]
    ),
  ]);

  const colorsByPid = new Map<string, { name: string; hex: string }[]>();
  for (const c of colorsRes.rows) {
    const arr = colorsByPid.get(c.product_id) ?? [];
    arr.push({ name: c.name, hex: c.hex });
    colorsByPid.set(c.product_id, arr);
  }

  const imagesByPid = new Map<string, string[]>();
  for (const img of imagesRes.rows) {
    const arr = imagesByPid.get(img.product_id) ?? [];
    arr.push(img.url);
    imagesByPid.set(img.product_id, arr);
  }

  const variantsByPid = new Map<string, ProductVariant[]>();
  for (const v of variantsRes.rows) {
    const available = Math.max(0, Number(v.stocked_quantity) - Number(v.reserved_quantity));
    const arr = variantsByPid.get(v.product_id) ?? [];
    arr.push({
      id: v.id,
      sku: v.sku,
      title: v.title,
      size: v.size,
      colorName: v.color_name,
      colorHex: v.color_hex,
      inStock: available > 0,
      inventoryQuantity: available,
    });
    variantsByPid.set(v.product_id, arr);
  }

  return productRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    department: row.department_id,
    category: row.category_id,
    collection: row.collection_name,
    material: row.material,
    careInstructions: row.care_instructions,
    basePriceUSD: Number(row.base_price_usd),
    images: imagesByPid.get(row.id) ?? [],
    colors: colorsByPid.get(row.id) ?? [],
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    variants: variantsByPid.get(row.id) ?? [],
    has3DModel: row.has_3d_model,
    model3DType: row.model_3d_type ?? undefined,
    isNewArrival: row.is_new_arrival,
    isBestseller: row.is_bestseller,
    isFeatured: row.is_featured,
  }));
}

export class ProductRepository {
  static async listProducts(
    options: FilterOptions & { collection?: string; page?: number; limit?: number } = {}
  ): Promise<PaginatedProductsResult> {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 16));

    if (isExplicitDevMockMode()) {
      const filtered = PRODUCTS.filter((p) => {
        if (options.department && p.department !== options.department) return false;
        if (options.category && options.category !== "all" && p.category !== options.category) return false;
        return true;
      });
      const start = (page - 1) * limit;
      return {
        products: filtered.slice(start, start + limit),
        pagination: {
          total: filtered.length,
          page,
          limit,
          totalPages: Math.ceil(filtered.length / limit),
        },
      };
    }

    const cacheKey = `zequee:products:${JSON.stringify({ ...options, page, limit })}`;
    const cached = await cacheGetJson<PaginatedProductsResult>(cacheKey);
    if (cached) return cached;

    const conditions: string[] = [`p.status = 'published'`];
    const params: unknown[] = [];

    if (options.department) {
      params.push(options.department);
      conditions.push(`p.department_id = $${params.length}`);
    }
    if (options.category && options.category !== "all") {
      params.push(options.category.toLowerCase());
      conditions.push(`LOWER(p.category_id) = $${params.length}`);
    }
    if (options.collection && options.collection !== "all") {
      params.push(options.collection.toLowerCase());
      conditions.push(`(LOWER(col.slug) = $${params.length} OR LOWER(col.name) = $${params.length})`);
    }
    if (options.size && options.size !== "all") {
      params.push(options.size);
      conditions.push(
        `EXISTS (SELECT 1 FROM commerce.product_variant pv WHERE pv.product_id = p.id AND pv.size = $${params.length})`
      );
    }
    if (options.color && options.color !== "all") {
      params.push(options.color.toLowerCase());
      conditions.push(
        `EXISTS (SELECT 1 FROM commerce.product_color pc WHERE pc.product_id = p.id AND LOWER(pc.name) = $${params.length})`
      );
    }
    if (options.minPrice !== undefined) {
      params.push(options.minPrice);
      conditions.push(`p.base_price_usd >= $${params.length}`);
    }
    if (options.maxPrice !== undefined) {
      params.push(options.maxPrice);
      conditions.push(`p.base_price_usd <= $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    let orderClause = `ORDER BY p.sort_order ASC, p.id ASC`;
    switch (options.sortBy) {
      case "price-asc":
        orderClause = `ORDER BY p.base_price_usd ASC, p.sort_order ASC`;
        break;
      case "price-desc":
        orderClause = `ORDER BY p.base_price_usd DESC, p.sort_order ASC`;
        break;
      case "newest":
        orderClause = `ORDER BY p.is_new_arrival DESC, p.sort_order ASC`;
        break;
      case "featured":
        orderClause = `ORDER BY p.is_featured DESC, p.sort_order ASC`;
        break;
      default:
        orderClause = `ORDER BY p.sort_order ASC, p.id ASC`;
        break;
    }

    const countRes = await dbQuery<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM commerce.product p
       JOIN commerce.collection col ON col.id = p.collection_id
       ${whereClause};`,
      params
    );
    const total = Number(countRes.rows[0]?.total ?? "0");

    const offset = (page - 1) * limit;
    const pagedParams = [...params, limit, offset];

    const rowsRes = await dbQuery<ProductRow>(
      `SELECT p.id, p.slug, p.title, p.subtitle, p.description,
              p.department_id, p.category_id, col.name AS collection_name,
              p.material, p.care_instructions, p.base_price_usd, p.sizes,
              p.has_3d_model, p.model_3d_type,
              p.is_new_arrival, p.is_bestseller, p.is_featured
       FROM commerce.product p
       JOIN commerce.collection col ON col.id = p.collection_id
       ${whereClause}
       ${orderClause}
       LIMIT $${pagedParams.length - 1} OFFSET $${pagedParams.length};`,
      pagedParams
    );

    const products = await hydrateProducts(rowsRes.rows);
    const result: PaginatedProductsResult = {
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    const ttl = Number(process.env.REDIS_TTL_CATALOG_SECONDS || 300);
    await cacheSetJson(cacheKey, result, ttl);

    return result;
  }

  static async getProductBySlug(slug: string): Promise<Product | null> {
    const cleanSlug = slug.toLowerCase().trim();
    if (!cleanSlug) return null;

    if (isExplicitDevMockMode()) {
      return PRODUCTS.find((p) => p.slug === cleanSlug) ?? null;
    }

    const cacheKey = `zequee:product:${cleanSlug}`;
    const cached = await cacheGetJson<Product>(cacheKey);
    if (cached) return cached;

    const rowsRes = await dbQuery<ProductRow>(
      `SELECT p.id, p.slug, p.title, p.subtitle, p.description,
              p.department_id, p.category_id, col.name AS collection_name,
              p.material, p.care_instructions, p.base_price_usd, p.sizes,
              p.has_3d_model, p.model_3d_type,
              p.is_new_arrival, p.is_bestseller, p.is_featured
       FROM commerce.product p
       JOIN commerce.collection col ON col.id = p.collection_id
       WHERE p.slug = $1 AND p.status = 'published'
       LIMIT 1;`,
      [cleanSlug]
    );

    if (rowsRes.rows.length === 0) return null;
    const hydrated = await hydrateProducts(rowsRes.rows);
    const product = hydrated[0] ?? null;

    if (product) {
      const ttl = Number(process.env.REDIS_TTL_CATALOG_SECONDS || 600);
      await cacheSetJson(cacheKey, product, ttl);
    }

    return product;
  }

  static async searchProducts(rawQuery: string): Promise<Product[]> {
    const normalized = rawQuery.toLowerCase().trim().replace(/\s+/g, " ");
    if (!normalized) return [];

    const cacheKey = `zequee:search:${normalized}`;
    const cached = await cacheGetJson<Product[]>(cacheKey);
    if (cached) return cached;

    const { products: allProducts } = await this.listProducts({ page: 1, limit: 100 });
    const words = normalized.split(" ").filter(Boolean);
    const searchTokens = new Set<string>();

    for (const w of words) {
      searchTokens.add(w);
      const candidates = [w];
      if (COMMON_TYPOS[w]) {
        const corrected = COMMON_TYPOS[w];
        searchTokens.add(corrected);
        candidates.push(corrected);
      }
      for (const cand of candidates) {
        if (CLOTHING_SYNONYMS[cand]) {
          for (const syn of CLOTHING_SYNONYMS[cand]) {
            searchTokens.add(syn);
          }
        }
      }
    }

    const scored: { product: Product; score: number }[] = [];
    const tokensArray = Array.from(searchTokens);

    for (const p of allProducts) {
      const titleLower = p.title.toLowerCase();
      const subtitleLower = p.subtitle.toLowerCase();
      const catLower = p.category.toLowerCase();
      const deptLower = p.department.toLowerCase();
      const matLower = p.material.toLowerCase();
      const descLower = p.description.toLowerCase();
      const colorNames = p.colors.map((c) => c.name.toLowerCase());

      let score = 0;
      if (titleLower.includes(normalized)) score += 10;
      if (subtitleLower.includes(normalized)) score += 6;
      if (catLower.includes(normalized)) score += 5;

      for (const token of tokensArray) {
        if (titleLower.includes(token)) score += 4;
        if (subtitleLower.includes(token)) score += 3;
        if (catLower.includes(token)) score += 3;
        if (deptLower === token) score += 3;
        if (matLower.includes(token)) score += 2;
        if (descLower.includes(token)) score += 1;
        if (colorNames.some((c) => c.includes(token))) score += 2;
      }

      if (score === 0 && words.length === 1) {
        const queryWord = words[0];
        const titleWords = titleLower.split(/\s+/);
        const maxDist = queryWord.length > 4 ? 2 : 1;
        for (const tw of titleWords) {
          if (Math.abs(tw.length - queryWord.length) <= maxDist) {
            if (levenshteinDistance(queryWord, tw) <= maxDist) {
              score += 2;
              break;
            }
          }
        }
      }

      if (score > 0) {
        scored.push({ product: p, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const results = scored.map((s) => s.product).slice(0, 16);

    const ttl = Number(process.env.REDIS_TTL_SEARCH_SECONDS || 120);
    await cacheSetJson(cacheKey, results, ttl);
    return results;
  }
}
