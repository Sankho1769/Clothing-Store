import crypto from "crypto";
import fs from "fs";
import path from "path";
import pg from "pg";
import { loadEnvLocal } from "./env-loader.mjs";

const { Client } = pg;

function canonicalMigrationVersion(version) {
  return /^([0-9]{14})(?:_|$)/.exec(version)?.[1] ?? version;
}

async function main() {
  loadEnvLocal();
  const directUrl = process.env.POSTGRES_DIRECT_URL;
  if (!directUrl) {
    console.error("ERROR: POSTGRES_DIRECT_URL is not configured in environment or .env.local.");
    process.exit(1);
  }

  const parsed = new URL(directUrl);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "postgres", "zequee-postgres"]);
  const isLocal = localHosts.has(parsed.hostname);
  const sslMode = parsed.searchParams.get("sslmode");

  if (!isLocal && sslMode !== "verify-full") {
    console.error("SECURITY ERROR: Remote database migrations require sslmode=verify-full.");
    process.exit(1);
  }

  if (parsed.port === "6543" || parsed.searchParams.get("pgbouncer") === "true") {
    console.error(
      "POOLER MODE ERROR: Schema migrations require POSTGRES_DIRECT_URL on Direct or Supavisor Session Pooler (port 5432), not Transaction Pooler (port 6543)."
    );
    process.exit(1);
  }

  if (sslMode) parsed.searchParams.delete("sslmode");
  const caPath = process.env.POSTGRES_SSL_CA_PATH;
  const ca = process.env.POSTGRES_SSL_CA || (caPath && fs.existsSync(caPath) ? fs.readFileSync(caPath, "utf8") : undefined);

  const client = new Client({
    connectionString: parsed.toString(),
    ssl: !isLocal || sslMode === "verify-full" ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) } : false,
    connectionTimeoutMillis: 8000,
    statement_timeout: 60000,
  });

  await client.connect();
  console.log(`Connected to ${parsed.hostname}:${parsed.port || 5432} (TLS verified: ${!isLocal || sslMode === "verify-full"})`);

  // Coordinate concurrent migration runners cleanly via PostgreSQL session advisory lock
  const MIGRATION_LOCK_KEY_1 = 90210;
  const MIGRATION_LOCK_KEY_2 = 10001;
  await client.query(`SELECT pg_advisory_lock($1, $2);`, [MIGRATION_LOCK_KEY_1, MIGRATION_LOCK_KEY_2]);
  console.log("Acquired PostgreSQL migration advisory lock.");

  try {
    const migDir = path.resolve(process.cwd(), "supabase/migrations");
    const files = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();

    const existsRes = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'commerce' AND table_name = 'schema_migrations'
      ) AS exists;
    `);

    const applied = new Map();
    if (existsRes.rows[0]?.exists) {
      const existing = await client.query(`SELECT version, checksum FROM commerce.schema_migrations;`);
      for (const r of existing.rows) {
        const version = canonicalMigrationVersion(r.version);
        const priorChecksum = applied.get(version);
        if (priorChecksum && priorChecksum !== r.checksum) {
          throw new Error(`Conflicting migration checksums recorded for ${version}`);
        }
        applied.set(version, r.checksum);
      }
    }

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migDir, file), "utf8");
      const checksum = crypto.createHash("sha256").update(sql).digest("hex");
      const version = canonicalMigrationVersion(file.replace(/\.sql$/, ""));

      if (applied.has(version)) {
        if (applied.get(version) !== checksum) {
          throw new Error(`Migration checksum mismatch for ${file}`);
        }
        console.log(`SKIP (already applied): ${file}`);
        continue;
      }

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(`
          CREATE TABLE IF NOT EXISTS commerce.schema_migrations (
            version TEXT PRIMARY KEY,
            checksum TEXT NOT NULL,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);
        await client.query(
          `INSERT INTO commerce.schema_migrations (version, checksum) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING;`,
          [version, checksum]
        );
        await client.query("COMMIT");
        console.log(`APPLIED: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    console.log("All migrations verified cleanly.");
  } finally {
    await client.query(`SELECT pg_advisory_unlock($1, $2);`, [MIGRATION_LOCK_KEY_1, MIGRATION_LOCK_KEY_2]).catch(() => {});
    await client.end();
  }
}

main().catch((err) => {
  console.error("Migration runner failed:", err.message);
  process.exit(1);
});
