import { describe, it, expect, vi, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { applyMigrations, loadMigrationFiles, type SqlExecutor } from "../src/lib/db/migrations";
import { hashIdentifier } from "../src/lib/security/http";
import { encryptTotpSecret, hashRecoveryCode } from "../src/lib/auth/admin-mfa";
import { getConfiguredDatabaseUrl, isTransactionPoolerConnection, resetLocalTestDb } from "../src/lib/db/pool";
import { buildVerifiedPgPoolConfig } from "../src/lib/db/tls";
import { getRedisClient, setRedisClientForTesting } from "../src/lib/cache/redis";
import { assertSecureProductionConfig, isIsolatedLocalE2ePglitePermitted } from "../src/lib/security/env";

function createExecutor(db: PGlite): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const res = await db.query<T>(sql, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    async exec(sql: string) {
      await db.exec(sql);
    },
  };
}

async function createLocalStorageFixture(db: PGlite): Promise<void> {
  await db.exec(`
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      public BOOLEAN NOT NULL DEFAULT FALSE,
      file_size_limit BIGINT,
      allowed_mime_types TEXT[]
    );
    CREATE TABLE storage.objects (
      id TEXT PRIMARY KEY,
      bucket_id TEXT NOT NULL,
      name TEXT NOT NULL
    );
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  `);
}

