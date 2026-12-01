import { NextRequest, NextResponse } from "next/server";
import { ProductRepository } from "@/lib/commerce/product-repository";

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug?.toLowerCase().trim();
    if (!slug || slug.length > 100 || !/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json({ error: "Invalid product identifier" }, { status: 400 });
    }

    const product = await ProductRepository.getProductBySlug(slug);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(
      { product },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/products/[slug]] Database query failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Catalogue service unavailable", code: "DB_UNAVAILABLE", status: 503 },
      { status: 503 }
    );
  }
}
