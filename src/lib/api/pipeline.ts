import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthCapacityError } from "@/lib/auth/password";
import { getPgPoolStats } from "@/lib/db/pool";
import {
  enforceRateLimit,
  verifyAllowedHost,
  verifyAllowedOrigin,
} from "@/lib/security/http";
import { generateCorrelationId, logStructured, Metrics } from "@/lib/observability/logger";
import { AppApiError, problemResponse } from "./problem";

/**
 * ============================================================================
 * ZEQUEE — CENTRALIZED API REQUEST PIPELINE
 * - Partitioned workload admission lanes derived from PG pool capacity
 * - Guaranteed once-only counter cleanup on finish, timeout, exception, or abort
 * - Stream-bounded JSON reading (blocks chunked payload OOM without trusting Content-Length)
 * - Prototype-pollution scrubbing, strict Zod parsing, Host/Fetch-Metadata/Origin CSRF
 * - Request cancellation propagation via AbortSignal + bounded route timeout
 * - RFC 9457 error serialization & private no-store cache safety headers
 * ============================================================================
 */

export type AdmissionLane =
  | "catalog"
  | "search"
  | "auth"
  | "cart"
  | "checkout"
  | "admin"
  | "webhook"
  | "default";

const PG_POOL_MAX = Math.max(10, Number(process.env.PG_POOL_MAX || 25));
const GLOBAL_MAX_INFLIGHT = Number(
  process.env.MAX_INFLIGHT_REQUESTS || Math.max(80, Math.min(200, PG_POOL_MAX * 6))
);
const DEFAULT_REQUEST_TIMEOUT_MS = Number(process.env.API_REQUEST_TIMEOUT_MS || 15_000);

const LANE_LIMITS: Record<AdmissionLane, number> = {
  catalog: Number(process.env.LANE_LIMIT_CATALOG || 80),
  search: Number(process.env.LANE_LIMIT_SEARCH || 25),
  auth: Number(process.env.LANE_LIMIT_AUTH || 20),
  cart: Number(process.env.LANE_LIMIT_CART || 60),
  checkout: Number(process.env.LANE_LIMIT_CHECKOUT || 40),
  admin: Number(process.env.LANE_LIMIT_ADMIN || 12),
  webhook: Number(process.env.LANE_LIMIT_WEBHOOK || 40),
  default: Number(process.env.LANE_LIMIT_DEFAULT || 60),
};

let globalInflightRequests = 0;
const laneInflightCounters: Record<AdmissionLane, number> = {
  catalog: 0,
  search: 0,
  auth: 0,
  cart: 0,
  checkout: 0,
  admin: 0,
  webhook: 0,
  default: 0,
};

export function getAdmissionStats() {
  return {
    globalInflightRequests,
    globalMaxInflight: GLOBAL_MAX_INFLIGHT,
    lanes: { ...laneInflightCounters },
    laneLimits: { ...LANE_LIMITS },
  };
}

function scrubPrototypeKeys(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrubPrototypeKeys(v, depth + 1));

  const safeObj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") {
      continue;
    }
    safeObj[k] = scrubPrototypeKeys(v, depth + 1);
  }
  return safeObj;
}

/**
 * Reads a streamed/chunked request body incrementally with a hard cumulative byte cap
 * so oversized chunked streams without Content-Length fail fast with HTTP 413.
 */