describe("Phase 10.0 Pre-Connection Safety Audit", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    setRedisClientForTesting(undefined);
  });

  it("enforces unique 14-digit migration timestamps and deterministic ascending ordering", () => {
    const migrations = loadMigrationFiles();
    expect(migrations.length).toBeGreaterThanOrEqual(7);

    const prefixes = migrations.map((m) => m.filename.slice(0, 14));
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(migrations.map((m) => m.version)).toEqual(prefixes);

    const sorted = [...migrations.map((m) => m.filename)].sort();
    expect(migrations.map((m) => m.filename)).toEqual(sorted);
  });

  it("normalizes timestamp-only and filename-based migration records without reapplying SQL", async () => {
    const migrations = loadMigrationFiles();
    const db = new PGlite();
    await db.waitReady;
    try {
      await db.exec(`
        CREATE SCHEMA commerce;
        CREATE TABLE commerce.schema_migrations (
          version TEXT PRIMARY KEY,
          checksum TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      const executor = createExecutor(db);
      for (let index = 0; index < migrations.length; index++) {
        const migration = migrations[index]!;
        const version = index % 2 === 0 ? migration.version : migration.filename.replace(/\.sql$/, "");
        await executor.query(
          `INSERT INTO commerce.schema_migrations (version, checksum) VALUES ($1, $2);`,
          [version, migration.checksum]
        );
      }

      const result = await applyMigrations(executor);
      expect(result.applied).toEqual([]);
      expect(result.skipped).toEqual(migrations.map((migration) => migration.filename));
      const objects = await db.query<{ table_name: string }>(`
        SELECT table_name FROM information_schema.tables WHERE table_schema = 'commerce';
      `);
      expect(objects.rows.map((row) => row.table_name)).toEqual(["schema_migrations"]);
    } finally {
      await db.close();
    }
  });

  it("fails closed when timestamp and filename migration records disagree", async () => {
    const migration = loadMigrationFiles()[0];
    const db = new PGlite();
    await db.waitReady;
    try {
      await db.exec(`
        CREATE SCHEMA commerce;
        CREATE TABLE commerce.schema_migrations (
          version TEXT PRIMARY KEY,
          checksum TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      const executor = createExecutor(db);
      await executor.query(
        `INSERT INTO commerce.schema_migrations (version, checksum) VALUES ($1, $2), ($3, $4);`,
        [migration.version, migration.checksum, migration.filename.replace(/\.sql$/, ""), "conflicting-checksum"]
      );

      await expect(applyMigrations(executor)).rejects.toThrow(/Conflicting migration checksums/);
      const objects = await db.query<{ table_name: string }>(`
        SELECT table_name FROM information_schema.tables WHERE table_schema = 'commerce';
      `);
      expect(objects.rows.map((row) => row.table_name)).toEqual(["schema_migrations"]);
    } finally {
      await db.close();
    }
  });

  it("serializes concurrent application migration runners through the advisory lock", async () => {
    const migrationDir = mkdtempSync(path.join(tmpdir(), "zequee-migration-lock-"));
    writeFileSync(path.join(migrationDir, "20261212000000_concurrency_probe.sql"), "SELECT 1;", "utf8");
    const registry: Array<{ version: string; checksum: string }> = [];
    let registryExists = false;
    let lockQueue = Promise.resolve();
    let releaseLock: (() => void) | undefined;
    let locked = 0;
    let maximumLocks = 0;
    let migrationExecutions = 0;

    const executor: SqlExecutor = {
      async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
        if (sql.includes("pg_advisory_lock")) {
          const previous = lockQueue;
          let release!: () => void;
          lockQueue = new Promise<void>((resolve) => (release = resolve));
          await previous;
          releaseLock = release;
          locked++;
          maximumLocks = Math.max(maximumLocks, locked);
          return { rows: [] as T[], rowCount: 0 };
        }
        if (sql.includes("pg_advisory_unlock")) {
          locked--;
          releaseLock?.();
          releaseLock = undefined;
          return { rows: [] as T[], rowCount: 0 };
        }
        if (sql.includes("information_schema.tables")) {
          return { rows: [{ exists: registryExists } as T], rowCount: 1 };
        }
        if (sql.includes("SELECT version, checksum FROM commerce.schema_migrations")) {
          return { rows: [...registry] as T[], rowCount: registry.length };
        }
        if (sql.includes("INSERT INTO commerce.schema_migrations")) {
          registry.push({ version: String(params?.[0]), checksum: String(params?.[1]) });
          return { rows: [] as T[], rowCount: 1 };
        }
        return { rows: [] as T[], rowCount: 0 };
      },
      async exec(sql: string) {
        if (sql.includes("CREATE TABLE IF NOT EXISTS commerce.schema_migrations")) registryExists = true;
        if (sql === "SELECT 1;") migrationExecutions++;
      },
    };

    try {
      const results = await Promise.all([
        applyMigrations(executor, migrationDir),
        applyMigrations(executor, migrationDir),
      ]);
      expect(maximumLocks).toBe(1);
      expect(migrationExecutions).toBe(1);
      expect(results.map((result) => result.applied.length).sort()).toEqual([0, 1]);
    } finally {
      rmSync(migrationDir, { recursive: true, force: true });
    }
  });

  it("applies all migrations cleanly on a fresh database and upgrades an existing 13-migration database without mutating history", async () => {
    const freshDb = new PGlite();
    await freshDb.waitReady;
    try {
      await createLocalStorageFixture(freshDb);
      const freshExec = createExecutor(freshDb);
      const firstRun = await applyMigrations(freshExec);
      const all = loadMigrationFiles();
      expect(firstRun.applied.length).toBe(all.length);
      expect(firstRun.skipped.length).toBe(0);

      const secondRun = await applyMigrations(freshExec);
      expect(secondRun.applied.length).toBe(0);
      expect(secondRun.skipped.length).toBe(all.length);

      // Simulate existing pre-audit database containing first 13 applied migrations cleanly
      const legacyDb = new PGlite();
      await legacyDb.waitReady;
      try {
        await createLocalStorageFixture(legacyDb);
        const legacyExec = createExecutor(legacyDb);
        for (const mig of all.slice(0, 13)) {
          await legacyExec.exec("BEGIN;");
          await legacyExec.exec(mig.sql);
          await legacyExec.exec(`
            CREATE TABLE IF NOT EXISTS commerce.schema_migrations (
              version TEXT PRIMARY KEY,
              checksum TEXT NOT NULL,
              applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
          `);
          await legacyExec.query(
            `INSERT INTO commerce.schema_migrations (version, checksum) VALUES ($1, $2);`,
            [mig.version, mig.checksum]
          );
          await legacyExec.exec("COMMIT;");
        }

        const upgradeRun = await applyMigrations(legacyExec);
        expect(upgradeRun.skipped).toEqual(all.slice(0, 13).map((m) => m.filename));
        expect(upgradeRun.applied).toEqual(all.slice(13).map((mig) => mig.filename));
      } finally {
        await legacyDb.close();
      }
    } finally {
      await freshDb.close();
    }
  });

  it("locks SECURITY DEFINER search_path, revokes PUBLIC EXECUTE, completes admin_recovery_code RLS, and enforces least-privilege roles", async () => {
    const db = new PGlite();
    await db.waitReady;
    try {
      await createLocalStorageFixture(db);
      const exec = createExecutor(db);
      await applyMigrations(exec);

      // 1. Audit all functions in commerce schema
      const fnRes = await db.query<{
        proname: string;
        prosecdef: boolean;
        proconfig: string[] | null;
      }>(`
        SELECT p.proname, p.prosecdef, p.proconfig
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'commerce'
        ORDER BY p.proname;
      `);

      expect(fnRes.rows.length).toBe(11);
      for (const fn of fnRes.rows) {
        expect(fn.proconfig?.some((c) => c === "search_path=commerce, pg_catalog")).toBe(true);
        if (fn.proname !== "prevent_audit_log_tampering") {
          expect(fn.prosecdef).toBe(true);
        }
      }

      // 2. Verify zero PUBLIC/anon/authenticated EXECUTE privileges remain on commerce functions,
      // and expire_unpaid_pending_orders is restricted strictly to zequee_worker
      const publicFnRes = await db.query<{ routine_name: string; grantee: string }>(`
        SELECT routine_name, grantee
        FROM information_schema.routine_privileges
        WHERE routine_schema = 'commerce'
          AND grantee IN ('PUBLIC', 'anon', 'authenticated')
          AND privilege_type = 'EXECUTE';
      `);
      expect(publicFnRes.rows).toEqual([]);

      const sweeperPrivRes = await db.query<{ grantee: string }>(`
        SELECT grantee
        FROM information_schema.routine_privileges
        WHERE routine_schema = 'commerce'
          AND routine_name = 'expire_unpaid_pending_orders'
          AND privilege_type = 'EXECUTE'
        ORDER BY grantee;
      `);
      expect(sweeperPrivRes.rows.map((r) => r.grantee)).toContain("zequee_worker");
      expect(sweeperPrivRes.rows.map((r) => r.grantee)).not.toContain("zequee_admin_auth");
      expect(sweeperPrivRes.rows.map((r) => r.grantee)).not.toContain("service_role");

      const recPrivRes = await db.query<{ routine_name: string; grantee: string }>(`
        SELECT routine_name, grantee
        FROM information_schema.routine_privileges
        WHERE routine_schema = 'commerce'
          AND routine_name IN ('expire_stale_unresolved_orders', 'record_payment_recovery_dispatch')
          AND privilege_type = 'EXECUTE'
        ORDER BY routine_name, grantee;
      `);
      for (const fn of ["expire_stale_unresolved_orders", "record_payment_recovery_dispatch"]) {
        const grantees = recPrivRes.rows.filter((r) => r.routine_name === fn).map((r) => r.grantee);
        expect(grantees).toContain("zequee_worker");
        expect(grantees).not.toContain("zequee_admin_auth");
        expect(grantees).not.toContain("service_role");
        expect(grantees).not.toContain("zequee_app");
      }

      // 3. Verify all Zequee database roles have strict least-privilege attributes
      const roleRes = await db.query<{
        rolname: string;
        rolsuper: boolean;
        rolcreatedb: boolean;
        rolcreaterole: boolean;
        rolbypassrls: boolean;
      }>(`
        SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
        FROM pg_roles
        WHERE rolname LIKE 'zequee_%'
        ORDER BY rolname;
      `);
      expect(roleRes.rows.length).toBe(7);
      for (const r of roleRes.rows) {
        expect(r.rolsuper).toBe(false);
        expect(r.rolcreatedb).toBe(false);
        expect(r.rolcreaterole).toBe(false);
        expect(r.rolbypassrls).toBe(false);
      }

      // 4. Verify complete RLS on commerce.admin_recovery_code, WebAuthn tables, and SELECT-only policy on commerce.product
      const policiesRes = await db.query<{ tablename: string; policyname: string; cmd: string }>(`
        SELECT tablename, policyname, cmd
        FROM pg_policies
        WHERE schemaname = 'commerce'
          AND tablename IN ('admin_recovery_code', 'admin_webauthn_credential', 'admin_webauthn_challenge', 'product', 'audit_log')
        ORDER BY tablename, policyname;
      `);
      expect(
        policiesRes.rows.some(
          (p) => p.tablename === "admin_recovery_code" && p.policyname === "zequee_admin_auth_recovery_codes"
        )
      ).toBe(true);
      expect(
        policiesRes.rows.some(
          (p) => p.tablename === "admin_webauthn_credential" && p.policyname === "zequee_admin_auth_webauthn_cred"
        )
      ).toBe(true);
      expect(
        policiesRes.rows.some(
          (p) => p.tablename === "admin_webauthn_challenge" && p.policyname === "zequee_admin_auth_webauthn_challenge"
        )
      ).toBe(true);
      expect(
        policiesRes.rows.some(
          (p) => p.tablename === "product" && p.policyname === "zequee_app_runtime_all"
        )
      ).toBe(false);
      expect(
        policiesRes.rows.some(
          (p) => p.tablename === "product" && p.policyname === "zequee_app_runtime_select" && p.cmd === "SELECT"
        )
      ).toBe(true);
    } finally {
      await db.close();
    }
  });

  it("fails closed in production when secrets or DB/Redis URLs are missing or still placeholders", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "");
    vi.stubEnv("JWT_SECRET", "your_cryptographically_secure_jwt_secret_min_32_characters");
    vi.stubEnv("ADMIN_MFA_ENCRYPTION_KEY", "your_cryptographically_secure_mfa_aes256_secret");
    vi.stubEnv("COOKIE_SECRET", "your_cryptographically_secure_cookie_secret_min_32_characters");
    vi.stubEnv("POSTGRES_POOLER_URL", "postgresql://zequee_app.[YOUR-PROJECT-REF]:pass@host:6543/postgres");
    vi.stubEnv("POSTGRES_DIRECT_URL", "");
    vi.stubEnv("REDIS_URL", "redis://default:[YOUR-REDIS-PASSWORD]@[YOUR-REDIS-HOST]:6379");

    expect(() => hashIdentifier("test-ip")).toThrow(/JWT_SECRET/);
    expect(() => hashRecoveryCode("ZKQ-AAAA-BBBB")).toThrow(/ADMIN_MFA_ENCRYPTION_KEY/);
    expect(() => encryptTotpSecret("JBSWY3DPEHPK3PXP")).toThrow(/ADMIN_MFA_ENCRYPTION_KEY/);
    expect(getConfiguredDatabaseUrl("runtime")).toBeNull();
    setRedisClientForTesting(undefined);
    expect(getRedisClient()).toBeNull();
    await resetLocalTestDb();
  });

  it("enforces strict database identity separation with zero fallback to runtime or migration credentials", () => {
    vi.stubEnv("POSTGRES_DIRECT_URL", "postgresql://postgres.ref:pass@aws-0-us.pooler.supabase.com:5432/postgres?sslmode=verify-full");
    vi.stubEnv("POSTGRES_POOLER_URL", "postgresql://zequee_app.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full");
    vi.stubEnv("POSTGRES_ADMIN_URL", "");
    vi.stubEnv("POSTGRES_WORKER_URL", "");

    // Admin and worker must NEVER fall back to POSTGRES_POOLER_URL or POSTGRES_DIRECT_URL
    expect(getConfiguredDatabaseUrl("runtime")).toContain("zequee_app.ref");
    expect(getConfiguredDatabaseUrl("admin")).toBeNull();
    expect(getConfiguredDatabaseUrl("worker")).toBeNull();

    // Runtime must NEVER fall back to POSTGRES_DIRECT_URL when POSTGRES_POOLER_URL is unset
    vi.stubEnv("POSTGRES_POOLER_URL", "");
    expect(getConfiguredDatabaseUrl("runtime")).toBeNull();

    // TLS policy builder rejects privileged postgres user on non-migrator roles and mismatched role prefixes
    expect(() =>
      buildVerifiedPgPoolConfig(
        "postgresql://postgres.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full",
        { role: "runtime" }
      )
    ).toThrow(/identity isolation violation/i);

    expect(() =>
      buildVerifiedPgPoolConfig(
        "postgresql://zequee_app.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full",
        { role: "admin" }
      )
    ).toThrow(/zequee_admin_auth/);

    expect(() =>
      buildVerifiedPgPoolConfig(
        "postgresql://zequee_app.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full",
        { role: "worker" }
      )
    ).toThrow(/zequee_worker/);

    const validAdminCfg = buildVerifiedPgPoolConfig(
      "postgresql://zequee_admin_auth.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full",
      { role: "admin" }
    );
    expect(validAdminCfg.application_name).toBe("zequee_admin");

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "");
    expect(() =>
      buildVerifiedPgPoolConfig(
        "postgresql://user:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full",
        { role: "runtime" }
      )
    ).toThrow(/zequee_app/);

    // 1. Production blocks ZEQUEE_REQUIRE_POSTGRES=false and missing DB URL
    vi.stubEnv("ZEQUEE_REQUIRE_POSTGRES", "false");
    vi.stubEnv("ZEQUEE_ALLOW_LOCAL_E2E_DB", "");
    expect(isIsolatedLocalE2ePglitePermitted()).toBe(false);
    expect(() => assertSecureProductionConfig()).toThrow(/ZEQUEE_REQUIRE_POSTGRES=false/);

    // 2. Deployed production/staging stage & missing harness block E2E PGlite bypass even without cloud env markers
    vi.stubEnv("ZEQUEE_ALLOW_LOCAL_E2E_DB", "true");
    vi.stubEnv("ZEQUEE_E2E_HARNESS", "");
    expect(isIsolatedLocalE2ePglitePermitted()).toBe(false);

    vi.stubEnv("ZEQUEE_E2E_HARNESS", "playwright-local");
    vi.stubEnv("ZEQUEE_DEPLOYMENT_STAGE", "production");
    expect(isIsolatedLocalE2ePglitePermitted()).toBe(false);
    expect(() => assertSecureProductionConfig()).toThrow(/ZEQUEE_REQUIRE_POSTGRES=false/);

    vi.stubEnv("ZEQUEE_DEPLOYMENT_STAGE", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://zequee.fashion");
    expect(isIsolatedLocalE2ePglitePermitted()).toBe(false);

    // Explicitly local localhost Playwright harness passes cleanly
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    expect(isIsolatedLocalE2ePglitePermitted()).toBe(true);

    // 3. Transaction pooler detection suppresses unsafe cross-connection pg_cancel_backend
    expect(
      isTransactionPoolerConnection(
        "postgresql://zequee_app.ref:pass@aws-0-us.pooler.supabase.com:6543/postgres?sslmode=verify-full&pgbouncer=true"
      )
    ).toBe(true);
    expect(
      isTransactionPoolerConnection(
        "postgresql://postgres.ref:pass@aws-0-us.pooler.supabase.com:5432/postgres?sslmode=verify-full"
      )
    ).toBe(false);
  });
});
