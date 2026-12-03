import fs from "fs";
import pg from "pg";
import Redis from "ioredis";
import { loadEnvLocal } from "./env-loader.mjs";

const { Pool } = pg;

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
    isLocal,
    ssl: !isLocal || sslMode === "verify-full" ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) } : false,
    hasCustomCa: Boolean(ca),
  };
}

async function verifyRedis(redisUrl) {
  const parsed = new URL(redisUrl);
  const client = new Redis(redisUrl, {
    connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 2000),
    commandTimeout: Number(process.env.REDIS_COMMAND_TIMEOUT_MS || 1500),
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
    ...(parsed.protocol === "rediss:" ? { tls: { rejectUnauthorized: true } } : {}),
  });

  try {
    const t0 = performance.now();
    await client.connect();
    const pong = await client.ping();
    const pingMs = Number((performance.now() - t0).toFixed(2));
    console.log(
      `PASS [REDIS] host=${parsed.hostname}:${parsed.port || (parsed.protocol === "rediss:" ? "6380" : "6379")} tls=${parsed.protocol === "rediss:"} ping=${pong} rttMs=${pingMs}`
    );
    return true;
  } finally {
    await client.quit().catch(() => client.disconnect());
  }
}

async function main() {
  const hasEnvLocal = loadEnvLocal();
  const directUrl = process.env.POSTGRES_DIRECT_URL?.trim();
  const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();
  const redisUrl = process.env.REDIS_URL?.trim();

  console.log("=== ZEQUEE INFRASTRUCTURE CONNECTIVITY, TLS & REDIS VERIFIER ===");
  console.log(`.env.local present: ${hasEnvLocal}`);
  console.log(
    `POSTGRES_SSL_CA_PATH: ${process.env.POSTGRES_SSL_CA_PATH ? `${process.env.POSTGRES_SSL_CA_PATH} (exists=${fs.existsSync(process.env.POSTGRES_SSL_CA_PATH)})` : "unset"}`
  );

  if (!directUrl && !poolerUrl) {
    console.error("BLOCKED: Neither POSTGRES_DIRECT_URL nor POSTGRES_POOLER_URL is configured.");
    console.error("Configure .env.local from .env.example with development Supabase credentials and rerun.");
    process.exit(2);
  }

  const placeholderRegex = /\[YOUR-|your_cryptographically_secure|placeholder/i;
  if (
    (directUrl && placeholderRegex.test(directUrl)) ||
    (poolerUrl && placeholderRegex.test(poolerUrl)) ||
    (redisUrl && placeholderRegex.test(redisUrl))
  ) {
    console.error("BLOCKED: .env.local still contains template placeholders ([YOUR-*] / placeholder).");
    console.error("Populate real development Supabase URLs, .certs/prod-ca-2021.crt, and Redis URL in .env.local.");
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
      lock_timeout: 5000,
    });

    try {
      const t0 = performance.now();
      const res = await pool.query(`
        SELECT current_database() AS db,
               current_user AS role_name,
               version() AS pg_version,
               inet_server_port() AS server_port,
               (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser;
      `);
      const queryMs = Number((performance.now() - t0).toFixed(2));
      console.log(
        `PASS [${label}] host=${cfg.hostname} port=${cfg.port} tls=${cfg.ssl ? "verify-full" : "local-no-tls"} customCA=${cfg.hasCustomCa} queryMs=${queryMs}`,
        res.rows[0]
      );

      if (label.startsWith("POOLER") && res.rows[0]?.is_superuser) {
        console.warn("WARNING: Runtime POSTGRES_POOLER_URL is using a superuser role; switch to least-privilege zequee_app.");
      }

      const prodCount = await pool
        .query(`SELECT COUNT(*)::int AS count FROM commerce.product WHERE is_demo_catalogue = TRUE;`)
        .catch(() => null);
      if (prodCount) {
        console.log(`  Seeded commerce.product count: ${prodCount.rows[0].count}`);
      }
    } finally {
      await pool.end();
    }
  }

  if (!redisUrl) {
    console.error("BLOCKED: REDIS_URL is not configured.");
    process.exit(2);
  }

  await verifyRedis(redisUrl);
}

main().catch((err) => {
  console.error("VERIFICATION FAILED:", err.message);
  process.exit(1);
});
