import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { getRedisClient } from "@/lib/cache/redis";
import { getClientIp, hashIdentifier } from "@/lib/security/http";

/**
 * ============================================================================
 * ZEQUEE — SERVER-MANAGED CUSTOMER & GUEST SESSION ARCHITECTURE
 * - 256-bit CSPRNG opaque tokens; only SHA-256 hashes persisted in PostgreSQL
 * - Production HTTPS enforces __Host-zequee_session (HttpOnly, Secure, Path=/, SameSite=Lax, no Domain)
 * - Enforces idle timeout (30m) + absolute timeout (24h standard / 30d remember-me)
 * - Throttles last_active_at DB writes to >= 5m and clamps idle <= absolute atomically in SQL
 * - Atomic session_epoch monotonicity + 30-day Redis revocation tombstones + atomic Lua write guard
 * - Sensitive endpoints bypass Redis via { authoritative: true }
 * ============================================================================
 */

export const CUSTOMER_SESSION_COOKIE = "zequee_session";
export const HOST_SESSION_COOKIE = "__Host-zequee_session";
export const GUEST_CART_COOKIE = "zequee_cart";

const IDLE_MINUTES = Number(process.env.SESSION_IDLE_MINUTES || 30);
const ABSOLUTE_HOURS = Number(process.env.SESSION_ABSOLUTE_HOURS || 24);
const REMEMBER_ME_DAYS = Number(process.env.SESSION_REMEMBER_ME_DAYS || 30);
const REVOCATION_TOMBSTONE_SECONDS = REMEMBER_ME_DAYS * 86400;
const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;
const REDIS_SESSION_CACHE_SECONDS = 60;

const ATOMIC_CACHE_SET_LUA = `
  if redis.call("EXISTS", KEYS[1]) == 1 then return 0 end
  local epoch = redis.call("GET", KEYS[3])
  if epoch and tonumber(epoch) > tonumber(ARGV[3]) then return 0 end
  local custRev = redis.call("GET", KEYS[4])
  if custRev and tonumber(custRev) >= tonumber(ARGV[4]) then return 0 end
  redis.call("SET", KEYS[2], ARGV[1], "EX", tonumber(ARGV[2]))
  return 1
`;

