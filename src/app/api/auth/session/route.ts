import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { resolveCustomerFromRequest } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/auth/session",
    lane: "auth",
    privateResponse: true,
    rateLimit: {
      scope: "auth_session",
      maxPerWindow: 120,
      windowSeconds: 60,
      preferActorScope: true,
    },
  },
  async (req: NextRequest) => {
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
  }
);
