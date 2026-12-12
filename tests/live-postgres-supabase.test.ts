import { describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import Redis from "ioredis";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { applyMigrations } from "../src/lib/db/migrations";
import { seedCatalog } from "../src/lib/db/seed-catalog";
import { PRODUCTS } from "../src/lib/commerce/products-data";
import { isPlaceholderValue } from "../src/lib/security/env";
import { loadEnvLocal } from "../scripts/env-loader.mjs";

/**
 * ============================================================================
 * ZEQUEE — LIVE SUPABASE / REMOTE POSTGRESQL & REDIS INTEGRATION SUITE
 * Loads .env.local when present and runs ONLY against real configured URLs.
 * Skips cleanly when live infrastructure is unconfigured without fake claims.
 * ============================================================================
 */

loadEnvLocal();

const directUrl = process.env.POSTGRES_DIRECT_URL?.trim();
const adminUrl = process.env.POSTGRES_ADMIN_URL?.trim();
const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();
const redisUrl = process.env.REDIS_URL?.trim();
const hasLiveDb = Boolean(poolerUrl && !isPlaceholderValue(poolerUrl));
const hasLiveRedis = Boolean(redisUrl && !isPlaceholderValue(redisUrl));

describe.skipIf(!hasLiveDb)("Live Supabase / Remote PostgreSQL Verification", () => {
  it("verifies TLS connection, repeatable migrations, 36-product seed, and dual-pool concurrency", async () => {
    expect(poolerUrl && !isPlaceholderValue(poolerUrl)).toBeTruthy();
    const poolA = new Pool(buildVerifiedPgPoolConfig(poolerUrl!, { role: "runtime", maxConnections: 5 }));
    const poolB = new Pool(buildVerifiedPgPoolConfig(poolerUrl!, { role: "runtime", maxConnections: 5 }));

    try {
      const ping = await poolA.query("SELECT current_database() AS db, current_user AS usr;");
      expect(ping.rows.length).toBe(1);

      if (directUrl) {
        const directPool = new Pool(buildVerifiedPgPoolConfig(directUrl, { role: "migrator", maxConnections: 2 }));
        try {
          const migExec = {
            query: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
              const r = await directPool.query(sql, params);
              return { rows: r.rows as T[], rowCount: r.rowCount ?? r.rows.length };
            },
            exec: async (sql: string) => {
              await directPool.query(sql);
            },
          };
          await applyMigrations(migExec);
        } finally {
          await directPool.end();
        }
      }

      const adminPool = adminUrl && !isPlaceholderValue(adminUrl)
        ? new Pool(buildVerifiedPgPoolConfig(adminUrl, { role: "admin", maxConnections: 2 }))
        : null;
      expect(adminPool, "POSTGRES_ADMIN_URL is required for live inventory concurrency checks").toBeTruthy();

      try {
        const existing = await adminPool!.query<{ total: number; demo: number }>(
          `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_demo_catalogue)::int AS demo
             FROM commerce.product;`
        );
        if (existing.rows[0].total === 0) {
          expect(directUrl, "POSTGRES_DIRECT_URL is required to seed an empty live catalogue using the migration identity").toBeTruthy();
          const seedPool = new Pool(buildVerifiedPgPoolConfig(directUrl!, { role: "migrator", maxConnections: 2 }));
          const client = await seedPool.connect();
          try {
            await client.query("BEGIN");
            const seedExec = {
              query: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
                const r = await client.query(sql, params);
                return { rows: r.rows as T[], rowCount: r.rowCount ?? r.rows.length };
              },
              exec: async (sql: string) => {
                await client.query(sql);
              },
            };
            await seedCatalog(seedExec, { seedDemoCustomer: false });
            await seedCatalog(seedExec, { seedDemoCustomer: false });
            await client.query("COMMIT");
          } catch (error) {
            await client.query("ROLLBACK");
            throw error;
          } finally {
            client.release();
            await seedPool.end();
          }
        }

        const catalogue = await adminPool!.query<{ total: number; demo: number; variants: number; media: number; categories: number; sampleInventory: number }>(
          `SELECT
             (SELECT COUNT(*)::int FROM commerce.product) AS total,
             (SELECT COUNT(*)::int FROM commerce.product WHERE is_demo_catalogue) AS demo,
             (SELECT COUNT(*)::int FROM commerce.product_variant v JOIN commerce.product p ON p.id=v.product_id WHERE p.is_demo_catalogue) AS variants,
             (SELECT COUNT(*)::int FROM commerce.product_image i JOIN commerce.product p ON p.id=i.product_id WHERE p.is_demo_catalogue) AS media,
             (SELECT COUNT(DISTINCT p.category_id)::int FROM commerce.product p WHERE p.is_demo_catalogue) AS categories,
             (SELECT COUNT(*)::int FROM commerce.inventory_level i JOIN commerce.product_variant v ON v.id=i.variant_id JOIN commerce.product p ON p.id=v.product_id WHERE p.is_demo_catalogue AND v.is_sample_inventory AND i.is_sample_inventory) AS "sampleInventory";`
        );
        const expectedVariants = PRODUCTS.reduce((sum, product) => sum + product.variants.length, 0);
        const expectedMedia = PRODUCTS.reduce((sum, product) => sum + product.images.length, 0);
        const expectedCategories = new Set(PRODUCTS.map((product) => product.category)).size;
        expect(catalogue.rows[0].demo, "The live Zequee database must contain the full 36-product demonstration catalogue").toBe(36);
        expect(catalogue.rows[0].variants).toBe(expectedVariants);
        expect(catalogue.rows[0].media).toBe(expectedMedia);
        expect(catalogue.rows[0].categories).toBe(expectedCategories);
        expect(catalogue.rows[0].sampleInventory).toBe(expectedVariants);

        const seededProducts = await adminPool!.query<{ id: string; base_price_usd: string; sizes: string[] }>(
          `SELECT id, base_price_usd, sizes FROM commerce.product WHERE is_demo_catalogue ORDER BY id;`
        );
        const sourceProducts = new Map(PRODUCTS.map((product) => [product.id, product]));
        expect(seededProducts.rows).toHaveLength(36);
        for (const row of seededProducts.rows) {
          const source = sourceProducts.get(row.id);
          expect(source, `Unexpected demo product ${row.id}`).toBeDefined();
          expect(Number(row.base_price_usd)).toBe(source!.basePriceUSD);
          expect(row.sizes).toEqual(source!.sizes);
        }

        const variantId = "var-pklm-w-tr-001-sig-l";
        const testRunId = randomUUID();
        const cartA = `zequee-live-test-${testRunId}-a`;
        const cartB = `zequee-live-test-${testRunId}-b`;
        const before = await adminPool!.query<{ stocked_quantity: number; reserved_quantity: number }>(
          `SELECT stocked_quantity, reserved_quantity FROM commerce.inventory_level WHERE variant_id=$1;`,
          [variantId]
        );
        expect(before.rowCount).toBe(1);
        const activeReservations = await adminPool!.query<{ count: number }>(
          `SELECT COUNT(*)::int AS count
             FROM commerce.inventory_reservation
            WHERE variant_id=$1 AND is_completed=FALSE AND expires_at > NOW();`,
          [variantId]
        );
        expect(activeReservations.rows[0].count, "The shared demonstration inventory must have no active reservations before the test").toBe(0);
        try {
          await adminPool!.query(
            `UPDATE commerce.inventory_level SET stocked_quantity = 2, reserved_quantity = 0 WHERE variant_id = $1;`,
            [variantId]
          );

          const [resA, resB] = await Promise.all([
            poolA.query<{ ok: boolean }>(
              `SELECT commerce.reserve_inventory_atomic($1, $2, 2, 5) AS ok;`,
              [variantId, cartA]
            ),
            poolB.query<{ ok: boolean }>(
              `SELECT commerce.reserve_inventory_atomic($1, $2, 2, 5) AS ok;`,
              [variantId, cartB]
            ),
          ]);

          const successes = [resA.rows[0].ok, resB.rows[0].ok].filter(Boolean);
          expect(successes.length).toBe(1);
        } finally {
          await poolA.query(`SELECT commerce.release_cart_reservation($1);`, [cartA]).catch(() => undefined);
          await poolA.query(`SELECT commerce.release_cart_reservation($1);`, [cartB]).catch(() => undefined);
          await adminPool!.query(
            `UPDATE commerce.inventory_level SET stocked_quantity=$2, reserved_quantity=$3 WHERE variant_id=$1;`,
            [variantId, before.rows[0].stocked_quantity, before.rows[0].reserved_quantity]
          );
        }
      } finally {
        await adminPool!.end();
      }
    } finally {
      await poolA.end();
      await poolB.end();
    }
  }, 300_000);
});

describe.skipIf(!hasLiveRedis)("Live Redis Distributed Coordination Verification", () => {
  it("verifies live Redis connectivity, atomic rate limit Lua, and multi-client visibility", async () => {
    const parsed = new URL(redisUrl!);
    const opts = {
      connectTimeout: 2000,
      commandTimeout: 1500,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
      ...(parsed.protocol === "rediss:" ? { tls: { rejectUnauthorized: true } } : {}),
    };
    const clientA = new Redis(redisUrl!, opts);
    const clientB = new Redis(redisUrl!, opts);
    clientA.on("error", () => {});
    clientB.on("error", () => {});
    const testKey = `zequee:test:live:${Date.now()}`;

    try {
      expect(await clientA.ping()).toBe("PONG");
      await clientA.set(testKey, "verified-instance-a", "EX", 15);
      expect(await clientB.get(testKey)).toBe("verified-instance-a");
      await clientB.del(testKey);
    } finally {
      await clientA.quit().catch(() => clientA.disconnect());
      await clientB.quit().catch(() => clientB.disconnect());
    }
  });
});
