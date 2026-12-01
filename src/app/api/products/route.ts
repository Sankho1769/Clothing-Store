import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { enforceRateLimit, rateLimitedResponse } from "@/lib/security/http";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  department: z.enum(["women", "men", "kids"]).optional(),
  category: z.string().max(50).optional(),
  collection: z.string().max(80).optional(),
  size: z.string().max(10).optional(),
  color: z.string().max(30).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sortBy: z.enum(["featured", "price-asc", "price-desc", "newest"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(16),
});

export async function GET(req: NextRequest) {
  try {
    const rl = await enforceRateLimit(req, "products_list", 120, 60);
    if (!rl.allowed) return rateLimitedResponse(rl.retryAfterSeconds);

    const { searchParams } = new URL(req.url);
    const parsed = querySchema.safeParse({
      department: searchParams.get("department") || undefined,
      category: searchParams.get("category") || undefined,
      collection: searchParams.get("collection") || undefined,
      size: searchParams.get("size") || undefined,
      color: searchParams.get("color") || undefined,
      minPrice: searchParams.get("minPrice") || undefined,
      maxPrice: searchParams.get("maxPrice") || undefined,
      sortBy: searchParams.get("sortBy") || undefined,
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 16,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid query parameters", details: parsed.error.issues },
        { status: 400 }
      );
    }

    const data = await ProductRepository.listProducts(parsed.data);

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    console.error("[GET /api/products] Database query failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Catalogue service unavailable", code: "DB_UNAVAILABLE", status: 503 },
      { status: 503 }
    );
  }
}
