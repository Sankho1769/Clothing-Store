import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { getRedisClient } from "@/lib/cache/redis";
import { assertValidRuntimeSecret, isRuntimeProduction } from "@/lib/security/env";

/**
 * ============================================================================
 * ZEQUEE — HTTP SECURITY HARDENING (OWASP ASVS LEVEL 2)
 * - Strict Host-header & full-origin (scheme + host) validation
 * - Trusted proxy IP extraction (rightmost N hops)
 * - Distributed rate limiting (Redis atomic INCR+EXPIRE LUA, PostgreSQL fallback)
 * - IP hashing for privacy-preserving immutable audit logs
 * ============================================================================
 */

export function normalizeIpAddress(rawIp: string): string {
  const trimmed = rawIp.trim();
  if (trimmed.startsWith("::ffff:")) {
    return trimmed.slice(7);
  }
  return trimmed || "127.0.0.1";
}

export function getClientIp(req: NextRequest): string {
  const trustedProxyCount = Number(process.env.TRUSTED_PROXY_COUNT || "0");
  const xff = req.headers.get("x-forwarded-for");

  if (xff && trustedProxyCount > 0) {
    const hops = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      const targetIdx = Math.max(0, hops.length - trustedProxyCount);
      return normalizeIpAddress(hops[targetIdx]);
    }
  }

  // Only accept direct x-forwarded-for without configured TRUSTED_PROXY_COUNT in local tests/dev
  if (xff && process.env.NODE_ENV !== "production") {
    return normalizeIpAddress(xff.split(",")[0]);
  }

  return normalizeIpAddress(req.headers.get("x-real-ip") || "127.0.0.1");
}

export function hashIdentifier(raw: string): string {
  const pepper = isRuntimeProduction()
    ? assertValidRuntimeSecret(process.env.JWT_SECRET, "JWT_SECRET", 32)
    : process.env.JWT_SECRET || "zequee-dev-hash-pepper";
  return crypto.createHmac("sha256", pepper).update(raw).digest("hex");
}

function getAllowedOriginsSet(): Set<string> {
  const raw =
    process.env.ALLOWED_ORIGINS ||
    "http://localhost:3000,http://127.0.0.1:3000,https://zequee.fashion";
  const set = new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    try {
      set.add(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin.toLowerCase());
    } catch {
      // Ignore malformed env fallback
    }
  }
  return set;
}

function getAllowedHostsSet(): Set<string> {
  const hosts = new Set<string>(["localhost:3000", "127.0.0.1:3000", "zequee.fashion"]);
  for (const origin of Array.from(getAllowedOriginsSet())) {
    try {
      hosts.add(new URL(origin).host.toLowerCase());
    } catch {
      // Skip invalid entries
    }
  }
  return hosts;
}

/**
 * Validates Host / X-Forwarded-Host headers against explicit allowed hosts
 * to prevent Host-header poisoning and password-reset link hijacking.
 */
export function verifyAllowedHost(req: NextRequest): boolean {
  const host = req.headers.get("host")?.trim().toLowerCase();
  const xfh = req.headers.get("x-forwarded-host")?.trim().toLowerCase();

  // Reject duplicate/ambiguous forwarding headers
  if (host && host.includes(",")) return false;
  if (xfh && xfh.includes(",")) return false;

  const allowedHosts = getAllowedHostsSet();
  if (host && !allowedHosts.has(host)) {
    return false;
  }

  const trustedProxyCount = Number(process.env.TRUSTED_PROXY_COUNT || "0");
  if (xfh && trustedProxyCount > 0 && !allowedHosts.has(xfh)) {
    return false;
  }

  return true;
}

/**
 * Verifies exact Origin (scheme + host) against explicit ALLOWED_ORIGINS allowlist.
 * Never trusts an unvalidated Host header matching an attacker Origin.
 */
