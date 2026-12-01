import crypto from "crypto";
import fs from "fs";
import path from "path";
import pg from "pg";

const { Client } = pg;

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  }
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
    for (const r of existing.rows) applied.set(r.version, r.checksum);
  }

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migDir, file), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    const version = file.replace(/\.sql$/, "");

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

  await client.end();
  console.log("All migrations verified cleanly.");
}

main().catch((err) => {
  console.error("Migration runner failed:", err.message);
  process.exit(1);
});
