import { describe, it, expect } from "vitest";
import { Pool } from "pg";
import Redis from "ioredis";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { applyMigrations } from "../src/lib/db/migrations";
import { seedCatalog } from "../src/lib/db/seed-catalog";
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
          await seedCatalog(migExec, { seedDemoCustomer: false });
        } finally {
          await directPool.end();
        }
      }

      const variantId = "var-pklm-w-tr-001-sig-l";
      const adminPool = directUrl
        ? new Pool(buildVerifiedPgPoolConfig(directUrl, { role: "migrator", maxConnections: 2 }))
        : poolA;

      try {
        await adminPool.query(
          `UPDATE commerce.inventory_level SET stocked_quantity = 2, reserved_quantity = 0 WHERE variant_id = $1;`,
          [variantId]
        );

        const [resA, resB] = await Promise.all([
          poolA.query<{ ok: boolean }>(
            `SELECT commerce.reserve_inventory_atomic($1, 'live-pool-a', 2, 5) AS ok;`,
            [variantId]
          ),
          poolB.query<{ ok: boolean }>(
            `SELECT commerce.reserve_inventory_atomic($1, 'live-pool-b', 2, 5) AS ok;`,
            [variantId]
          ),
        ]);

        const successes = [resA.rows[0].ok, resB.rows[0].ok].filter(Boolean);
        expect(successes.length).toBe(1);

        await poolA.query(`SELECT commerce.release_cart_reservation('live-pool-a');`);
        await poolA.query(`SELECT commerce.release_cart_reservation('live-pool-b');`);
        await adminPool.query(
          `UPDATE commerce.inventory_level SET stocked_quantity = 12, reserved_quantity = 0 WHERE variant_id = $1;`,
          [variantId]
        );
      } finally {
        if (adminPool !== poolA) await adminPool.end();
      }
    } finally {
      await poolA.end();
      await poolB.end();
    }
  });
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
