import { Pool, type PoolClient } from "pg";
import path from "path";
import { buildVerifiedPgPoolConfig } from "./tls";
import { applyMigrations, type SqlExecutor } from "./migrations";
import { seedCatalog } from "./seed-catalog";
import { logStructured, Metrics } from "@/lib/observability/logger";
import {
  assertSecureProductionConfig,
  isIsolatedLocalE2ePglitePermitted,
  isPlaceholderValue,
  isRuntimeProduction,
} from "@/lib/security/env";

/**
 * ============================================================================
 * ZEQUEE — AUTHORITATIVE POSTGRESQL CONNECTION POOL & TRANSACTION MANAGER
 * - Primary Mode: Real PostgreSQL / Supabase via pg.Pool (TLS verify-full)
 * - Separated Identities: Supports role-scoped pool URLs (runtime/admin/worker)
 * - Disposable Local Dev/Test Mode: @electric-sql/pglite (when no remote DB configured)
 * - Fail-Closed: Never silently falls back to local PGlite in production runtime.
 * ============================================================================
 */

export type DatabaseBackendKind = "postgres" | "pglite-dev" | "pglite-test";
export type DbAccessRole = "runtime" | "admin" | "worker";

export interface TxClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

interface GlobalDbRegistry {
  pgPool?: Pool;
  pgPools?: Partial<Record<DbAccessRole, Pool>>;
  pgBootstrapped?: Promise<void>;
  pgliteDb?: import("@electric-sql/pglite").PGlite;
  pgliteInitPromise?: Promise<import("@electric-sql/pglite").PGlite>;
}

const globalForDb = globalThis as unknown as { __zequeeDb?: GlobalDbRegistry };
if (!globalForDb.__zequeeDb) {
  globalForDb.__zequeeDb = {};
}
const registry = globalForDb.__zequeeDb;

const RETRYABLE_PG_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "53300", // too_many_connections
]);

function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  return Boolean(code && RETRYABLE_PG_CODES.has(code));
}

export function getConfiguredDatabaseUrl(role: DbAccessRole = "runtime"): string | null {
  // Strictly isolated credentials per database identity — zero fallback to migration or customer roles.
  const raw =
    role === "admin"
      ? process.env.POSTGRES_ADMIN_URL?.trim()
      : role === "worker"
        ? process.env.POSTGRES_WORKER_URL?.trim()
        : process.env.POSTGRES_POOLER_URL?.trim();

  if (!raw || isPlaceholderValue(raw)) {
    return null;
  }
  return raw;
}

export function getDatabaseMode(): DatabaseBackendKind {
  if (getConfiguredDatabaseUrl("runtime")) {
    return "postgres";
  }
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return "pglite-test";
  }
  return "pglite-dev";
}

function getPgPool(role: DbAccessRole = "runtime"): Pool {
  assertSecureProductionConfig();
  if (!registry.pgPools) {
    registry.pgPools = {};
  }
  if (!registry.pgPools[role]) {
    const url = getConfiguredDatabaseUrl(role);
    if (!url) {
      const envName =
        role === "admin"
          ? "POSTGRES_ADMIN_URL"
          : role === "worker"
            ? "POSTGRES_WORKER_URL"
            : "POSTGRES_POOLER_URL";
      throw new Error(
        `DB identity isolation error: ${envName} is required for PostgreSQL "${role}" operations (no silent fallback allowed).`
      );
    }
    const config = buildVerifiedPgPoolConfig(url, { role });
    const pool = new Pool(config);
    pool.on("error", (err) => {
      console.error(`[zequee-db:${role}] Unexpected idle PostgreSQL client error:`, err.message);
    });
    registry.pgPools[role] = pool;
    if (role === "runtime") {
      registry.pgPool = pool;
    }
  }
  return registry.pgPools[role]!;
}