export interface AuthenticatedCustomer {
  id: string;
  sessionId: string;
  email: string;
  firstName: string;
  lastName: string;
  tier: string;
  isVerified: boolean;
  aal: "aal1" | "aal2";
  authTime: string;
  sessionEpoch: number;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(32).toString("hex")}`;
}

export function isSecureTransport(req?: NextRequest): boolean {
  // Never downgrade to insecure HTTP when configured site URL is HTTPS
  if (process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://")) {
    return true;
  }

  const host = (req?.headers.get("host") || "").toLowerCase();
  const isLoopbackHost =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]");

  // Fail closed in non-local production deployments even if proxy headers omit HTTPS
  if (process.env.NODE_ENV === "production" && req && host && !isLoopbackHost) {
    return true;
  }

  if (req) {
    if (req.nextUrl.protocol === "https:") return true;
    const trustedProxyCount = Number(process.env.TRUSTED_PROXY_COUNT || "0");
    if (trustedProxyCount > 0) {
      const xfProto = req.headers.get("x-forwarded-proto");
      if (xfProto) {
        const hops = xfProto
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const hopIdx = Math.max(0, hops.length - trustedProxyCount);
        return hops[hopIdx] === "https";
      }
    }
  }

  return false;
}

export function getCustomerSessionCookieName(req?: NextRequest): string {
  return isSecureTransport(req) ? HOST_SESSION_COOKIE : CUSTOMER_SESSION_COOKIE;
}

export function extractRawSessionToken(req: NextRequest): string | null {
  const token =
    req.cookies.get(HOST_SESSION_COOKIE)?.value ||
    req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value ||
    null;
  if (!token || !token.startsWith("sess_")) return null;
  return token;
}

export async function createCustomerSession(
  customerId: string,
  req: NextRequest,
  options: { rememberMe?: boolean; aal?: "aal1" | "aal2" } = {}
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date; sessionEpoch: number }> {
  const rawToken = generateOpaqueToken("sess");
  const tokenHash = hashToken(rawToken);
  const sessionId = `sid_${crypto.randomBytes(12).toString("hex")}`;

  const nowMs = Date.now();
  const idleExpiresAt = new Date(nowMs + IDLE_MINUTES * 60 * 1000);
  const absSeconds = options.rememberMe
    ? REMEMBER_ME_DAYS * 24 * 3600
    : ABSOLUTE_HOURS * 3600;
  const absoluteExpiresAt = new Date(nowMs + absSeconds * 1000);
  const ipHash = hashIdentifier(getClientIp(req));
  const userAgent = req.headers.get("user-agent")?.slice(0, 255) ?? null;

  const epochRes = await dbQuery<{ session_epoch: number }>(
    `SELECT COALESCE(session_epoch, 1) AS session_epoch
     FROM commerce.customer
     WHERE id = $1
     LIMIT 1;`,
    [customerId]
  );
  const sessionEpoch = Number(epochRes.rows[0]?.session_epoch ?? 1);

  await dbQuery(
    `INSERT INTO commerce.customer_session (
       id, customer_id, token_hash, ip_hash, user_agent,
       expires_at, idle_expires_at, absolute_expires_at, last_active_at, aal, auth_time, session_epoch
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, NOW(), $10);`,
    [
      sessionId,
      customerId,
      tokenHash,
      ipHash,
      userAgent,
      absoluteExpiresAt.toISOString(),
      idleExpiresAt.toISOString(),
      absoluteExpiresAt.toISOString(),
      options.aal ?? "aal1",
      sessionEpoch,
    ],
    { retryTransient: false }
  );

  return { rawToken, sessionId, expiresAt: absoluteExpiresAt, sessionEpoch };
}

export function attachSessionCookie(
  res: NextResponse,
  rawToken: string,
  req?: NextRequest,
  options: { rememberMe?: boolean } = {}
): void {
  const secure = isSecureTransport(req);
  const cookieName = getCustomerSessionCookieName(req);
  const maxAge = options.rememberMe ? REMEMBER_ME_DAYS * 24 * 3600 : ABSOLUTE_HOURS * 3600;

  // Deliberately omit `domain` attribute so __Host- prefix host-locks the cookie cleanly
  res.cookies.set({
    name: cookieName,
    value: rawToken,
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  const secure = isSecureTransport(req);
  for (const name of [CUSTOMER_SESSION_COOKIE, HOST_SESSION_COOKIE]) {
    res.cookies.set({
      name,
      value: "",
      httpOnly: true,
      secure: name === HOST_SESSION_COOKIE ? true : secure,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}

export function attachGuestCartCookie(res: NextResponse, rawToken: string, req?: NextRequest): void {
  res.cookies.set({
    name: GUEST_CART_COOKIE,
    value: rawToken,
    httpOnly: true,
    secure: isSecureTransport(req),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function resolveCustomerFromRequest(
  req: NextRequest,
  options: { authoritative?: boolean } = {}
): Promise<AuthenticatedCustomer | null> {
  const rawToken = extractRawSessionToken(req);
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const redis = getRedisClient();

  if (!options.authoritative && redis) {
    try {
      const revokedMarker = await redis.get(`zequee:revoked:${tokenHash}`);
      if (revokedMarker) return null;

      const cachedRaw = await redis.get(`zequee:sess:${tokenHash}`);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as AuthenticatedCustomer & {
          idleExpiresAtMs: number;
          absoluteExpiresAtMs: number;
          createdAtMs: number;
        };
        const now = Date.now();
        if (now < cached.idleExpiresAtMs && now < cached.absoluteExpiresAtMs) {
          const [custRevRaw, custEpochRaw] = await Promise.all([
            redis.get(`zequee:custrev:${cached.id}`),
            redis.get(`zequee:custepoch:${cached.id}`),
          ]);
          if (custRevRaw && Number(custRevRaw) >= cached.createdAtMs) {
            return null;
          }
          if (custEpochRaw && Number(custEpochRaw) > Number(cached.sessionEpoch || 1)) {
            return null;
          }
          return {
            id: cached.id,
            sessionId: cached.sessionId,
            email: cached.email,
            firstName: cached.firstName,
            lastName: cached.lastName,
            tier: cached.tier,
            isVerified: cached.isVerified,
            aal: cached.aal,
            authTime: cached.authTime,
            sessionEpoch: Number(cached.sessionEpoch || 1),
          };
        }
      }
    } catch {
      // Fall through cleanly to authoritative PostgreSQL lookup
    }
  }

  const res = await dbQuery<{
    session_id: string;
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    tier: string;
    is_verified: boolean;
    aal: "aal1" | "aal2";
    auth_time: string;
    last_active_at: string;
    idle_expires_at: string;
    absolute_expires_at: string;
    created_at: string;
    session_epoch: number;
    customer_epoch: number;
  }>(
    `SELECT s.id AS session_id,
            c.id, c.email, c.first_name, c.last_name, c.tier, c.is_verified,
            s.aal, s.auth_time, s.last_active_at, s.idle_expires_at, s.absolute_expires_at, s.created_at,
            COALESCE(s.session_epoch, 1) AS session_epoch,
            COALESCE(c.session_epoch, 1) AS customer_epoch
     FROM commerce.customer_session s
     JOIN commerce.customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.idle_expires_at > NOW()
       AND s.absolute_expires_at > NOW()
       AND s.expires_at > NOW()
       AND COALESCE(s.session_epoch, 1) = COALESCE(c.session_epoch, 1)
       AND COALESCE(c.is_active, TRUE) = TRUE
       AND c.deleted_at IS NULL
     LIMIT 1;`,
    [tokenHash]
  );

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  const lastActiveMs = new Date(row.last_active_at).getTime();

  // Enforce expiry and clamp idle <= absolute atomically during sliding activity update
  let effectiveIdleIso = row.idle_expires_at;
  if (Date.now() - lastActiveMs > ACTIVITY_THROTTLE_MS) {
    const nextIdleIso = new Date(Date.now() + IDLE_MINUTES * 60 * 1000).toISOString();
    const updRes = await dbQuery<{ idle_expires_at: string }>(
      `UPDATE commerce.customer_session
       SET last_active_at = NOW(),
           idle_expires_at = LEAST(absolute_expires_at, $1::timestamptz)
       WHERE id = $2
         AND revoked_at IS NULL
         AND idle_expires_at > NOW()
         AND absolute_expires_at > NOW()
       RETURNING idle_expires_at;`,
      [nextIdleIso, row.session_id],
      { retryTransient: false }
    ).catch(() => ({ rows: [], rowCount: 0 }));
    if (updRes.rows.length === 0) {
      return null;
    }
    effectiveIdleIso = updRes.rows[0].idle_expires_at;
  }

  const customer: AuthenticatedCustomer = {
    id: row.id,
    sessionId: row.session_id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    tier: row.tier,
    isVerified: row.is_verified,
    aal: row.aal,
    authTime: row.auth_time,
    sessionEpoch: Number(row.session_epoch),
  };

  if (redis) {
    try {
      const payload = JSON.stringify({
        ...customer,
        idleExpiresAtMs: new Date(effectiveIdleIso).getTime(),
        absoluteExpiresAtMs: new Date(row.absolute_expires_at).getTime(),
        createdAtMs: new Date(row.created_at).getTime(),
      });

      const redisWithEval = redis as unknown as {
        eval?: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<unknown>;
      };

      if (typeof redisWithEval.eval === "function") {
        await redisWithEval.eval(
          ATOMIC_CACHE_SET_LUA,
          4,
          `zequee:revoked:${tokenHash}`,
          `zequee:sess:${tokenHash}`,
          `zequee:custepoch:${row.id}`,
          `zequee:custrev:${row.id}`,
          payload,
          REDIS_SESSION_CACHE_SECONDS,
          row.session_epoch,
          new Date(row.created_at).getTime()
        );
      } else {
        const [revokedMarker, epochRaw, custRevRaw] = await Promise.all([
          redis.get(`zequee:revoked:${tokenHash}`),
          redis.get(`zequee:custepoch:${row.id}`),
          redis.get(`zequee:custrev:${row.id}`),
        ]);
        const staleEpoch = epochRaw && Number(epochRaw) > row.session_epoch;
        const staleCustRev = custRevRaw && Number(custRevRaw) >= new Date(row.created_at).getTime();
        if (!revokedMarker && !staleEpoch && !staleCustRev) {
          await redis.set(`zequee:sess:${tokenHash}`, payload, "EX", REDIS_SESSION_CACHE_SECONDS);
        }
      }
    } catch {
      // Non-fatal cache write failure
    }
  }

  return customer;
}

async function writeTokenRevocationTombstone(tokenHash: string): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.set(`zequee:revoked:${tokenHash}`, "1", "EX", REVOCATION_TOMBSTONE_SECONDS);
    await redis.del(`zequee:sess:${tokenHash}`);
  } catch {
    // PostgreSQL remains authoritative
  }
}

export async function revokeCustomerSession(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  await dbQuery(
    `UPDATE commerce.customer_session
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL;`,
    [tokenHash],
    { retryTransient: false }
  );

  await writeTokenRevocationTombstone(tokenHash);
}

export async function revokeCustomerSessionById(
  sessionId: string,
  customerId: string
): Promise<boolean> {
  const res = await dbQuery<{ token_hash: string }>(
    `UPDATE commerce.customer_session
     SET revoked_at = NOW()
     WHERE id = $1 AND customer_id = $2 AND revoked_at IS NULL
     RETURNING token_hash;`,
    [sessionId, customerId],
    { retryTransient: false }
  );

  if (res.rows.length === 0) return false;
  await writeTokenRevocationTombstone(res.rows[0].token_hash);
  return true;
}

export async function syncCustomerRevocationToRedis(
  customerId: string,
  newEpoch: number,
  revokedTokenHashes: string[] = []
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.set(
      `zequee:custepoch:${customerId}`,
      String(newEpoch),
      "EX",
      REVOCATION_TOMBSTONE_SECONDS
    );
    await redis.set(
      `zequee:custrev:${customerId}`,
      String(Date.now()),
      "EX",
      REVOCATION_TOMBSTONE_SECONDS
    );
    for (const tokenHash of revokedTokenHashes) {
      await redis.set(`zequee:revoked:${tokenHash}`, "1", "EX", REVOCATION_TOMBSTONE_SECONDS);
      await redis.del(`zequee:sess:${tokenHash}`);
    }
  } catch {
    // PostgreSQL remains authoritative
  }
}

export async function revokeAllCustomerSessions(customerId: string): Promise<number> {
  const epochRes = await dbQuery<{ session_epoch: number }>(
    `UPDATE commerce.customer
     SET session_epoch = COALESCE(session_epoch, 1) + 1,
         updated_at = NOW()
     WHERE id = $1
     RETURNING session_epoch;`,
    [customerId],
    { retryTransient: false }
  );
  const newEpoch = Number(epochRes.rows[0]?.session_epoch ?? 2);

  const res = await dbQuery<{ token_hash: string }>(
    `UPDATE commerce.customer_session
     SET revoked_at = NOW()
     WHERE customer_id = $1 AND revoked_at IS NULL
     RETURNING token_hash;`,
    [customerId],
    { retryTransient: false }
  );

  await syncCustomerRevocationToRedis(
    customerId,
    newEpoch,
    res.rows.map((r) => r.token_hash)
  );

  return res.rows.length;
}
