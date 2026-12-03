import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { getSandboxShippingQuotes } from "@/lib/shipping/provider";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/shipping/quotes",
    lane: "catalog",
    requireCsrf: false,
    rateLimit: { scope: "shipping_quotes", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const { searchParams } = new URL(req.url);
    const region = (searchParams.get("region") || "US").trim().slice(0, 4);
    const subtotalUsdCents = Math.max(
      0,
      Number(searchParams.get("subtotalUsdCents") || "0") || 0
    );
    const quotes = getSandboxShippingQuotes({ regionCode: region, subtotalUsdCents });
    return NextResponse.json({ regionCode: region.toUpperCase(), quotes }, { status: 200 });
  }
);