export async function readBoundedText(
  req: NextRequest,
  maxBytes: number
): Promise<string> {
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum size limit");
  }

  if (req.signal?.aborted) {
    throw new AppApiError(499, "REQUEST_ABORTED", "Client aborted request");
  }

  const stream = req.body;
  if (!stream) {
    const text = await req.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum size limit");
    }
    return text;
  }

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      if (req.signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new AppApiError(499, "REQUEST_ABORTED", "Client aborted request");
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum size limit");
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export async function parseBoundedJsonBody<TSchema extends z.ZodType>(
  req: NextRequest,
  schema: TSchema,
  options: { maxBytes?: number; allowEmpty?: boolean; correlationId?: string } = {}
): Promise<z.infer<TSchema>> {
  const maxBytes = options.maxBytes ?? 32 * 1024;
  const contentType = req.headers.get("content-type")?.toLowerCase() || "";
  if (contentType && !contentType.includes("application/json")) {
    throw new AppApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
  }

  const rawText = await readBoundedText(req, maxBytes);

  if (!rawText.trim()) {
    if (options.allowEmpty) {
      const emptyParsed = schema.safeParse({});
      if (emptyParsed.success) return emptyParsed.data;
    }
    throw new AppApiError(400, "INVALID_JSON", "Request body cannot be empty");
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    throw new AppApiError(400, "INVALID_JSON", "Malformed JSON request payload");
  }

  const scrubbed = scrubPrototypeKeys(rawJson);
  const parsed = schema.safeParse(scrubbed);
  if (!parsed.success) {
    throw new AppApiError(
      400,
      "VALIDATION_ERROR",
      "Input validation failed",
      parsed.error.issues.map((i) => i.message).join("; ")
    );
  }

  return parsed.data;
}

export interface ApiPipelineOptions {
  routeName: string;
  lane?: AdmissionLane;
  timeoutMs?: number;
  requireCsrf?: boolean;
  privateResponse?: boolean;
  rateLimit?: {
    scope: string;
    maxPerWindow: number;
    windowSeconds: number;
    preferActorScope?: boolean;
  };
}

export interface ApiRequestContext {
  correlationId: string;
  signal: AbortSignal;
}

export function withApiPipeline(
  options: ApiPipelineOptions,
  handler: (req: NextRequest, ctx: ApiRequestContext) => Promise<NextResponse>
) {
  const lane: AdmissionLane = options.lane ?? "default";
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;

  return async (req: NextRequest): Promise<NextResponse> => {
    const correlationId = generateCorrelationId(req.headers.get("x-correlation-id"));
    const startedAt = performance.now();

    if (!verifyAllowedHost(req)) {
      return problemResponse({
        status: 400,
        title: "Invalid or untrusted Host header",
        code: "INVALID_HOST_HEADER",
        correlationId,
      });
    }

    const laneLimit = LANE_LIMITS[lane];
    const poolStats = getPgPoolStats();
    const poolSaturated =
      poolStats.waitingCount >= PG_POOL_MAX &&
      lane !== "checkout" &&
      lane !== "webhook";

    if (
      globalInflightRequests >= GLOBAL_MAX_INFLIGHT ||
      laneInflightCounters[lane] >= laneLimit ||
      poolSaturated
    ) {
      Metrics.incError();
      return problemResponse({
        status: 503,
        title: "Service temporarily overloaded",
        code: poolSaturated ? "ADMISSION_POOL_BACKPRESSURE" : "ADMISSION_LIMIT_EXCEEDED",
        detail: `Admission lane '${lane}' at safe capacity`,
        correlationId,
        headers: { "Retry-After": "1" },
      });
    }

    globalInflightRequests++;
    laneInflightCounters[lane]++;
    Metrics.incRequest();

    let released = false;
    const releasePermits = () => {
      if (released) return;
      released = true;
      globalInflightRequests = Math.max(0, globalInflightRequests - 1);
      laneInflightCounters[lane] = Math.max(0, laneInflightCounters[lane] - 1);
      Metrics.decActive();
    };

    const controller = new AbortController();
    const onParentAbort = () => controller.abort();
    req.signal?.addEventListener("abort", onParentAbort, { once: true });

    let timeoutHandle: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        controller.abort();
        reject(
          new AppApiError(
            504,
            "REQUEST_TIMEOUT",
            "Request timed out before completion"
          )
        );
      }, timeoutMs);
    });
    // Prevent spurious UnhandledPromiseRejection if execution exits early
    timeoutPromise.catch(() => {});

    const execPromise = (async () => {
      if (options.requireCsrf) {
        const fetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
        if (fetchSite === "cross-site" || !verifyAllowedOrigin(req)) {
          return problemResponse({
            status: 403,
            title: "Cross-origin request rejected",
            code: "CSRF_ORIGIN_MISMATCH",
            correlationId,
          });
        }
      }

      if (options.rateLimit) {
        const rawActorCookie = options.rateLimit.preferActorScope
          ? req.cookies.get("__Host-zequee_session")?.value ||
            req.cookies.get("zequee_session")?.value ||
            req.cookies.get("zequee_cart")?.value ||
            null
          : null;
        // Reject trivially short/forged junk cookies from creating unique actor buckets
        const actorCookie =
          rawActorCookie && /^(sess|gcart)_[0-9a-f]{32,128}$/i.test(rawActorCookie)
            ? rawActorCookie
            : null;

        const rl = await enforceRateLimit(
          req,
          options.rateLimit.scope,
          options.rateLimit.maxPerWindow,
          options.rateLimit.windowSeconds,
          { actorKey: actorCookie }
        );
        if (!rl.allowed) {
          Metrics.incRateLimited();
          return problemResponse({
            status: 429,
            title: "Too many requests",
            code: "RATE_LIMIT_EXCEEDED",
            detail: "Too many requests. Please wait before trying again.",
            correlationId,
            headers: { "Retry-After": String(rl.retryAfterSeconds) },
          });
        }
      }

      return handler(req, { correlationId, signal: controller.signal });
    })();
    execPromise.catch(() => {});

    try {
      const response = await Promise.race([execPromise, timeoutPromise]);

      response.headers.set("X-Correlation-ID", correlationId);

      if (options.privateResponse) {
        response.headers.set("Cache-Control", "private, no-store, max-age=0");
        response.headers.set("Pragma", "no-cache");
        response.headers.set("Vary", "Cookie");
      }

      const durationMs = Number((performance.now() - startedAt).toFixed(2));
      logStructured("info", "api_request_completed", {
        route: options.routeName,
        lane,
        method: req.method,
        status: response.status,
        durationMs,
        correlationId,
      });

      return response;
    } catch (err) {
      Metrics.incError();
      if (err instanceof AppApiError) {
        return problemResponse({
          status: err.status,
          title: err.title,
          code: err.code,
          detail: err.detail,
          correlationId,
          headers: err.headers,
        });
      }
      if (err instanceof AuthCapacityError) {
        return problemResponse({
          status: 503,
          title: "Authentication service busy",
          code: "AUTH_CAPACITY_EXCEEDED",
          detail: err.message,
          correlationId,
          headers: { "Retry-After": "2" },
        });
      }

      logStructured("error", "api_request_failed", {
        route: options.routeName,
        lane,
        method: req.method,
        correlationId,
        errorMessage: err instanceof Error ? err.message : "Unhandled error",
      });

      return problemResponse({
        status: 503,
        title: "Service temporarily unavailable",
        code: "INTERNAL_SERVICE_UNAVAILABLE",
        detail: "An internal dependency is unavailable. Please retry cleanly.",
        correlationId,
      });
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      req.signal?.removeEventListener("abort", onParentAbort);
      // Wait briefly for aborted DB rollback/socket release before freeing admission permit
      await Promise.race([
        execPromise.catch(() => {}),
        new Promise((r) => setTimeout(r, 250)),
      ]);
      releasePermits();
    }
  };
}
