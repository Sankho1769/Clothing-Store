import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ProductRepository } from "@/lib/commerce/product-repository";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  return withApiPipeline(
    {
      routeName: "GET /api/products/[slug]",
      lane: "catalog",
      rateLimit: {
        scope: "products_detail",
        maxPerWindow: 240,
        windowSeconds: 60,
        preferActorScope: true,
      },
    },
    async () => {
      const { slug: rawSlug } = await context.params;
      const slug = rawSlug?.toLowerCase().trim();
      if (!slug || slug.length > 100 || !/^[a-z0-9-]+$/.test(slug)) {
        throw new AppApiError(400, "INVALID_PRODUCT_SLUG", "Invalid product identifier");
      }

      const product = await ProductRepository.getProductBySlug(slug);
      if (!product) {
        throw new AppApiError(404, "PRODUCT_NOT_FOUND", "Product not found");
      }

      const jsonString = JSON.stringify({ product });
      const etag = `W/"${crypto.createHash("sha256").update(jsonString).digest("hex").slice(0, 16)}"`;
      if (req.headers.get("if-none-match") === etag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            ETag: etag,
            "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
          },
        });
      }

      return new NextResponse(jsonString, {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ETag: etag,
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        },
      });
    }
  )(req);
}