async function getPgliteInstance(): Promise<import("@electric-sql/pglite").PGlite> {
  if (
    process.env.ZEQUEE_REQUIRE_POSTGRES === "true" ||
    (isRuntimeProduction() && !isIsolatedLocalE2ePglitePermitted())
  ) {
    assertSecureProductionConfig();
    throw new Error(
      "Production and strict-Postgres environments fail closed: valid POSTGRES_POOLER_URL is required (local PGlite fallback disabled)."
    );
  }

  if (registry.pgliteDb) return registry.pgliteDb;
  if (registry.pgliteInitPromise) return registry.pgliteInitPromise;

  registry.pgliteInitPromise = (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const isBuildOrTest =
      Boolean(process.env.VITEST) ||
      process.env.NODE_ENV === "test" ||
      process.env.NEXT_PHASE === "phase-production-build";

    const isLocalE2eDatabase = isIsolatedLocalE2ePglitePermitted();
    const defaultLocalDataDir = path.resolve(process.cwd(), ".zequee-local-pg");
    const isolatedE2eDataDir = path.resolve(process.cwd(), ".zequee-playwright-pg");
    const dataDir = isBuildOrTest
      ? undefined
      : isLocalE2eDatabase
        ? isolatedE2eDataDir
        : defaultLocalDataDir;

    const db = dataDir ? new PGlite(dataDir) : new PGlite();
    await db.waitReady;

    // Supabase Storage is a platform-managed schema, so create only the minimal
    // local fixture required by its bucket migration when using embedded PGlite.
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS storage;
      CREATE TABLE IF NOT EXISTS storage.buckets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        public BOOLEAN NOT NULL DEFAULT FALSE,
        file_size_limit BIGINT,
        allowed_mime_types TEXT[]
      );
      CREATE TABLE IF NOT EXISTS storage.objects (
        id TEXT PRIMARY KEY,
        bucket_id TEXT NOT NULL,
        name TEXT NOT NULL
      );
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    `);

    const executor: SqlExecutor = {
      async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
        const res = await db.query<T>(sql, params);
        return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
      },
      async exec(sql: string) {
        await db.exec(sql);
      },
    };

    const migOutcome = await applyMigrations(executor);

    // Check if products need initial seed or refresh after newly applied migrations
    const countRes = await executor.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM commerce.product;`
    );
    const productCount = Number(countRes.rows[0]?.count ?? "0");
    if (productCount === 0 || migOutcome.applied.length > 0) {
      await db.transaction(async (pgTx) => {
        const txExec: SqlExecutor = {
          async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
            const res = await pgTx.query<T>(sql, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          async exec(sql: string) {
            await pgTx.exec(sql);
          },
        };
        await seedCatalog(txExec, {
          seedDemoCustomer: process.env.ZEQUEE_SEED_DEMO_USER !== "false",
        });
      });
    } else if (process.env.ZEQUEE_SEED_DEMO_USER !== "false") {
      // Ensure demo customer exists for local test flows
      const custRes = await executor.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM commerce.customer WHERE email = 'elena@fashionatelier.com';`
      );
      if (Number(custRes.rows[0]?.count ?? "0") === 0) {
        await seedCatalog(executor, { seedDemoCustomer: true });
      }
    }

    registry.pgliteDb = db;
    return db;
  })();

  try {
    return await registry.pgliteInitPromise;
  } catch (err) {
    registry.pgliteInitPromise = undefined;
    throw err;
  }
}

const SLOW_QUERY_THRESHOLD_MS = Number(process.env.SLOW_QUERY_THRESHOLD_MS || 250);

export function getPgPoolStats() {
  const mode = getDatabaseMode();
  if (mode === "postgres" && registry.pgPool) {
    return {
      mode,
      totalCount: registry.pgPool.totalCount,
      idleCount: registry.pgPool.idleCount,
      waitingCount: registry.pgPool.waitingCount,
    };
  }
  return { mode, totalCount: 1, idleCount: 1, waitingCount: 0 };
}

async function connectWithSignal(pool: Pool, signal?: AbortSignal): Promise<PoolClient> {
  if (signal?.aborted) {
    throw new Error("Database connection acquisition aborted");
  }
  if (!signal) {
    return pool.connect();
  }

  return new Promise<PoolClient>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (!settled) {
        settled = true;
        reject(new Error("Database connection acquisition aborted"));
      }
    };
    signal.addEventListener("abort", onAbort, { once: true });

    pool.connect().then(
      (client) => {
        signal.removeEventListener("abort", onAbort);
        if (settled) {
          // Connection arrived after request aborted; release immediately without leaking
          client.release();
          return;
        }
        settled = true;
        resolve(client);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}

export function isTransactionPoolerConnection(rawUrl: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.port === "6543" ||
      parsed.searchParams.get("pgbouncer") === "true"
    );
  } catch {
    return false;
  }
}

function attachPgBackendCancel(
  pool: Pool,
  client: PoolClient,
  signal?: AbortSignal,
  allowCrossConnectionCancel = true
): { detach: () => void; wasCanceled: () => boolean } {
  let canceled = false;
  if (!signal) {
    return { detach: () => {}, wasCanceled: () => false };
  }

  const pid = (client as unknown as { processID?: number }).processID;
  const onAbort = () => {
    canceled = true;
    // Never issue cross-connection pg_cancel_backend(pid) over Supavisor/PgBouncer
    // transaction pooling (port 6543 / pgbouncer=true), where proxy/recycled PIDs
    // could belong to an unrelated pooled transaction.
    if (allowCrossConnectionCancel && pid) {
      pool.query("SELECT pg_cancel_backend($1);", [pid]).catch(() => {});
    }
  };

  if (signal.aborted) {
    onAbort();
  } else {
    signal.addEventListener("abort", onAbort, { once: true });
  }

  return {
    detach: () => signal.removeEventListener("abort", onAbort),
    wasCanceled: () => canceled,
  };
}

/**
 * Executes a single parameterized SQL query with transient retry recovery and real
 * PostgreSQL backend cancellation via `pg_cancel_backend` when `signal` aborts.
 */
export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
  options: { retryTransient?: boolean; signal?: AbortSignal; role?: DbAccessRole } = {
    retryTransient: true,
  }
): Promise<{ rows: T[]; rowCount: number }> {
  if (options.signal?.aborted) {
    throw new Error("Database query aborted because the client request closed");
  }
  const mode = getDatabaseMode();
  const start = performance.now();
  Metrics.incDbQuery();

  if (mode === "postgres") {
    const pool = getPgPool(options.role ?? "runtime");
    const maxAttempts = options.retryTransient === false ? 1 : 3;
    let lastErr: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (options.signal?.aborted) {
        throw new Error("Database query aborted before execution");
      }
      if (!options.signal) {
        try {
          const res = await pool.query(sql, params);
          const durationMs = Math.round((performance.now() - start) * 100) / 100;
          if (durationMs > SLOW_QUERY_THRESHOLD_MS) {
            logStructured("warn", "db.slow_query", {
              durationMs,
              statement: sql.slice(0, 120).replace(/\s+/g, " "),
            });
          }
          return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
        } catch (err) {
          lastErr = err;
          if (attempt < maxAttempts && isTransientError(err)) {
            await new Promise((r) => setTimeout(r, 75 * attempt));
            continue;
          }
          throw err;
        }
      }

      const role = options.role ?? "runtime";
      const client = await connectWithSignal(pool, options.signal);
      const allowPidCancel = !isTransactionPoolerConnection(getConfiguredDatabaseUrl(role));
      const cancelHook = attachPgBackendCancel(pool, client, options.signal, allowPidCancel);
      let destroySocket = false;
      try {
        const res = await client.query(sql, params);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        if (durationMs > SLOW_QUERY_THRESHOLD_MS) {
          logStructured("warn", "db.slow_query", {
            durationMs,
            statement: sql.slice(0, 120).replace(/\s+/g, " "),
          });
        }
        return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
      } catch (err) {
        lastErr = err;
        destroySocket = cancelHook.wasCanceled();
        if (attempt < maxAttempts && isTransientError(err) && !options.signal.aborted) {
          await new Promise((r) => setTimeout(r, 75 * attempt));
          continue;
        }
        throw err;
      } finally {
        cancelHook.detach();
        client.release(destroySocket || cancelHook.wasCanceled());
      }
    }
    throw lastErr;
  }

  const db = await getPgliteInstance();
  if (options.signal?.aborted) {
    throw new Error("Database query aborted before local execution");
  }
  const res = await db.query<T>(sql, params);
  const durationMs = Math.round((performance.now() - start) * 100) / 100;
  if (durationMs > SLOW_QUERY_THRESHOLD_MS) {
    logStructured("warn", "db.slow_query", {
      durationMs,
      statement: sql.slice(0, 120).replace(/\s+/g, " "),
    });
  }
  return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
}

/**
 * Runs a strict ACID PostgreSQL transaction (`BEGIN` / `COMMIT` / `ROLLBACK`)
 * with statement/backend cancellation and safe socket disposal on abort.
 */
export async function withTransaction<T>(
  fn: (tx: TxClient) => Promise<T>,
  options: { signal?: AbortSignal; role?: DbAccessRole } = {}
): Promise<T> {
  if (options.signal?.aborted) {
    throw new Error("Transaction aborted before acquisition");
  }
  const mode = getDatabaseMode();

  if (mode === "postgres") {
    const role = options.role ?? "runtime";
    const pool = getPgPool(role);
    const client: PoolClient = await connectWithSignal(pool, options.signal);
    const allowPidCancel = !isTransactionPoolerConnection(getConfiguredDatabaseUrl(role));
    const cancelHook = attachPgBackendCancel(pool, client, options.signal, allowPidCancel);
    let txErr = false;
    try {
      await client.query("BEGIN");
      const tx: TxClient = {
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
          if (options.signal?.aborted) {
            throw new Error("Transaction aborted mid-flight");
          }
          Metrics.incDbQuery();
          const res = await client.query(sql, params);
          return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
        },
      };
      const result = await fn(tx);
      if (options.signal?.aborted) {
        throw new Error("Transaction aborted before commit");
      }
      await client.query("COMMIT");
      return result;
    } catch (err) {
      txErr = true;
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      cancelHook.detach();
      client.release(txErr && cancelHook.wasCanceled());
    }
  }

  const db = await getPgliteInstance();
  return db.transaction(async (pgTx) => {
    const tx: TxClient = {
      async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
        if (options.signal?.aborted) {
          throw new Error("Transaction aborted mid-flight");
        }
        Metrics.incDbQuery();
        const res = await pgTx.query<R>(sql, params);
        return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
      },
    };
    const out = await fn(tx);
    if (options.signal?.aborted) {
      throw new Error("Transaction aborted before commit");
    }
    return out;
  });
}

export async function dbHealthCheck(): Promise<{
  ok: boolean;
  mode: DatabaseBackendKind;
  productCount?: number;
  error?: string;
}> {
  const mode = getDatabaseMode();
  try {
    const res = await dbQuery<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM commerce.product;`,
      [],
      { retryTransient: false }
    );
    return {
      ok: true,
      mode,
      productCount: Number(res.rows[0]?.count ?? "0"),
    };
  } catch (err) {
    return {
      ok: false,
      mode,
      error: err instanceof Error ? err.message : "Unknown database error",
    };
  }
}

export async function resetLocalTestDb(): Promise<void> {
  if (registry.pgliteDb) {
    await registry.pgliteDb.close().catch(() => {});
    registry.pgliteDb = undefined;
  }
  registry.pgliteInitPromise = undefined;
}

/**
 * Gracefully drains active database pools/handles on SIGTERM/SIGINT shutdown.
 */
export async function shutdownDatabasePools(): Promise<void> {
  if (registry.pgPools) {
    await Promise.all(
      Object.values(registry.pgPools).map((p) => p?.end().catch(() => {}))
    );
    registry.pgPools = undefined;
  }
  if (registry.pgPool) {
    await registry.pgPool.end().catch(() => {});
    registry.pgPool = undefined;
    registry.pgBootstrapped = undefined;
  }
  await resetLocalTestDb();
}