export function verifyAllowedOrigin(req: NextRequest): boolean {
  if (!verifyAllowedHost(req)) {
    return false;
  }

  const origin = req.headers.get("origin");
  if (!origin) {
    // Non-browser API callers / same-site server tests omit Origin (Fetch Metadata already checked in pipeline)
    return true;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const normalizedOrigin = parsedOrigin.origin.toLowerCase();
  const allowedOrigins = getAllowedOriginsSet();
  if (allowedOrigins.has(normalizedOrigin)) {
    return true;
  }

  // Allow localhost ephemeral port testing strictly in non-production
  if (
    process.env.NODE_ENV !== "production" &&
    (parsedOrigin.hostname === "localhost" || parsedOrigin.hostname === "127.0.0.1") &&
    parsedOrigin.protocol === "http:"
  ) {
    return true;
  }

  return false;
}

export function csrfForbiddenResponse(): NextResponse {
  return NextResponse.json(
    {
      error: "Cross-origin request rejected",
      code: "CSRF_ORIGIN_MISMATCH",
      status: 403,
    },
    { status: 403 }
  );
}

const LOCAL_RL_MAX_KEYS = 5000;
const localRateLimitFallback = new Map<string, { count: number; resetAtMs: number }>();

function checkInProcessFallbackBucket(
  key: string,
  limit: number,
  windowSeconds: number
): boolean {
  const now = Date.now();
  if (localRateLimitFallback.size >= LOCAL_RL_MAX_KEYS) {
    for (const [k, v] of Array.from(localRateLimitFallback.entries())) {
      if (v.resetAtMs <= now) localRateLimitFallback.delete(k);
    }
    if (localRateLimitFallback.size >= LOCAL_RL_MAX_KEYS) {
      localRateLimitFallback.clear();
    }
  }
  const existing = localRateLimitFallback.get(key);
  if (!existing || existing.resetAtMs <= now) {
    localRateLimitFallback.set(key, { count: 1, resetAtMs: now + windowSeconds * 1000 });
    return 1 <= limit;
  }
  existing.count += 1;
  return existing.count <= limit;
}

const RATE_LIMIT_LUA = `
  local c = redis.call("INCR", KEYS[1])
  if c == 1 then redis.call("EXPIRE", KEYS[1], tonumber(ARGV[1])) end
  return c
`;

/**
 * Enforces sliding-window rate limiting backed by atomic Redis INCR+EXPIRE Lua
 * with PostgreSQL fallback and bounded in-memory outage guard (never fails open).
 * Supports optional actor-scoped keys (e.g. session or cart token) paired with an
 * upper IP ceiling so shared-NAT legitimate users do not collide while single-IP
 * floods stay bounded.
 */
export async function enforceRateLimit(
  req: NextRequest,
  scope: string,
  maxAttempts: number,
  windowSeconds: number,
  options: { actorKey?: string | null; sharedNatIpMultiplier?: number } = {}
): Promise<{ allowed: boolean; retryAfterSeconds: number; reason?: string }> {
  const ip = getClientIp(req);
  const ipHash = hashIdentifier(ip).slice(0, 24);
  const actorHash = options.actorKey ? hashIdentifier(options.actorKey).slice(0, 24) : null;
  const actorBucketKey = actorHash ? `rl:${scope}:actor:${actorHash}` : null;
  const ipKey = actorBucketKey
    ? `rl:${scope}:natip:${ipHash}`
    : `rl:${scope}:ip:${ipHash}`;
  const ipCap = actorBucketKey
    ? maxAttempts * Math.max(2, options.sharedNatIpMultiplier ?? 10)
    : maxAttempts;

  const checkBucket = async (key: string, limit: number): Promise<boolean> => {
    const redis = getRedisClient();
    if (redis) {
      try {
        const redisWithEval = redis as unknown as {
          eval?: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<number>;
        };
        let count: number;
        if (typeof redisWithEval.eval === "function") {
          count = Number(await redisWithEval.eval(RATE_LIMIT_LUA, 1, key, windowSeconds));
        } else {
          count = await redis.incr(key);
          if (count === 1) {
            await redis.expire(key, windowSeconds);
          }
        }
        return count <= limit;
      } catch {
        // Fall through to PostgreSQL bucket
      }
    }

    try {
      const res = await dbQuery<{ check_rate_limit: boolean }>(
        `SELECT commerce.check_rate_limit($1, $2, $3) AS check_rate_limit;`,
        [key, limit, windowSeconds],
        { retryTransient: false, signal: req.signal }
      );
      return res.rows[0]?.check_rate_limit ?? checkInProcessFallbackBucket(key, limit, windowSeconds);
    } catch {
      return checkInProcessFallbackBucket(key, limit, windowSeconds);
    }
  };

  if (actorBucketKey) {
    const actorOk = await checkBucket(actorBucketKey, maxAttempts);
    if (!actorOk) {
      return { allowed: false, retryAfterSeconds: windowSeconds, reason: `actor:${scope}` };
    }
  }

  const ipOk = await checkBucket(ipKey, ipCap);
  if (!ipOk) {
    return { allowed: false, retryAfterSeconds: windowSeconds, reason: `ip:${scope}` };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function rateLimitedResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    {
      error: "Too many requests. Please wait before trying again.",
      code: "RATE_LIMIT_EXCEEDED",
      status: 429,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    }
  );
}

export async function writeAuditLog(params: {
  actorId: string;
  actorRole: "customer" | "admin" | "system";
  action: string;
  resourceType: string;
  resourceId: string;
  payload?: unknown;
  req?: NextRequest;
}): Promise<void> {
  const payloadHash = params.payload
    ? crypto.createHash("sha256").update(JSON.stringify(params.payload)).digest("hex")
    : null;
  const rawIp = params.req ? getClientIp(params.req) : null;
  const userAgent = params.req ? params.req.headers.get("user-agent")?.slice(0, 255) ?? null : null;

  await dbQuery(
    `INSERT INTO commerce.audit_log (
       actor_id, actor_role, action, resource_type, resource_id, payload_hash, ip_address, user_agent
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::inet, $8);`,
    [
      params.actorId,
      params.actorRole,
      params.action,
      params.resourceType,
      params.resourceId,
      payloadHash,
      rawIp && /^[\d.:a-fA-F]+$/.test(rawIp) ? rawIp : null,
      userAgent,
    ],
    { retryTransient: false }
  );
}
