import { dbQuery } from "@/lib/db/pool";
import { cacheGetJson, cacheSetJson, coalesceInFlight } from "@/lib/cache/redis";
import { PRODUCTS } from "./products-data";
import { COMMON_TYPOS, CLOTHING_SYNONYMS, levenshteinDistance, type FilterOptions } from "./commerce-service";
import type { Category, Department, Product, ProductVariant } from "./types";

/**
 * ============================================================================
 * ZEQUEE — OPTIMIZED POSTGRESQL PRODUCT REPOSITORY
 * - Single-query CTE + JSON aggregation (cuts 5 round-trips to 1 SQL query)
 * - Compact search DTO pushdown (avoids hydrating all 450+ variants on search)
 * - Single-flight request coalescing + jittered Redis caching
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

interface AggregatedProductRow {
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
  total_count: string;
  colors_json: { name: string; hex: string }[];
  images_json: string[];
  variants_json: Array<{
    id: string;
    sku: string;
    title: string;
    size: string;
    colorName: string;
    colorHex: string;
    stockedQuantity: number;
    reservedQuantity: number;
  }>;
}

interface SearchCandidateRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  department_id: Department;
  category_id: Category;
  collection_name: string;
  material: string;
  base_price_usd: number;
  sizes: string[];
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_featured: boolean;
  primary_image: string | null;
  colors_json: { name: string; hex: string }[];
}

function isExplicitDevMockMode(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.ZEQUEE_USE_MOCK_CATALOG === "true";
}

function mapAggregatedRowToProduct(row: AggregatedProductRow, summary = false): Product {
  const variants: ProductVariant[] = summary
    ? []
    : (row.variants_json || []).map((v) => {
        const available = Math.max(0, Number(v.stockedQuantity) - Number(v.reservedQuantity));
        return {
          id: v.id,
          sku: v.sku,
          title: v.title,
          size: v.size,
          colorName: v.colorName,
          colorHex: v.colorHex,
          inStock: available > 0,
          inventoryQuantity: available,
        };
      });

  const images = Array.isArray(row.images_json) ? row.images_json : [];

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    description: summary ? "" : row.description,
    department: row.department_id,
    category: row.category_id,
    collection: row.collection_name,
    material: row.material,
    careInstructions: summary ? "" : row.care_instructions,
    basePriceUSD: Number(row.base_price_usd),
    images: summary ? images.slice(0, 1) : images,
    colors: Array.isArray(row.colors_json) ? row.colors_json : [],
    sizes: Array.isArray(row.sizes) ? row.sizes : [],
    variants,
    has3DModel: row.has_3d_model,
    model3DType: row.model_3d_type ?? undefined,
    isNewArrival: row.is_new_arrival,
    isBestseller: row.is_bestseller,
    isFeatured: row.is_featured,
  };
}

export class ProductRepository {
  static async listProducts(
    options: FilterOptions & { collection?: string; page?: number; limit?: number; summary?: boolean } = {}
  ): Promise<PaginatedProductsResult> {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 16));
    const summary = Boolean(options.summary);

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

    const cacheKey = `zequee:products:${JSON.stringify({ ...options, page, limit, summary })}`;
    const cached = await cacheGetJson<PaginatedProductsResult>(cacheKey);
    if (cached) return cached;

    return coalesceInFlight(cacheKey, async () => {
      const rechecked = await cacheGetJson<PaginatedProductsResult>(cacheKey);
      if (rechecked) return rechecked;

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

      const offset = (page - 1) * limit;
      const pagedParams = [...params, limit, offset];

      const variantLateral = summary
        ? `'[]'::json AS variants_json`
        : `COALESCE((
             SELECT json_agg(
               json_build_object(
                 'id', pv.id,
                 'sku', pv.sku,
                 'title', pv.title,
                 'size', pv.size,
                 'colorName', pv.color_name,
                 'colorHex', pv.color_hex,
                 'stockedQuantity', COALESCE(il.stocked_quantity, 0),
                 'reservedQuantity', COALESCE(il.reserved_quantity, 0)
               )
               ORDER BY pv.id ASC
             )
             FROM commerce.product_variant pv
             LEFT JOIN commerce.inventory_level il ON il.variant_id = pv.id
             WHERE pv.product_id = f.id
           ), '[]'::json) AS variants_json`;

      const rowsRes = await dbQuery<AggregatedProductRow>(
        `WITH filtered AS (
           SELECT p.id, p.slug, p.title, p.subtitle, p.description,
                  p.department_id, p.category_id, col.name AS collection_name,
                  p.material, p.care_instructions, p.base_price_usd, p.sizes,
                  p.has_3d_model, p.model_3d_type,
                  p.is_new_arrival, p.is_bestseller, p.is_featured, p.sort_order,
                  COUNT(*) OVER()::text AS total_count
           FROM commerce.product p
           JOIN commerce.collection col ON col.id = p.collection_id
           ${whereClause}
           ${orderClause}
           LIMIT $${pagedParams.length - 1} OFFSET $${pagedParams.length}
         )
         SELECT f.*,
                COALESCE((
                  SELECT json_agg(json_build_object('name', pc.name, 'hex', pc.hex) ORDER BY pc.sort_order ASC)
                  FROM commerce.product_color pc WHERE pc.product_id = f.id
                ), '[]'::json) AS colors_json,
                COALESCE((
                  SELECT json_agg(pi.url ORDER BY pi.sort_order ASC)
                  FROM commerce.product_image pi WHERE pi.product_id = f.id
                ), '[]'::json) AS images_json,
                ${variantLateral}
         FROM filtered f
         ORDER BY f.sort_order ASC, f.id ASC;`,
        pagedParams
      );

      let total = Number(rowsRes.rows[0]?.total_count ?? "0");
      if (rowsRes.rows.length === 0 && offset > 0) {
        const countRes = await dbQuery<{ total: string }>(
          `SELECT COUNT(*)::text AS total
           FROM commerce.product p
           JOIN commerce.collection col ON col.id = p.collection_id
           ${whereClause};`,
          params
        );
        total = Number(countRes.rows[0]?.total ?? "0");
      }

      const products = rowsRes.rows.map((r) => mapAggregatedRowToProduct(r, summary));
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
    });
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

    return coalesceInFlight(cacheKey, async () => {
      const rowsRes = await dbQuery<AggregatedProductRow>(
        `SELECT p.id, p.slug, p.title, p.subtitle, p.description,
                p.department_id, p.category_id, col.name AS collection_name,
                p.material, p.care_instructions, p.base_price_usd, p.sizes,
                p.has_3d_model, p.model_3d_type,
                p.is_new_arrival, p.is_bestseller, p.is_featured,
                '1'::text AS total_count,
                COALESCE((
                  SELECT json_agg(json_build_object('name', pc.name, 'hex', pc.hex) ORDER BY pc.sort_order ASC)
                  FROM commerce.product_color pc WHERE pc.product_id = p.id
                ), '[]'::json) AS colors_json,
                COALESCE((
                  SELECT json_agg(pi.url ORDER BY pi.sort_order ASC)
                  FROM commerce.product_image pi WHERE pi.product_id = p.id
                ), '[]'::json) AS images_json,
                COALESCE((
                  SELECT json_agg(
                    json_build_object(
                      'id', pv.id,
                      'sku', pv.sku,
                      'title', pv.title,
                      'size', pv.size,
                      'colorName', pv.color_name,
                      'colorHex', pv.color_hex,
                      'stockedQuantity', COALESCE(il.stocked_quantity, 0),
                      'reservedQuantity', COALESCE(il.reserved_quantity, 0)
                    )
                    ORDER BY pv.id ASC
                  )
                  FROM commerce.product_variant pv
                  LEFT JOIN commerce.inventory_level il ON il.variant_id = pv.id
                  WHERE pv.product_id = p.id
                ), '[]'::json) AS variants_json
         FROM commerce.product p
         JOIN commerce.collection col ON col.id = p.collection_id
         WHERE p.slug = $1 AND p.status = 'published'
         LIMIT 1;`,
        [cleanSlug]
      );

      if (rowsRes.rows.length === 0) return null;
      const product = mapAggregatedRowToProduct(rowsRes.rows[0], false);

      const ttl = Number(process.env.REDIS_TTL_CATALOG_SECONDS || 600);
      await cacheSetJson(cacheKey, product, ttl);
      return product;
    });
  }

  /**
   * Compact single-query PostgreSQL search without full variant-table hydration.
   */
  static async searchProducts(rawQuery: string): Promise<Product[]> {
    const normalized = rawQuery.toLowerCase().trim().replace(/\s+/g, " ");
    if (!normalized) return [];

    const cacheKey = `zequee:search:${normalized}`;
    const cached = await cacheGetJson<Product[]>(cacheKey);
    if (cached) return cached;

    return coalesceInFlight(cacheKey, async () => {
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

      const tokensArray = Array.from(searchTokens);
      const likePatterns = tokensArray.map((t) => `%${t}%`);

      // For very short single-word queries, allow Levenshtein fuzzy pass over compact candidate titles
      const candidatesRes = await dbQuery<SearchCandidateRow>(
        `SELECT p.id, p.slug, p.title, p.subtitle, p.description,
                p.department_id, p.category_id, col.name AS collection_name,
                p.material, p.base_price_usd, p.sizes,
                p.is_new_arrival, p.is_bestseller, p.is_featured,
                (
                  SELECT pi.url FROM commerce.product_image pi
                  WHERE pi.product_id = p.id ORDER BY pi.sort_order ASC LIMIT 1
                ) AS primary_image,
                COALESCE((
                  SELECT json_agg(json_build_object('name', pc.name, 'hex', pc.hex) ORDER BY pc.sort_order ASC)
                  FROM commerce.product_color pc WHERE pc.product_id = p.id
                ), '[]'::json) AS colors_json
         FROM commerce.product p
         JOIN commerce.collection col ON col.id = p.collection_id
         WHERE p.status = 'published'
           AND (
             LOWER(p.title) LIKE ANY($1::text[])
             OR LOWER(p.subtitle) LIKE ANY($1::text[])
             OR LOWER(p.category_id) LIKE ANY($1::text[])
             OR LOWER(p.department_id) = ANY($2::text[])
             OR LOWER(p.material) LIKE ANY($1::text[])
             OR LOWER(p.description) LIKE ANY($1::text[])
             OR $3::boolean = TRUE
           )
         ORDER BY p.sort_order ASC;`,
        [likePatterns, tokensArray, words.length === 1 && words[0].length >= 3]
      );

      const scored: { product: Product; score: number }[] = [];
      for (const row of candidatesRes.rows) {
        const titleLower = row.title.toLowerCase();
        const subtitleLower = row.subtitle.toLowerCase();
        const catLower = row.category_id.toLowerCase();
        const deptLower = row.department_id.toLowerCase();
        const matLower = row.material.toLowerCase();
        const descLower = row.description.toLowerCase();
        const colors = Array.isArray(row.colors_json) ? row.colors_json : [];
        const colorNames = colors.map((c) => c.name.toLowerCase());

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
          scored.push({
            score,
            product: {
              id: row.id,
              slug: row.slug,
              title: row.title,
              subtitle: row.subtitle,
              description: "",
              department: row.department_id,
              category: row.category_id,
              collection: row.collection_name,
              material: row.material,
              careInstructions: "",
              basePriceUSD: Number(row.base_price_usd),
              images: row.primary_image ? [row.primary_image] : [],
              colors,
              sizes: Array.isArray(row.sizes) ? row.sizes : [],
              variants: [],
              isNewArrival: row.is_new_arrival,
              isBestseller: row.is_bestseller,
              isFeatured: row.is_featured,
            },
          });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      const results = scored.map((s) => s.product).slice(0, 16);

      const ttl = Number(process.env.REDIS_TTL_SEARCH_SECONDS || 120);
      await cacheSetJson(cacheKey, results, ttl);
      return results;
    });
  }
}
