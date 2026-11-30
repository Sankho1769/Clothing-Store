import { NextRequest, NextResponse } from "next/server";
import { CommerceService } from "@/lib/commerce/commerce-service";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get("q") || "";

    // Server-side input sanitization & length limits
    const query = rawQuery.trim().slice(0, 80);
    if (!query) {
      return NextResponse.json({ query: "", results: [], count: 0 }, { status: 200 });
    }

    const results = CommerceService.search(query);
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
  } catch (err: any) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
