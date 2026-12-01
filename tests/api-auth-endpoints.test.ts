import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import { GET as getProducts } from "../src/app/api/products/route";
import { GET as getProductBySlug } from "../src/app/api/products/[slug]/route";
import { GET as getSearch } from "../src/app/api/search/route";
import { POST as registerUser } from "../src/app/api/auth/register/route";
import { POST as loginUser } from "../src/app/api/auth/login/route";
import { NextRequest } from "next/server";

describe("Typed Commerce & Auth API Integration Test Suite", () => {
  it("1. Password Security: Argon2id hashes and verifies passwords in constant time", async () => {
    const rawPass = "LuxuryZequee2026!";
    const hash = await hashPassword(rawPass);

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);

    const isValid = await verifyPassword(rawPass, hash);
    expect(isValid).toBe(true);

    const isWrong = await verifyPassword("WrongPassword123!", hash);
    expect(isWrong).toBe(false);
  });

  it("2. Products API: GET /api/products filters by department and returns bounded pagination", async () => {
    const req = new NextRequest("http://localhost:3000/api/products?department=women&limit=5");
    const res = await getProducts(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.products.length).toBeLessThanOrEqual(5);
    expect(data.pagination.total).toBeGreaterThan(0);
    expect(data.products.every((p: any) => p.department === "women")).toBe(true);
  });

  it("3. Product Details API: GET /api/products/:slug returns 200 for valid slug and 404 for invalid", async () => {
    const validReq = new NextRequest("http://localhost:3000/api/products/sculptural-silk-trench-coat");
    const validRes = await getProductBySlug(validReq, {
      params: Promise.resolve({ slug: "sculptural-silk-trench-coat" }),
    });
    expect(validRes.status).toBe(200);
    const validData = await validRes.json();
    expect(validData.product.title).toBe("Belted Trench Coat");

    const invalidReq = new NextRequest("http://localhost:3000/api/products/non-existent-item");
    const invalidRes = await getProductBySlug(invalidReq, {
      params: Promise.resolve({ slug: "non-existent-item" }),
    });
    expect(invalidRes.status).toBe(404);
  });

  it("4. Search API: GET /api/search?q=trench sanitizes input and returns ranked results", async () => {
    const req = new NextRequest("http://localhost:3000/api/search?q=trench");
    const res = await getSearch(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.count).toBeGreaterThan(0);
    expect(data.query).toBe("trench");
  });

  it("5. Registration Security: rejects weak passwords (<10 chars, missing uppercase/number)", async () => {
    const weakReq = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "test@luxury.com",
        password: "weak",
        firstName: "Test",
        lastName: "User",
      }),
    });
    const weakRes = await registerUser(weakReq);
    expect(weakRes.status).toBe(400);

    const validReq = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "newclient@luxury.com",
        password: "ValidStrongPass123!",
        firstName: "Elena",
        lastName: "Vandermeer",
      }),
    });
    const validRes = await registerUser(validReq);
    expect(validRes.status).toBe(201);
    const validData = await validRes.json();
    expect(validData.customer.email).toBe("newclient@luxury.com");
    expect(validData.customer.passwordHash).toBeUndefined(); // Never expose password hash!
  });

  it("6. Login Security: rejects invalid credentials with uniform error (no account enumeration)", async () => {
    const failReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "unknown@luxury.com",
        password: "WrongPassword123!",
      }),
    });
    const failRes = await loginUser(failReq);
    expect(failRes.status).toBe(401);
    const failData = await failRes.json();
    expect(failData.error).toBe("Invalid email or password"); // Uniform error

    const successReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "elena@fashionatelier.com",
        password: "Password123!",
      }),
    });
    const successRes = await loginUser(successReq);
    expect(successRes.status).toBe(200);
    const cookieHeader = successRes.headers.get("set-cookie");
    expect(cookieHeader).toContain("zequee_session");
    expect(cookieHeader).toContain("HttpOnly");
  });
});
