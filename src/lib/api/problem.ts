import { NextResponse } from "next/server";

/**
 * ============================================================================
 * ZEQUEE — RFC 9457 PROBLEM DETAILS ERROR SERIALIZER
 * Ensures predictable error contracts with zero leaked stack traces or secrets.
 * ============================================================================
 */

export interface ProblemDetailsOptions {
  status: number;
  title: string;
  code: string;
  detail?: string;
  correlationId?: string;
  issues?: string[];
  headers?: Record<string, string>;
}

export function problemResponse(opts: ProblemDetailsOptions): NextResponse {
  const body = {
    type: `https://zequee.fashion/problems/${opts.code.toLowerCase()}`,
    title: opts.title,
    error: opts.detail || opts.title, // Backward-compatible field for existing frontend clients
    code: opts.code,
    status: opts.status,
    ...(opts.detail ? { detail: opts.detail } : {}),
    ...(opts.issues && opts.issues.length > 0 ? { issues: opts.issues } : {}),
    ...(opts.correlationId ? { correlationId: opts.correlationId } : {}),
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(body, {
    status: opts.status,
    headers: {
      "Content-Type": "application/problem+json",
      ...(opts.correlationId ? { "X-Correlation-ID": opts.correlationId } : {}),
      ...(opts.headers ?? {}),
    },
  });
}

export class AppApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly title: string,
    public readonly detail?: string,
    public readonly headers?: Record<string, string>
  ) {
    super(detail || title);
    this.name = "AppApiError";
  }
}
