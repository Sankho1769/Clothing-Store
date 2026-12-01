import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";

export const dynamic = "force-dynamic";

const querySchema = z
  .object({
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
    summary: z.enum(["true", "false"]).optional(),
  })
  .strict();

export const GET = withApiPipeline(
  {
    routeName: "GET /api/products",
    lane: "catalog",
    rateLimit: {
      scope: "products_list",
      maxPerWindow: 240,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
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
      summary: searchParams.get("summary") || undefined,
    });

    if (!parsed.success) {
      throw new AppApiError(
        400,
        "INVALID_QUERY_PARAMETERS",
        "Invalid query parameters",
        parsed.error.issues.map((i) => i.message).join("; ")
      );
    }

    const data = await ProductRepository.listProducts({
      ...parsed.data,
      summary: parsed.data.summary === "true",
    });

    const jsonString = JSON.stringify(data);
    const etag = `W/"${crypto.createHash("sha256").update(jsonString).digest("hex").slice(0, 16)}"`;
    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      });
    }

    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ETag: etag,
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  }
);
