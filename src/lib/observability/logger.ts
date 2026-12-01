import crypto from "crypto";

/**
 * ============================================================================
 * ZEQUEE — STRUCTURED LOGGER & LOW-CARDINALITY TELEMETRY METRICS
 * - Redacts secrets, cookies, passwords, and tokens automatically
 * - Emits structured JSON logs with correlation IDs
 * - Tracks in-process metrics without high-cardinality customer/cart labels
 * ============================================================================
 */

const REDACTED_KEYS = new Set([
  "password",
  "newpassword",
  "passwordhash",
  "password_hash",
  "cookie",
  "set-cookie",
  "authorization",
  "token",
  "secret",
  "totp",
  "stripe-signature",
  "x-zequee-payment-signature",
]);

function sanitizeValue(val: unknown, depth = 0): unknown {
  if (depth > 4 || val === null || val === undefined) return val;
  if (typeof val === "string") {
    return val.length > 500 ? `${val.slice(0, 500)}...[truncated]` : val;
  }
  if (typeof val !== "object") return val;
  if (Array.isArray(val)) return val.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));

  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      clean[k] = "[REDACTED]";
    } else {
      clean[k] = sanitizeValue(v, depth + 1);
    }
  }
  return clean;
}

export function generateCorrelationId(existing?: string | null): string {
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing.trim())) {
    return existing.trim();
  }
  return crypto.randomUUID();
}

export function logStructured(
  level: "info" | "warn" | "error",
  event: string,
  fields: Record<string, unknown> = {}
): void {
  if (process.env.NODE_ENV === "test" && level === "info") {
    return;
  }
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: "zequee-api",
    event,
    ...(sanitizeValue(fields) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

interface TelemetryState {
  requestsTotal: number;
  errorsTotal: number;
  rateLimitedTotal: number;
  cacheHits: number;
  cacheMisses: number;
  dbQueriesTotal: number;
  activeRequests: number;
}

const g = globalThis as unknown as { __zequeeMetrics?: TelemetryState };
if (!g.__zequeeMetrics) {
  g.__zequeeMetrics = {
    requestsTotal: 0,
    errorsTotal: 0,
    rateLimitedTotal: 0,
    cacheHits: 0,
    cacheMisses: 0,
    dbQueriesTotal: 0,
    activeRequests: 0,
  };
}

export const Metrics = {
  incRequest() {
    g.__zequeeMetrics!.requestsTotal++;
    g.__zequeeMetrics!.activeRequests++;
  },
  decActive() {
    g.__zequeeMetrics!.activeRequests = Math.max(0, g.__zequeeMetrics!.activeRequests - 1);
  },
  incError() {
    g.__zequeeMetrics!.errorsTotal++;
  },
  incRateLimited() {
    g.__zequeeMetrics!.rateLimitedTotal++;
  },
  incCacheHit() {
    g.__zequeeMetrics!.cacheHits++;
  },
  incCacheMiss() {
    g.__zequeeMetrics!.cacheMisses++;
  },
  incDbQuery() {
    g.__zequeeMetrics!.dbQueriesTotal++;
  },
  snapshot(): TelemetryState {
    return { ...g.__zequeeMetrics! };
  },
};
