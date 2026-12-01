import { NextResponse } from "next/server";
import { ZEQUEE_OPENAPI_SPEC } from "@/lib/api/openapi";

export async function GET() {
  return NextResponse.json(ZEQUEE_OPENAPI_SPEC, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=3600",
    },
  });
}
