import { NextRequest, NextResponse } from "next/server";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const maxPerMin = Number(process.env.RATE_LIMIT_SEARCH_PER_MINUTE || 60);
    const rl = await enforceRateLimit(req, "catalogue_search", maxPerMin, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get("q") || "";

    // Server-side input sanitization & length limits
    const query = rawQuery.trim().slice(0, 80);
    if (!query) {
      return NextResponse.json({ query: "", results: [], count: 0 }, { status: 200 });
    }

    const results = await ProductRepository.searchProducts(query);
    const suggestion = CommerceService.getSearchSuggestion(query);

    return NextResponse.json(
      {
        query,
        suggestion,
        count: results.length,
        results,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/search] Database search failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Search service unavailable", code: "DB_UNAVAILABLE", status: 503 },
      { status: 503 }
    );
  }
}
