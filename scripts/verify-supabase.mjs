import fs from "fs";
import path from "path";
import pg from "pg";

const { Pool } = pg;

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return false;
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
  return true;
}

function buildTlsOptions(urlStr) {
  const parsed = new URL(urlStr);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "postgres", "zequee-postgres"]);
  const isLocal = localHosts.has(parsed.hostname);
  const sslMode = parsed.searchParams.get("sslmode");

  if (!isLocal && sslMode !== "verify-full") {
    throw new Error(
      `SECURITY FAILURE: Remote host ${parsed.hostname} requires sslmode=verify-full (received: ${sslMode ?? "none"}).`
    );
  }

  if (sslMode) parsed.searchParams.delete("sslmode");
  const caPath = process.env.POSTGRES_SSL_CA_PATH;
  const ca =
    process.env.POSTGRES_SSL_CA ||
    (caPath && fs.existsSync(caPath) ? fs.readFileSync(caPath, "utf8") : undefined);

  return {
    connectionString: parsed.toString(),
    hostname: parsed.hostname,
    port: parsed.port || "5432",
    ssl: !isLocal || sslMode === "verify-full" ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) } : false,
    hasCustomCa: Boolean(ca),
  };
}

async function main() {
  const hasEnvLocal = loadEnvLocal();
  const directUrl = process.env.POSTGRES_DIRECT_URL?.trim();
  const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();

  console.log("=== ZEQUEE SUPABASE DEVELOPMENT CONNECTIVITY & TLS VERIFIER ===");
  console.log(`.env.local present: ${hasEnvLocal}`);

  if (!directUrl && !poolerUrl) {
    console.error("BLOCKED: Neither POSTGRES_DIRECT_URL nor POSTGRES_POOLER_URL is configured.");
    console.error("Configure .env.local from .env.example with development Supabase credentials and rerun.");
    process.exit(2);
  }

  for (const [label, url] of [
    ["DIRECT (DDL / Session Pooler)", directUrl],
    ["POOLER (Runtime Transaction Pooler)", poolerUrl],
  ]) {
    if (!url) continue;
    const cfg = buildTlsOptions(url);
    const pool = new Pool({
      connectionString: cfg.connectionString,
      ssl: cfg.ssl,
      max: 2,
      connectionTimeoutMillis: 6000,
      statement_timeout: 10000,
    });

    try {
      const res = await pool.query(`
        SELECT current_database() AS db,
               current_user AS role_name,
               version() AS pg_version,
               inet_server_port() AS server_port;
      `);
      console.log(`PASS [${label}] host=${cfg.hostname} tls=verify-full customCA=${cfg.hasCustomCa}`, res.rows[0]);

      const prodCount = await pool.query(
        `SELECT COUNT(*)::int AS count FROM commerce.product WHERE is_demo_catalogue = TRUE;`
      ).catch(() => null);
      if (prodCount) {
        console.log(`  Seeded commerce.product count: ${prodCount.rows[0].count}`);
      }
    } finally {
      await pool.end();
    }
  }
}

main().catch((err) => {
  console.error("VERIFICATION FAILED:", err.message);
  process.exit(1);
});
