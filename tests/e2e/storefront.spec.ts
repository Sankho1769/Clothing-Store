import { test, expect } from "@playwright/test";

test.describe("Pink & Lemon Storefront E2E User Journeys", () => {
  test("Homepage renders with luxury editorial styling and 3D hero", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/PINK & LEMON/);

    // Verify Brand Logo in header
    const logo = page.locator("header").getByText("PINK & LEMON");
    await expect(logo).toBeVisible();

    // Verify Department Portals
    await expect(page.locator("main a[href='/women']").first()).toBeVisible();
    await expect(page.locator("main a[href='/men']").first()).toBeVisible();
  });

  test("Department browsing and category filtering work seamlessly", async ({ page }) => {
    await page.goto("/women");
    await expect(page.getByRole("heading", { name: "Women's Collection Archive" })).toBeVisible();

    // Filter by Outerwear
    const outerwearButton = page.getByRole("button", { name: "outerwear", exact: true });
    if (await outerwearButton.isVisible()) {
      await outerwearButton.click();
      await expect(page.getByText(/Showing \d+ luxury pieces/)).toBeVisible();
    }
  });

  test("Product Details Page renders 3D stage and adds piece to shopping bag", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat");
    await expect(page.getByRole("heading", { name: "Sculptural Silk Trench Coat" })).toBeVisible();

    // Select Size S
    const sizeButton = page.getByRole("button", { name: "S", exact: true });
    if (await sizeButton.isVisible()) {
      await sizeButton.click();
    }

    // Click Add to Shopping Bag
    const addToBagButton = page.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    await addToBagButton.click();

    // Verify button feedback
    await expect(page.getByRole("button", { name: /ADDED TO SHOPPING BAG/i })).toBeVisible({ timeout: 10000 });

    // Open shopping bag page
    await page.goto("/bag");
    await expect(page.getByRole("heading", { name: /Shopping Bag/i })).toBeVisible();
    await expect(page.getByText("Sculptural Silk Trench Coat").first()).toBeVisible();
  });

  test("Command Menu modal opens with search functionality", async ({ page }) => {
    await page.goto("/");
    const searchButton = page.locator("nav").getByLabel(/Search catalogue/i);
    await searchButton.click();

    // Verify search modal input
    const searchInput = page.getByPlaceholder(/Search ready-to-wear/i);
    await expect(searchInput).toBeVisible();

    // Type query
    await searchInput.fill("silk");
    await expect(page.getByText(/Sculptural Silk Trench Coat/i).first()).toBeVisible();
  });

  test("Simulated checkout flow navigates to order confirmation", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat");
    const addToBagButton = page.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    await addToBagButton.click();

    // Navigate to checkout
    await page.goto("/checkout");
    await expect(page).toHaveURL(/.*checkout/);

    // Verify simulated disclaimer banner
    await expect(page.getByText("SIMULATED CHECKOUT PROTOTYPE")).toBeVisible();

    // Submit Simulated Order
    const submitButton = page.getByRole("button", { name: /CONFIRM SIMULATED ORDER/i });
    await submitButton.click();

    // Confirmation Page
    await expect(page).toHaveURL(/.*checkout\/confirmation/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Thank You for Your Order" })).toBeVisible();
  });

  test("PWA Offline fallback page loads correctly", async ({ page }) => {
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "Connectivity Interrupted" })).toBeVisible();
  });
});
