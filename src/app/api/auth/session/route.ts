import { NextRequest, NextResponse } from "next/server";
import { resolveCustomerFromRequest } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const customer = await resolveCustomerFromRequest(req);

    if (!customer) {
      return NextResponse.json({ authenticated: false, customer: null }, { status: 200 });
    }

    return NextResponse.json(
      {
        authenticated: true,
        customer,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[GET /api/auth/session] Failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Session service unavailable" }, { status: 503 });
  }
}
