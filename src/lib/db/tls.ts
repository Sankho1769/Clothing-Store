import fs from "fs";
import type { PoolConfig } from "pg";
import { isPlaceholderValue, isRuntimeProduction } from "@/lib/security/env";

/**
 * ============================================================================
 * ZEQUEE — POSTGRESQL TLS & SUPAVISOR CONNECTION POLICY
 * Enforces certificate-verified TLS (sslmode=verify-full) for remote hosts
 * and rejects insecure downgrade configurations.
 * ============================================================================
 */

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "postgres", "zequee-postgres"]);

export interface ParsedPgPolicy {
  connectionString: string;
  hostname: string;
  port: number;
  isLocal: boolean;
  isSupavisorPooler: boolean;
  sslMode: string | null;
  sslConfig: PoolConfig["ssl"];
}

export function isLocalDatabaseHost(hostname: string): boolean {
  return LOCAL_HOSTNAMES.has(hostname.toLowerCase());
}

/**
 * Validates and constructs a secure node-postgres PoolConfig from a Postgres URI.
 * Throws explicitly if a non-local connection disables TLS or disables cert verification.
 */
export function buildVerifiedPgPoolConfig(
  rawUrl: string,
  options: {
    role?: "runtime" | "migrator" | "admin" | "worker";
    maxConnections?: number;
    statementTimeoutMs?: number;
    connectionTimeoutMs?: number;
    caPem?: string;
    caPath?: string;
  } = {}
): PoolConfig {
  if (!rawUrl || !rawUrl.trim() || isPlaceholderValue(rawUrl)) {
    throw new Error("Database connection URL is empty or still contains template placeholders.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Database connection URL is malformed.");
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(`Unsupported database protocol: ${parsed.protocol}`);
  }

  const hostname = parsed.hostname;
  const isLocal = isLocalDatabaseHost(hostname);
  const role = options.role ?? "runtime";
  const username = decodeURIComponent(parsed.username || "");
  const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase() ?? null;
  const rejectUnauthParam = parsed.searchParams.get("rejectUnauthorized")?.toLowerCase();

  // Remote hosts (including Supabase direct & Supavisor pooler) MUST enforce verify-full
  if (!isLocal) {
    if (sslMode !== "verify-full") {
      throw new Error(
        `Insecure TLS configuration for remote PostgreSQL host "${hostname}". Required sslmode=verify-full, received "${sslMode ?? "none"}".`
      );
    }
    if (rejectUnauthParam === "false" || rejectUnauthParam === "0") {
      throw new Error(
        `Certificate verification cannot be disabled (rejectUnauthorized=false) for remote PostgreSQL host "${hostname}".`
      );
    }
  }

  if (role !== "migrator") {
    const isPrivilegedOwnerUser =
      username === "postgres" ||
      username.startsWith("postgres.") ||
      username === "supabase_admin" ||
      username === "service_role";
    if (isPrivilegedOwnerUser) {
      throw new Error(
        `DB identity isolation violation: role "${role}" cannot connect using privileged user "${username}".`
      );
    }

    const expectedPrefix =
      role === "runtime"
        ? "zequee_app"
        : role === "admin"
          ? "zequee_admin_auth"
          : "zequee_worker";
    const validIdentity =
      username === expectedPrefix || username.startsWith(`${expectedPrefix}.`);
    const enforceStrictUsername =
      isRuntimeProduction() ||
      process.env.ZEQUEE_REQUIRE_POSTGRES === "true" ||
      username.startsWith("zequee_");

    if (enforceStrictUsername && !validIdentity) {
      throw new Error(
        `DB identity isolation violation: role "${role}" must connect as "${expectedPrefix}" (or "${expectedPrefix}.<PROJECT_REF>"), received "${username || "unset"}".`
      );
    }
  }

  let ca: string | undefined = options.caPem || process.env.POSTGRES_SSL_CA;
  const caPath = options.caPath || process.env.POSTGRES_SSL_CA_PATH;
  if (!ca && caPath && fs.existsSync(/*turbopackIgnore: true*/ caPath)) {
    ca = fs.readFileSync(/*turbopackIgnore: true*/ caPath, "utf8");
  }

  // Build strict SSL config for remote connections (or local TLS if explicitly requested)
  const sslConfig: PoolConfig["ssl"] =
    !isLocal || sslMode === "verify-full" || sslMode === "require"
      ? {
          rejectUnauthorized: true,
          ...(ca ? { ca } : {}),
        }
      : false;

  // Strip sslmode from URL query string before passing to pg when ssl object is provided
  // so node-postgres does not emit conflicting sslmode warnings or override rejectUnauthorized.
  const sanitizedUrl = new URL(parsed.toString());
  if (sslConfig) {
    sanitizedUrl.searchParams.delete("sslmode");
  }

  const maxConnections =
    options.maxConnections ??
    (options.role === "migrator" ? 3 : options.role === "worker" ? 10 : 25);

  const statementTimeoutMs =
    options.statementTimeoutMs ?? (options.role === "migrator" ? 60000 : 10000);

  const lockTimeoutMs = options.role === "migrator" ? 15000 : 5000;

  return {
    connectionString: sanitizedUrl.toString(),
    ssl: sslConfig,
    max: maxConnections,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: options.connectionTimeoutMs ?? 5000,
    statement_timeout: statementTimeoutMs,
    lock_timeout: lockTimeoutMs,
    query_timeout: statementTimeoutMs + 1500,
    idle_in_transaction_session_timeout: 15000,
    application_name: `zequee_${options.role ?? "runtime"}`,
  };
}
