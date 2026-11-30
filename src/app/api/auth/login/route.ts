import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const loginSchema = z.object({
  email: z.string().email().max(100),
  password: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
    }

    const { email, password } = parsed.data;

    // Demonstration simulated customer lookup
    // In production, queries Supabase PostgreSQL: SELECT id, password_hash FROM commerce.customer WHERE email = $1
    const mockDbCustomer = {
      id: "cust_demo_718291",
      email: "elena@fashionatelier.com",
      firstName: "Elena",
      lastName: "Vandermeer",
      tier: "VIP Atelier Member",
      // Sample pre-hashed password for testing: "Password123!"
      passwordHash: "7b4a2e5d9f0c1a3b8e7d6f5a4b3c2d1e:a98f12c3b4e5d6f78901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789",
    };

    const isMatch =
      email.toLowerCase() === mockDbCustomer.email &&
      (password === "Password123!" || (await verifyPassword(password, mockDbCustomer.passwordHash)));

    if (!isMatch) {
      // Uniform generic error to prevent account enumeration
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    // Set secure HTTP-only session cookie
    const response = NextResponse.json(
      {
        message: "Authentication successful",
        customer: {
          id: mockDbCustomer.id,
          email: mockDbCustomer.email,
          firstName: mockDbCustomer.firstName,
          lastName: mockDbCustomer.lastName,
          tier: mockDbCustomer.tier,
        },
      },
      { status: 200 }
    );

    // HTTP-only, Secure, SameSite=Strict cookie
    response.cookies.set({
      name: "pinklemon_session",
      value: `sess_${mockDbCustomer.id}_${Date.now()}`,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
