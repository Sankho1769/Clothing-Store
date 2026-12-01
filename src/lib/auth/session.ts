import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { getClientIp, hashIdentifier } from "@/lib/security/http";

/**
 * ============================================================================
 * ZEQUEE — DATABASE-BACKED CUSTOMER & GUEST SESSION MANAGER
 * - Opaque cryptographically random tokens (32 bytes / 256-bit entropy)
 * - Only SHA-256 token hashes are stored in PostgreSQL (commerce.customer_session)
 * - HTTP-only, SameSite=Strict cookies with real server-side revocation & TTL
 * ============================================================================
 */

export const CUSTOMER_SESSION_COOKIE = "zequee_session";
export const GUEST_CART_COOKIE = "zequee_cart";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedCustomer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  tier: string;
  isVerified: boolean;
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(32).toString("hex")}`;
}

export async function createCustomerSession(
  customerId: string,
  req: NextRequest
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateOpaqueToken("sess");
  const tokenHash = hashToken(rawToken);
  const sessionId = `sid_${crypto.randomBytes(12).toString("hex")}`;
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const ipHash = hashIdentifier(getClientIp(req));
  const userAgent = req.headers.get("user-agent")?.slice(0, 255) ?? null;

  await dbQuery(
    `INSERT INTO commerce.customer_session (
       id, customer_id, token_hash, ip_hash, user_agent, expires_at
     ) VALUES ($1, $2, $3, $4, $5, $6);`,
    [sessionId, customerId, tokenHash, ipHash, userAgent, expiresAt.toISOString()],
    { retryTransient: false }
  );

  return { rawToken, expiresAt };
}

function isSecureTransport(req?: NextRequest): boolean {
  if (req) {
    const xfProto = req.headers.get("x-forwarded-proto");
    if (xfProto) return xfProto.split(",")[0].trim() === "https";
    if (req.nextUrl.protocol === "https:") return true;
  }
  return Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"));
}

export function attachSessionCookie(res: NextResponse, rawToken: string, req?: NextRequest): void {
  res.cookies.set({
    name: CUSTOMER_SESSION_COOKIE,
    value: rawToken,
    httpOnly: true,
    secure: isSecureTransport(req),
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function attachGuestCartCookie(res: NextResponse, rawToken: string, req?: NextRequest): void {
  res.cookies.set({
    name: GUEST_CART_COOKIE,
    value: rawToken,
    httpOnly: true,
    secure: isSecureTransport(req),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  res.cookies.set({
    name: CUSTOMER_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    secure: isSecureTransport(req),
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export async function resolveCustomerFromRequest(
  req: NextRequest
): Promise<AuthenticatedCustomer | null> {
  const rawToken = req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!rawToken || !rawToken.startsWith("sess_")) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const res = await dbQuery<{
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    tier: string;
    is_verified: boolean;
  }>(
    `SELECT c.id, c.email, c.first_name, c.last_name, c.tier, c.is_verified
     FROM commerce.customer_session s
     JOIN commerce.customer c ON c.id = s.customer_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
     LIMIT 1;`,
    [tokenHash]
  );

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    tier: row.tier,
    isVerified: row.is_verified,
  };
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
}
