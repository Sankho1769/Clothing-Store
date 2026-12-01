import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AuthCapacityError } from "@/lib/auth/password";
import {
  enforceRateLimit,
  verifyAllowedOrigin,
} from "@/lib/security/http";
import { generateCorrelationId, logStructured, Metrics } from "@/lib/observability/logger";
import { AppApiError, problemResponse } from "./problem";

/**
 * ============================================================================
 * ZEQUEE — CENTRALIZED API REQUEST PIPELINE
 * Provides bounded request size, prototype-pollution scrubbing, admission
 * control, Fetch Metadata / Origin CSRF validation, rate limiting, RFC 9457
 * error serialization, private cache safety headers, and structured telemetry.
 * ============================================================================
 */

const MAX_INFLIGHT_REQUESTS = Number(process.env.MAX_INFLIGHT_REQUESTS || 400);
let inflightRequests = 0;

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

export async function parseBoundedJsonBody<TSchema extends z.ZodTypeAny>(
  req: NextRequest,
  schema: TSchema,
  options: { maxBytes?: number; allowEmpty?: boolean; correlationId?: string } = {}
): Promise<z.infer<TSchema>> {
  const maxBytes = options.maxBytes ?? 32 * 1024;
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum size limit");
  }

  const contentType = req.headers.get("content-type")?.toLowerCase() || "";
  if (contentType && !contentType.includes("application/json")) {
    throw new AppApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
  }

  const rawText = await req.text();
  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new AppApiError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds maximum size limit");
  }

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
  requireCsrf?: boolean;
  privateResponse?: boolean;
  rateLimit?: {
    scope: string;
    maxPerWindow: number;
    windowSeconds: number;
  };
}

export interface ApiRequestContext {
  correlationId: string;
}

export function withApiPipeline(
  options: ApiPipelineOptions,
  handler: (req: NextRequest, ctx: ApiRequestContext) => Promise<NextResponse>
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const correlationId = generateCorrelationId(req.headers.get("x-correlation-id"));
    const startedAt = performance.now();

    if (inflightRequests >= MAX_INFLIGHT_REQUESTS) {
      Metrics.incError();
      return problemResponse({
        status: 503,
        title: "Service temporarily overloaded",
        code: "ADMISSION_LIMIT_EXCEEDED",
        correlationId,
        headers: { "Retry-After": "1" },
      });
    }

    inflightRequests++;
    Metrics.incRequest();

    try {
      // 1. Fetch Metadata + Origin CSRF protection on state-changing routes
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

      // 2. Distributed rate limiting before expensive cryptographic or DB work
      if (options.rateLimit) {
        const rl = await enforceRateLimit(
          req,
          options.rateLimit.scope,
          options.rateLimit.maxPerWindow,
          options.rateLimit.windowSeconds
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

      const response = await handler(req, { correlationId });
      response.headers.set("X-Correlation-ID", correlationId);

      if (options.privateResponse) {
        response.headers.set("Cache-Control", "private, no-store, max-age=0");
        response.headers.set("Pragma", "no-cache");
        response.headers.set("Vary", "Cookie");
      }

      const durationMs = Number((performance.now() - startedAt).toFixed(2));
      logStructured("info", "api_request_completed", {
        route: options.routeName,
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
      inflightRequests = Math.max(0, inflightRequests - 1);
      Metrics.decActive();
    }
  };
}
