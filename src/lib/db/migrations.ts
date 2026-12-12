import crypto from "crypto";
import fs from "fs";
import path from "path";

export interface MigrationFile {
  version: string;
  filename: string;
  sql: string;
  checksum: string;
}

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
}

function canonicalMigrationVersion(version: string): string {
  return /^([0-9]{14})(?:_|$)/.exec(version)?.[1] ?? version;
}

export function loadMigrationFiles(migrationsDir?: string): MigrationFile[] {
  const dir = migrationsDir ?? path.resolve(process.cwd(), "supabase/migrations");
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
    return [];
  }

  const files = fs
    .readdirSync(/*turbopackIgnore: true*/ dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  return files.map((filename) => {
    const fullPath = path.join(/*turbopackIgnore: true*/ dir, filename);
    const sql = fs.readFileSync(/*turbopackIgnore: true*/ fullPath, "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    const version = canonicalMigrationVersion(filename.replace(/\.sql$/, ""));
    return { version, filename, sql, checksum };
  });
}

/**
 * Applies ordered SQL migrations idempotently, recording applied versions and checksums
 * inside commerce.schema_migrations.
 */
export async function applyMigrations(
  executor: SqlExecutor,
  migrationsDir?: string
): Promise<{ applied: string[]; skipped: string[] }> {
  const migrations = loadMigrationFiles(migrationsDir);
  const applied: string[] = [];
  const skipped: string[] = [];

  if (migrations.length === 0) {
    return { applied, skipped };
  }

  // Coordinate competing runners with session-level advisory lock when supported
  let lockAcquired = false;
  try {
    await executor.query(`SELECT pg_advisory_lock(90210, 10001);`);
    lockAcquired = true;
  } catch {
    // Fallback cleanly if an outer wrapper/engine does not expose pg_advisory_lock
  }

  try {
    // Check whether schema_migrations already exists
    const existsRes = await executor.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'commerce' AND table_name = 'schema_migrations'
      ) AS exists;`
    );

    const appliedMap = new Map<string, string>();
    if (existsRes.rows[0]?.exists) {
      const existing = await executor.query<{ version: string; checksum: string }>(
        `SELECT version, checksum FROM commerce.schema_migrations;`
      );
      for (const row of existing.rows) {
        const version = canonicalMigrationVersion(row.version);
        const priorChecksum = appliedMap.get(version);
        if (priorChecksum && priorChecksum !== row.checksum) {
          throw new Error(`Conflicting migration checksums recorded for ${version}.`);
        }
        appliedMap.set(version, row.checksum);
      }
    }

    for (const mig of migrations) {
      const recordedChecksum = appliedMap.get(mig.version);
      if (recordedChecksum) {
        if (recordedChecksum !== mig.checksum) {
          throw new Error(
            `Migration checksum mismatch for ${mig.filename}. Expected ${recordedChecksum}, got ${mig.checksum}. Never mutate an already-applied migration.`
          );
        }
        skipped.push(mig.filename);
        continue;
      }

      await executor.exec("BEGIN;");
      try {
        await executor.exec(mig.sql);

        // Ensure schema_migrations exists (created by 20261201000000_zequee_core_commerce.sql or bootstrap)
        await executor.exec(`
          CREATE TABLE IF NOT EXISTS commerce.schema_migrations (
            version TEXT PRIMARY KEY,
            checksum TEXT NOT NULL,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);

        await executor.query(
          `INSERT INTO commerce.schema_migrations (version, checksum)
           VALUES ($1, $2)
           ON CONFLICT (version) DO NOTHING;`,
          [mig.version, mig.checksum]
        );
        await executor.exec("COMMIT;");
      } catch (err) {
        await executor.exec("ROLLBACK;").catch(() => {});
        throw err;
      }

      applied.push(mig.filename);
    }

    return { applied, skipped };
  } finally {
    if (lockAcquired) {
      await executor.query(`SELECT pg_advisory_unlock(90210, 10001);`).catch(() => {});
    }
  }
}
