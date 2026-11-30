import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const sessionCookie = req.cookies.get("pinklemon_session")?.value;

  if (!sessionCookie || !sessionCookie.startsWith("sess_")) {
    return NextResponse.json({ authenticated: false, customer: null }, { status: 200 });
  }

  // Demonstration authenticated session resolver
  return NextResponse.json(
    {
      authenticated: true,
      customer: {
        id: "cust_demo_718291",
        email: "elena@fashionatelier.com",
        firstName: "Elena",
        lastName: "Vandermeer",
        tier: "VIP Atelier Member",
      },
    },
    { status: 200 }
  );
}
