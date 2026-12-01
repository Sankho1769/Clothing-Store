import { NextRequest, NextResponse } from "next/server";

/**
 * ============================================================================
 * ZEQUEE — EDGE-SAFE SECURITY & CORRELATION MIDDLEWARE
 * - Runs cleanly in Next.js Edge runtime (Web Crypto only; no Node pg/fs/crypto)
 * - Propagates X-Correlation-ID and strips spoofed internal headers
 * - Enforces no-store privacy headers on authenticated/commerce paths
 * ============================================================================
 */

const PRIVATE_PREFIXES = [
  "/account",
  "/checkout",
  "/bag",
  "/wishlist",
  "/api/auth",
  "/api/account",
  "/api/cart",
  "/api/wishlist",
  "/api/checkout",
  "/api/payments",
  "/api/admin",
];

export function middleware(req: NextRequest) {
  const correlationId = req.headers.get("x-correlation-id") || crypto.randomUUID();

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-correlation-id", correlationId);
  // Strip untrusted internal privilege escalation headers
  requestHeaders.delete("x-zequee-internal-role");
  requestHeaders.delete("x-zequee-verified-admin");

  const res = NextResponse.next({
    request: { headers: requestHeaders },
  });

  res.headers.set("X-Correlation-ID", correlationId);

  const pathname = req.nextUrl.pathname;
  if (PRIVATE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    res.headers.set("Cache-Control", "private, no-store, max-age=0");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Vary", "Cookie");
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|campaigns/|models/|images/).*)"],
};
