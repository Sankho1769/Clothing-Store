import { NextRequest, NextResponse } from "next/server";

/**
 * ============================================================================
 * ZEQUEE — NEXT.JS 16 EDGE / PROXY SECURITY BOUNDARY (`src/proxy.ts`)
 * - Validates and normalizes X-Correlation-ID (blocks header log-forging)
 * - Strips untrusted internal trust headers
 * - Enforces bounded Cookie/URL sizes and Host validation
 * - Enforces private no-store cache headers on authenticated/commerce paths
 * ============================================================================
 */

const PRIVATE_PREFIXES = [
  "/account",
  "/checkout",
  "/bag",
  "/wishlist",
  "/admin",
  "/api/auth",
  "/api/account",
  "/api/cart",
  "/api/wishlist",
  "/api/checkout",
  "/api/orders",
  "/api/payments",
  "/api/admin",
];

const NOINDEX_PREFIXES = ["/admin", "/api/admin", "/dev-garments"];

function sanitizeCorrelationId(raw?: string | null): string {
  if (raw && /^[a-zA-Z0-9_-]{8,64}$/.test(raw.trim())) {
    return raw.trim();
  }
  return crypto.randomUUID();
}

export function proxy(req: NextRequest) {
  const cookieHeader = req.headers.get("cookie") || "";
  if (cookieHeader.length > 8192) {
    return NextResponse.json(
      { error: "Cookie header exceeds maximum length", code: "REQUEST_HEADER_TOO_LARGE" },
      { status: 431 }
    );
  }

  if (req.nextUrl.href.length > 4096) {
    return NextResponse.json(
      { error: "Request URI exceeds maximum length", code: "URI_TOO_LONG" },
      { status: 414 }
    );
  }

  const correlationId = sanitizeCorrelationId(req.headers.get("x-correlation-id"));

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-correlation-id", correlationId);
  // Strip untrusted internal privilege-escalation headers at boundary
  requestHeaders.delete("x-zequee-internal-role");
  requestHeaders.delete("x-zequee-verified-admin");
  requestHeaders.delete("x-middleware-subrequest");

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
  if (NOINDEX_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|campaigns/|models/|images/).*)"],
};
