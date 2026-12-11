import crypto from "crypto";
import fs from "fs";
import path from "path";
import pg from "pg";
import Redis from "ioredis";
import { loadEnvLocal } from "./env-loader.mjs";

const { Pool } = pg;

function canonicalMigrationVersion(version) {
  return /^([0-9]{14})(?:_|$)/.exec(version)?.[1] ?? version;
}

function buildTlsOptions(urlStr, role) {
  const parsed = new URL(urlStr);
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "postgres", "zequee-postgres"]);
  const isLocal = localHosts.has(parsed.hostname);
  const sslMode = parsed.searchParams.get("sslmode");
  const username = decodeURIComponent(parsed.username || "");

  if (!isLocal && sslMode !== "verify-full") {
    throw new Error(
      `SECURITY FAILURE: Remote host ${parsed.hostname} requires sslmode=verify-full (received: ${sslMode ?? "none"}).`
    );
  }

  if (role === "migrator" && (parsed.port === "6543" || parsed.searchParams.get("pgbouncer") === "true")) {
    throw new Error(
      "POOLER MODE ERROR: Migration connection must target Direct/Session Pooler (port 5432), not Transaction Pooler (port 6543)."
    );
  }

  if (role !== "migrator") {
    if (
      username === "postgres" ||
      username.startsWith("postgres.") ||
      username === "supabase_admin" ||
      username === "service_role"
    ) {
      throw new Error(
        `DB IDENTITY VIOLATION: ${role} URL must not use privileged owner user "${username}".`
      );
    }
    const expectedPrefix =
      role === "runtime" ? "zequee_app" : role === "admin" ? "zequee_admin_auth" : "zequee_worker";
    if (!isLocal && username !== expectedPrefix && !username.startsWith(`${expectedPrefix}.`)) {
      throw new Error(
        `DB IDENTITY VIOLATION: ${role} URL must use "${expectedPrefix}.<PROJECT_REF>" (received: "${username || "unset"}").`
      );
    }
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

async function inspectMigrationHistory(pool) {
  const migDir = path.resolve(process.cwd(), "supabase/migrations");
  const files = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
  const existsRes = await pool.query(`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'commerce' AND table_name = 'schema_migrations'
    ) AS exists;
  `);

  const applied = new Map();
  const timestampKeys = new Set();
  const filenameKeys = new Set();
  if (existsRes.rows[0]?.exists) {
    const rowsRes = await pool.query(`SELECT version, checksum FROM commerce.schema_migrations;`);
    for (const r of rowsRes.rows) {
      const version = canonicalMigrationVersion(r.version);
      if (r.version === version) timestampKeys.add(version);
      else filenameKeys.add(version);
      const priorChecksum = applied.get(version);
      if (priorChecksum && priorChecksum !== r.checksum) {
        throw new Error(`Conflicting migration checksums recorded for ${version}.`);
      }
      applied.set(version, r.checksum);
    }
  }

  let pendingCount = 0;
  const localVersions = new Set();
  for (const file of files) {
    const version = canonicalMigrationVersion(file.replace(/\.sql$/, ""));
    localVersions.add(version);
    const sql = fs.readFileSync(path.join(migDir, file), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    if (applied.has(version)) {
      if (applied.get(version) !== checksum) {
        throw new Error(`Checksum mismatch for already-applied migration ${file}.`);
      }
      console.log(`  PLAN SKIP (verified): ${file}`);
    } else {
      pendingCount++;
      console.log(`  PLAN APPLY (not executed): ${file}`);
    }
  }

  const unexpected = [...applied.keys()].filter((version) => !localVersions.has(version));
  if (unexpected.length > 0) {
    throw new Error(`Unexpected database migration versions: ${unexpected.join(", ")}.`);
  }

  let legacyAliasRows = 0;
  for (const version of filenameKeys) {
    if (timestampKeys.has(version)) legacyAliasRows++;
  }

  const registryRes = await pool.query(`
    SELECT name FROM supabase_migrations.schema_migrations ORDER BY name;
  `);
  const localRegistryNames = new Set(
    files.flatMap((file) => {
      const filename = file.replace(/\.sql$/, "");
      return [filename, filename.replace(/^\d{14}_?/, "")];
    })
  );
  const remoteRegistryNames = new Set(registryRes.rows.map((row) => row.name));
  const missingRegistryNames = files.filter((file) => {
    const filename = file.replace(/\.sql$/, "");
    const slug = filename.replace(/^\d{14}_?/, "");
    return !remoteRegistryNames.has(filename) && !remoteRegistryNames.has(slug);
  });
  const unexpectedRegistryNames = [...remoteRegistryNames].filter((name) => !localRegistryNames.has(name));
  if (missingRegistryNames.length || unexpectedRegistryNames.length) {
    throw new Error(
      `Supabase migration registry mismatch: missing=[${missingRegistryNames.join(", ")}], unexpected=[${unexpectedRegistryNames.join(", ")}].`
    );
  }

  console.log(
    `  Migration history check: local=${files.length}, commerceApplied=${applied.size}, pending=${pendingCount}, duplicateFilenameAliases=${legacyAliasRows}, supabaseRegistry=${remoteRegistryNames.size}`
  );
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
  const stageArg = process.argv.find((a) => a.startsWith("--stage="));
  const stage = stageArg ? stageArg.split("=")[1] : "all";
  const hasEnvLocal = loadEnvLocal();
  const directUrl = process.env.POSTGRES_DIRECT_URL?.trim();
  const poolerUrl = process.env.POSTGRES_POOLER_URL?.trim();
  const adminUrl = process.env.POSTGRES_ADMIN_URL?.trim();
  const workerUrl = process.env.POSTGRES_WORKER_URL?.trim();
  const redisUrl = process.env.REDIS_URL?.trim();

  console.log(`=== ZEQUEE INFRASTRUCTURE CONNECTIVITY, TLS & REDIS VERIFIER (stage=${stage}) ===`);
  console.log(`.env.local present: ${hasEnvLocal}`);
  console.log(
    `POSTGRES_SSL_CA_PATH: ${process.env.POSTGRES_SSL_CA_PATH ? `${process.env.POSTGRES_SSL_CA_PATH} (exists=${fs.existsSync(process.env.POSTGRES_SSL_CA_PATH)})` : "unset"}`
  );

  if (!directUrl && (stage === "pre-migrate" || stage === "plan" || !poolerUrl)) {
    console.error("BLOCKED: POSTGRES_DIRECT_URL is not configured.");
    console.error("Configure .env.local from .env.example with development Supabase credentials and rerun.");
    process.exit(2);
  }

  const placeholderRegex = /\[YOUR-|your_cryptographically_secure|placeholder/i;
  const activeUrls =
    stage === "pre-migrate" || stage === "plan"
      ? [directUrl]
      : [directUrl, poolerUrl, adminUrl, workerUrl, redisUrl];

  if (activeUrls.some((u) => u && placeholderRegex.test(u))) {
    console.error("BLOCKED: .env.local still contains template placeholders ([YOUR-*] / placeholder).");
    console.error("Populate real development Supabase URLs, .certs/prod-ca-2021.crt, and Redis URL in .env.local.");
    process.exit(2);
  }

  const isMigrationStatusOnly = stage === "pre-migrate" || stage === "plan";
  const targets =
    isMigrationStatusOnly
      ? [["DIRECT (Migration / Session Pooler)", directUrl, "migrator"]]
      : [
          ["DIRECT (Migration / Session Pooler)", directUrl, "migrator"],
          ["POOLER (Runtime zequee_app)", poolerUrl, "runtime"],
          ...(adminUrl ? [["ADMIN (zequee_admin_auth)", adminUrl, "admin"]] : []),
          ...(workerUrl ? [["WORKER (zequee_worker)", workerUrl, "worker"]] : []),
        ];

  for (const [label, url, role] of targets) {
    if (!url) continue;
    const cfg = buildTlsOptions(url, role);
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
               (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser,
               (SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user) AS bypass_rls;
      `);
      const queryMs = Number((performance.now() - t0).toFixed(2));
      console.log(
        `PASS [${label}] host=${cfg.hostname} port=${cfg.port} tls=${cfg.ssl ? "verify-full" : "local-no-tls"} customCA=${cfg.hasCustomCa} queryMs=${queryMs}`,
        res.rows[0]
      );

      if (role !== "migrator" && (res.rows[0]?.is_superuser || res.rows[0]?.bypass_rls)) {
        throw new Error(`SECURITY FAILURE: ${label} must not possess rolsuper or rolbypassrls.`);
      }

      if (role === "migrator") {
        await inspectMigrationHistory(pool);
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

  if (isMigrationStatusOnly) {
    console.log("PASS [plan] Read-only migration status complete; no migration SQL was executed.");
    return;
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
