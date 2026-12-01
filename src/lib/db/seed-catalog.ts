import { PRODUCTS } from "@/lib/commerce/products-data";
import { hashPassword } from "@/lib/auth/password";
import type { SqlExecutor } from "./migrations";

/**
 * ============================================================================
 * ZEQUEE — IDEMPOTENT CATALOGUE & DEMONSTRATION DATA SEEDER
 * Migrates all verified product records from products-data.ts into PostgreSQL.
 * Clearly flags seeded rows with is_demo_catalogue / is_sample_inventory = TRUE.
 * ============================================================================
 */

const DEPARTMENT_LABELS: Record<string, { name: string; sortOrder: number }> = {
  women: { name: "Women", sortOrder: 1 },
  men: { name: "Men", sortOrder: 2 },
  kids: { name: "Kids", sortOrder: 3 },
};

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function titleCase(input: string): string {
  return input
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export interface SeedResult {
  departmentsSeeded: number;
  categoriesSeeded: number;
  collectionsSeeded: number;
  productsSeeded: number;
  variantsSeeded: number;
  inventoryLevelsSeeded: number;
  demoCustomerSeeded: boolean;
}

export async function seedCatalog(
  executor: SqlExecutor,
  options: { seedDemoCustomer?: boolean } = {}
): Promise<SeedResult> {
  // 1. Departments
  const deptIds = Array.from(new Set(PRODUCTS.map((p) => p.department)));
  for (const deptId of deptIds) {
    const meta = DEPARTMENT_LABELS[deptId] ?? { name: titleCase(deptId), sortOrder: 99 };
    await executor.query(
      `INSERT INTO commerce.department (id, name, slug, sort_order)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order;`,
      [deptId, meta.name, deptId, meta.sortOrder]
    );
  }

  // 2. Categories
  const categoryIds = Array.from(new Set(PRODUCTS.map((p) => p.category)));
  for (let idx = 0; idx < categoryIds.length; idx++) {
    const catId = categoryIds[idx];
    await executor.query(
      `INSERT INTO commerce.category (id, slug, name, sort_order)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order;`,
      [catId, catId, titleCase(catId), idx + 1]
    );
  }

  // 3. Collections
  const collectionNames = Array.from(new Set(PRODUCTS.map((p) => p.collection)));
  for (const colName of collectionNames) {
    const colId = toSlug(colName);
    await executor.query(
      `INSERT INTO commerce.collection (id, slug, name, description)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;`,
      [colId, colId, colName, `Zequee ${colName} curated edit (demonstration catalogue).`]
    );
  }

  // 4. Products, Colors, Images, Variants & Inventory Levels
  let variantsSeeded = 0;
  let inventoryLevelsSeeded = 0;

  for (let pIdx = 0; pIdx < PRODUCTS.length; pIdx++) {
    const product = PRODUCTS[pIdx];
    const collectionId = toSlug(product.collection);

    await executor.query(
      `INSERT INTO commerce.product (
         id, slug, title, subtitle, description,
         department_id, category_id, collection_id,
         material, care_instructions, base_price_usd, sizes,
         has_3d_model, model_3d_type,
         is_new_arrival, is_bestseller, is_featured,
         is_demo_catalogue, status, sort_order
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8,
         $9, $10, $11, $12::jsonb,
         $13, $14,
         $15, $16, $17,
         TRUE, 'published', $18
       )
       ON CONFLICT (id) DO UPDATE SET
         slug = EXCLUDED.slug,
         title = EXCLUDED.title,
         subtitle = EXCLUDED.subtitle,
         description = EXCLUDED.description,
         department_id = EXCLUDED.department_id,
         category_id = EXCLUDED.category_id,
         collection_id = EXCLUDED.collection_id,
         material = EXCLUDED.material,
         care_instructions = EXCLUDED.care_instructions,
         base_price_usd = EXCLUDED.base_price_usd,
         sizes = EXCLUDED.sizes,
         has_3d_model = EXCLUDED.has_3d_model,
         model_3d_type = EXCLUDED.model_3d_type,
         is_new_arrival = EXCLUDED.is_new_arrival,
         is_bestseller = EXCLUDED.is_bestseller,
         is_featured = EXCLUDED.is_featured,
         is_demo_catalogue = TRUE,
         sort_order = EXCLUDED.sort_order,
         updated_at = NOW();`,
      [
        product.id,
        product.slug,
        product.title,
        product.subtitle,
        product.description,
        product.department,
        product.category,
        collectionId,
        product.material,
        product.careInstructions,
        product.basePriceUSD,
        JSON.stringify(product.sizes),
        Boolean(product.has3DModel),
        product.model3DType ?? null,
        Boolean(product.isNewArrival),
        Boolean(product.isBestseller),
        Boolean(product.isFeatured),
        pIdx + 1,
      ]
    );

    for (let cIdx = 0; cIdx < product.colors.length; cIdx++) {
      const color = product.colors[cIdx];
      await executor.query(
        `INSERT INTO commerce.product_color (product_id, name, hex, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (product_id, name) DO UPDATE SET hex = EXCLUDED.hex, sort_order = EXCLUDED.sort_order;`,
        [product.id, color.name, color.hex, cIdx]
      );
    }

    for (let iIdx = 0; iIdx < product.images.length; iIdx++) {
      const imageUrl = product.images[iIdx];
      await executor.query(
        `INSERT INTO commerce.product_image (product_id, color_name, url, alt_text, sort_order)
         VALUES ($1, NULL, $2, $3, $4)
         ON CONFLICT (product_id, sort_order, url) DO NOTHING;`,
        [product.id, imageUrl, `${product.title} — Angle ${iIdx + 1}`, iIdx]
      );
    }

    for (const variant of product.variants) {
      await executor.query(
        `INSERT INTO commerce.product_variant (
           id, product_id, sku, title, size, color_name, color_hex, is_sample_inventory
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         ON CONFLICT (id) DO UPDATE SET
           sku = EXCLUDED.sku,
           title = EXCLUDED.title,
           size = EXCLUDED.size,
           color_name = EXCLUDED.color_name,
           color_hex = EXCLUDED.color_hex,
           is_sample_inventory = TRUE;`,
        [
          variant.id,
          product.id,
          variant.sku,
          variant.title,
          variant.size,
          variant.colorName,
          variant.colorHex,
        ]
      );
      variantsSeeded++;

      // Do not overwrite live stock balances if inventory row already exists
      const invRes = await executor.query(
        `INSERT INTO commerce.inventory_level (
           variant_id, location_id, stocked_quantity, reserved_quantity, is_sample_inventory
         ) VALUES ($1, 'loc_flagship_london', $2, 0, TRUE)
         ON CONFLICT (variant_id) DO NOTHING;`,
        [variant.id, variant.inventoryQuantity]
      );
      if (invRes.rowCount > 0) {
        inventoryLevelsSeeded++;
      }
    }
  }

  let demoCustomerSeeded = false;
  if (options.seedDemoCustomer) {
    const existing = await executor.query<{ id: string }>(
      `SELECT id FROM commerce.customer WHERE email = $1;`,
      ["elena@fashionatelier.com"]
    );
    if (existing.rows.length === 0) {
      const passwordHash = await hashPassword("Password123!");
      await executor.query(
        `INSERT INTO commerce.customer (
           id, email, password_hash, first_name, last_name, tier, is_verified, verified_at
         ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW())
         ON CONFLICT (email) DO NOTHING;`,
        [
          "cust_demo_718291",
          "elena@fashionatelier.com",
          passwordHash,
          "Elena",
          "Vandermeer",
          "VIP Atelier Member",
        ]
      );
      demoCustomerSeeded = true;
    }
  }

  return {
    departmentsSeeded: deptIds.length,
    categoriesSeeded: categoryIds.length,
    collectionsSeeded: collectionNames.length,
    productsSeeded: PRODUCTS.length,
    variantsSeeded,
    inventoryLevelsSeeded,
    demoCustomerSeeded,
  };
}
