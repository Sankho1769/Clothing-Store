import { NextRequest, NextResponse } from "next/server";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { withApiPipeline } from "@/lib/api/pipeline";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/search",
    lane: "search",
    rateLimit: {
      scope: "catalogue_search",
      maxPerWindow: Number(process.env.RATE_LIMIT_SEARCH_PER_MINUTE || 90),
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get("q") || "";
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
  }
);
