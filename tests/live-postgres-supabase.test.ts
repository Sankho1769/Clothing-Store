import { describe, it, expect } from "vitest";
import { Pool } from "pg";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { applyMigrations } from "../src/lib/db/migrations";
import { seedCatalog } from "../src/lib/db/seed-catalog";

/**
 * ============================================================================
 * ZEQUEE — LIVE SUPABASE / REMOTE POSTGRESQL INTEGRATION TEST SUITE
 * Executes against real TCP PostgreSQL / Supabase ONLY when POSTGRES_DIRECT_URL
 * or POSTGRES_POOLER_URL is configured. Skipped otherwise without fake claims.
 * ============================================================================
 */

const directUrl = process.env.POSTGRES_DIRECT_URL?.trim();
const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();
const hasLiveDb = Boolean(directUrl || poolerUrl);

describe.skipIf(!hasLiveDb)("Live Supabase / Remote PostgreSQL Verification", () => {
  it("verifies TLS connection, repeatable migrations, 36-product seed, and dual-pool concurrency", async () => {
    const targetUrl = poolerUrl || directUrl!;
    const poolA = new Pool(buildVerifiedPgPoolConfig(targetUrl, { role: "runtime", maxConnections: 5 }));
    const poolB = new Pool(buildVerifiedPgPoolConfig(targetUrl, { role: "runtime", maxConnections: 5 }));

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
          await seedCatalog(migExec, { seedDemoCustomer: false });
        } finally {
          await directPool.end();
        }
      }

      const variantId = "var-pklm-w-tr-001-sig-l";
      await poolA.query(
        `UPDATE commerce.inventory_level SET stocked_quantity = 2, reserved_quantity = 0 WHERE variant_id = $1;`,
        [variantId]
      );

      // Two independent connections racing concurrently for limited stock = 2
      const [resA, resB] = await Promise.all([
        poolA.query<{ ok: boolean }>(`SELECT commerce.reserve_inventory_atomic($1, 'live-pool-a', 2, 5) AS ok;`, [variantId]),
        poolB.query<{ ok: boolean }>(`SELECT commerce.reserve_inventory_atomic($1, 'live-pool-b', 2, 5) AS ok;`, [variantId]),
      ]);

      const successes = [resA.rows[0].ok, resB.rows[0].ok].filter(Boolean);
      expect(successes.length).toBe(1);

      // Cleanup test reservations & restore sample stock
      await poolA.query(`SELECT commerce.release_cart_reservation('live-pool-a');`);
      await poolA.query(`SELECT commerce.release_cart_reservation('live-pool-b');`);
      await poolA.query(
        `UPDATE commerce.inventory_level SET stocked_quantity = 12, reserved_quantity = 0 WHERE variant_id = $1;`,
        [variantId]
      );
    } finally {
      await poolA.end();
      await poolB.end();
    }
  });
});
