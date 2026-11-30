import { NextRequest, NextResponse } from "next/server";
import { PRODUCTS } from "@/lib/commerce/products-data";
import { z } from "zod";

const querySchema = z.object({
  department: z.enum(["women", "men", "kids"]).optional(),
  category: z.string().max(50).optional(),
  size: z.string().max(10).optional(),
  color: z.string().max(30).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sortBy: z.enum(["featured", "price-asc", "price-desc", "newest"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(16),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = querySchema.safeParse({
      department: searchParams.get("department") || undefined,
      category: searchParams.get("category") || undefined,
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

    const { department, category, size, color, minPrice, maxPrice, sortBy, page, limit } = parsed.data;

    let filtered = [...PRODUCTS];

    if (department) {
      filtered = filtered.filter((p) => p.department === department);
    }
    if (category && category !== "all") {
      filtered = filtered.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (size && size !== "all") {
      filtered = filtered.filter((p) => p.sizes.includes(size));
    }
    if (color && color !== "all") {
      filtered = filtered.filter((p) => p.colors.some((c) => c.name.toLowerCase() === color.toLowerCase()));
    }
    if (minPrice !== undefined) {
      filtered = filtered.filter((p) => p.basePriceUSD >= minPrice);
    }
    if (maxPrice !== undefined) {
      filtered = filtered.filter((p) => p.basePriceUSD <= maxPrice);
    }

    if (sortBy) {
      switch (sortBy) {
        case "price-asc":
          filtered.sort((a, b) => a.basePriceUSD - b.basePriceUSD);
          break;
        case "price-desc":
          filtered.sort((a, b) => b.basePriceUSD - a.basePriceUSD);
          break;
        case "newest":
          filtered.sort((a, b) => (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0));
          break;
        case "featured":
        default:
          filtered.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
          break;
      }
    }

    const total = filtered.length;
    const startIndex = (page - 1) * limit;
    const paginated = filtered.slice(startIndex, startIndex + limit);

    return NextResponse.json(
      {
        products: paginated,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
