import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { logStructured } from "@/lib/observability/logger";

export const dynamic = "force-dynamic";

const MAX_CSP_REPORT_BYTES = 8 * 1024;

function sanitizeReportString(value: unknown, maxLen = 256): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.replace(/[\r\n\t\x00-\x1f]/g, "").slice(0, maxLen) || undefined;
}

export const POST = withApiPipeline(
  {
    routeName: "POST /api/security/csp-report",
    lane: "default",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "csp_report", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_CSP_REPORT_BYTES) {
      return new NextResponse(null, { status: 413 });
    }

    let rawText = "";
    try {
      rawText = await req.text();
    } catch {
      return new NextResponse(null, { status: 400 });
    }

    if (Buffer.byteLength(rawText, "utf8") > MAX_CSP_REPORT_BYTES) {
      return new NextResponse(null, { status: 413 });
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      const candidate = JSON.parse(rawText);
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      return new NextResponse(null, { status: 400 });
    }

    if (!parsed) {
      return new NextResponse(null, { status: 400 });
    }

    const legacy =
      parsed["csp-report"] && typeof parsed["csp-report"] === "object" && !Array.isArray(parsed["csp-report"])
        ? (parsed["csp-report"] as Record<string, unknown>)
        : parsed;

    logStructured("warn", "csp_violation_report", {
      documentUri: sanitizeReportString(legacy["document-uri"] ?? legacy["documentURL"]),
      violatedDirective: sanitizeReportString(
        legacy["violated-directive"] ?? legacy["effective-directive"] ?? legacy["effectiveDirective"]
      ),
      blockedUri: sanitizeReportString(legacy["blocked-uri"] ?? legacy["blockedURL"]),
      disposition: sanitizeReportString(legacy["disposition"], 32),
    });

    return new NextResponse(null, { status: 204 });
  }
);
