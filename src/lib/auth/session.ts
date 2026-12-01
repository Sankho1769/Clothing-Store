import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { getRedisClient } from "@/lib/cache/redis";
import { getClientIp, hashIdentifier } from "@/lib/security/http";

/**
 * ============================================================================
 * ZEQUEE — SERVER-MANAGED CUSTOMER & GUEST SESSION ARCHITECTURE
 * - 256-bit CSPRNG opaque tokens; only SHA-256 hashes persisted in PostgreSQL
 * - Production HTTPS uses __Host-zequee_session (HttpOnly, Secure, Path=/, SameSite=Lax)
 * - Enforces idle timeout (30m) + absolute timeout (24h standard / 30d remember-me)
 * - Throttles last_active_at DB writes to >= 5-minute intervals (low write amplification)
 * - Race-safe Redis acceleration with monotonic revocation markers + DB bypass for sensitive ops
 * ============================================================================
 */

export const CUSTOMER_SESSION_COOKIE = "zequee_session";
export const HOST_SESSION_COOKIE = "__Host-zequee_session";
export const GUEST_CART_COOKIE = "zequee_cart";

const IDLE_MINUTES = Number(process.env.SESSION_IDLE_MINUTES || 30);
const ABSOLUTE_HOURS = Number(process.env.SESSION_ABSOLUTE_HOURS || 24);
const REMEMBER_ME_DAYS = Number(process.env.SESSION_REMEMBER_ME_DAYS || 30);
const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;
const REDIS_SESSION_CACHE_SECONDS = 60;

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
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(32).toString("hex")}`;
}

export function isSecureTransport(req?: NextRequest): boolean {
  if (req) {
    const xfProto = req.headers.get("x-forwarded-proto");
    if (xfProto) return xfProto.split(",")[0].trim() === "https";
    if (req.nextUrl.protocol === "https:") return true;
  }
  return Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"));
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
): Promise<{ rawToken: string; sessionId: string; expiresAt: Date }> {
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

  await dbQuery(
    `INSERT INTO commerce.customer_session (
       id, customer_id, token_hash, ip_hash, user_agent,
       expires_at, idle_expires_at, absolute_expires_at, last_active_at, aal, auth_time
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, NOW());`,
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
    ],
    { retryTransient: false }
  );

  return { rawToken, sessionId, expiresAt: absoluteExpiresAt };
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

  // Check race-safe revocation tombstones even before cache lookup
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
          const custRevRaw = await redis.get(`zequee:custrev:${cached.id}`);
          if (custRevRaw && Number(custRevRaw) >= cached.createdAtMs) {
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
  }>(
    `SELECT s.id AS session_id,
            c.id, c.email, c.first_name, c.last_name, c.tier, c.is_verified,
            s.aal, s.auth_time, s.last_active_at, s.idle_expires_at, s.absolute_expires_at, s.created_at
     FROM commerce.customer_session s
     JOIN commerce.customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.idle_expires_at > NOW()
       AND s.absolute_expires_at > NOW()
       AND s.expires_at > NOW()
     LIMIT 1;`,
    [tokenHash]
  );

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  const lastActiveMs = new Date(row.last_active_at).getTime();

  // Throttle sliding idle updates to >= 5-minute intervals to prevent write amplification
  if (Date.now() - lastActiveMs > ACTIVITY_THROTTLE_MS) {
    const nextIdle = new Date(Date.now() + IDLE_MINUTES * 60 * 1000).toISOString();
    await dbQuery(
      `UPDATE commerce.customer_session
       SET last_active_at = NOW(), idle_expires_at = $1
       WHERE id = $2 AND revoked_at IS NULL;`,
      [nextIdle, row.session_id],
      { retryTransient: false }
    ).catch(() => {});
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
  };

  // Double-check revocation wasn't written while PostgreSQL query ran
  if (redis) {
    try {
      const revokedMarker = await redis.get(`zequee:revoked:${tokenHash}`);
      if (!revokedMarker) {
        await redis.set(
          `zequee:sess:${tokenHash}`,
          JSON.stringify({
            ...customer,
            idleExpiresAtMs: new Date(row.idle_expires_at).getTime(),
            absoluteExpiresAtMs: new Date(row.absolute_expires_at).getTime(),
            createdAtMs: new Date(row.created_at).getTime(),
          }),
          "EX",
          REDIS_SESSION_CACHE_SECONDS
        );
      }
    } catch {
      // Non-fatal cache write failure
    }
  }

  return customer;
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

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`zequee:revoked:${tokenHash}`, "1", "EX", ABSOLUTE_HOURS * 3600);
      await redis.del(`zequee:sess:${tokenHash}`);
    } catch {
      // PostgreSQL authority already marked revoked_at = NOW()
    }
  }
}

export async function revokeAllCustomerSessions(customerId: string): Promise<number> {
  const res = await dbQuery<{ token_hash: string }>(
    `UPDATE commerce.customer_session
     SET revoked_at = NOW()
     WHERE customer_id = $1 AND revoked_at IS NULL
     RETURNING token_hash;`,
    [customerId],
    { retryTransient: false }
  );

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`zequee:custrev:${customerId}`, String(Date.now()), "EX", REMEMBER_ME_DAYS * 86400);
      for (const r of res.rows) {
        await redis.set(`zequee:revoked:${r.token_hash}`, "1", "EX", ABSOLUTE_HOURS * 3600);
        await redis.del(`zequee:sess:${r.token_hash}`);
      }
    } catch {
      // PostgreSQL remains authoritative
    }
  }

  return res.rows.length;
}
