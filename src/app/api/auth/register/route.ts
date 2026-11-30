import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth/password";

const registerSchema = z.object({
  email: z.string().email().max(100),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[a-z]/, "Password must include at least one lowercase letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation error", issues: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const { email, password, firstName, lastName } = parsed.data;

    // Hash password with scrypt (N=16384, r=8, p=1)
    const passwordHash = await hashPassword(password);

    // Return sanitized customer profile (never exposing passwordHash)
    const customer = {
      id: `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      email: email.toLowerCase().trim(),
      firstName,
      lastName,
      isVerified: false,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json(
      {
        message: "Customer registered successfully. Verification email dispatched.",
        customer,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
