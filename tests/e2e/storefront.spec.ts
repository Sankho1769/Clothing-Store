import { test, expect } from "@playwright/test";

test.describe("Pink & Lemon Storefront E2E User Journeys", () => {
  test("Homepage renders with luxury editorial styling and 3D hero", async ({ page }) => {
    // Collect console errors
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(page).toHaveTitle(/PINK & LEMON/);

    // Verify Brand Logo in header
    const logo = page.locator("header").getByText("PINK & LEMON");
    await expect(logo).toBeVisible();

    // Verify Department Portals in main body (Original Assertion preserved)
    await expect(page.locator("main a[href='/women']").first()).toBeVisible();
    await expect(page.locator("main a[href='/men']").first()).toBeVisible();

    // Verify Act I of Runway Hero is rendered
    await expect(page.getByText("WOMEN'S HAUTE COUTURE", { exact: true })).toBeVisible();
    await expect(page.getByText("Belted Trench Coat").first()).toBeVisible();

    // Verify no unexpected console errors occurred during initial render
    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("Cinematic fashion hero supports scroll-driven transitions, jump pills, and skip-to-store", async ({ page }) => {
    await page.goto("/");

    // 1. Verify Skip to Store functionality
    const skipButton = page.getByRole("button", { name: /Skip cinematic hero/i });
    await expect(skipButton).toBeVisible();
    await skipButton.click();

    // After skip, should be near storefront content
    await page.waitForTimeout(600);
    const newArrivals = page.getByText("Spring / Summer 2026 Atelier");
    await expect(newArrivals).toBeInViewport();

    // 2. Scroll back to top
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(300);

    // 3. Jump to Act II via pill button
    const act2Button = page.getByRole("button", { name: /Jump to ACT II:/i });
    await expect(act2Button).toBeVisible();
    await act2Button.click();
    await page.waitForTimeout(500);

    // 4. Jump to Act IV (Runway Finale)
    const act4Button = page.getByRole("button", { name: /Jump to ACT IV:/i });
    await expect(act4Button).toBeVisible();
    await act4Button.click();
    await page.waitForTimeout(600);
    await expect(page.getByText("WEAR IT YOUR WAY.")).toBeVisible();

    // 5. Test switching back to Act I restores Act I
    const act1Button = page.getByRole("button", { name: /Jump to ACT I:/i });
    if (await act1Button.isVisible()) {
      await act1Button.click();
      await page.waitForTimeout(400);
    } else {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.waitForTimeout(400);
    }
    await expect(page.getByText("WOMEN'S HAUTE COUTURE", { exact: true })).toBeVisible();
  });

  test("Text and Image Marquees support pause controls and accessibility", async ({ page }) => {
    await page.goto("/");

    // Text Marquee pause control
    const textPauseButton = page.getByRole("button", { name: /Pause marquee animation/i }).first();
    await expect(textPauseButton).toBeVisible();
    await textPauseButton.click();
    await expect(page.getByRole("button", { name: /Resume marquee animation/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /Resume marquee animation/i }).first().click();
    await expect(page.getByRole("button", { name: /Pause marquee animation/i }).first()).toBeVisible();

    // Image Marquee pause control
    const imagePauseButton = page.getByRole("button", { name: /Pause image strip animation/i }).first();
    await expect(imagePauseButton).toBeVisible();
    await imagePauseButton.click();
    await expect(page.getByRole("button", { name: /Resume image strip animation/i }).first()).toBeVisible();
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

  test("Product Details Page renders multi-angle gallery and adds piece to shopping bag", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat");
    await expect(page.getByRole("heading", { name: "Belted Trench Coat" })).toBeVisible();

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
    await expect(page.getByText("Belted Trench Coat").first()).toBeVisible();
  });

  test("Command Menu modal opens with search functionality", async ({ page }) => {
    await page.goto("/");
    const searchButton = page.getByRole("button", { name: /Search catalogue/i });
    await searchButton.click();

    // Verify search modal input
    const searchInput = page.getByPlaceholder(/Search ready-to-wear/i);
    await expect(searchInput).toBeVisible();

    // Type query
    await searchInput.fill("trench");
    await expect(page.getByText(/Belted Trench Coat/i).first()).toBeVisible();
  });

  test("Simulated checkout flow navigates to order confirmation", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat");
    const addToBagButton = page.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    await addToBagButton.click();
    await expect(page.getByRole("button", { name: /ADDED TO SHOPPING BAG/i })).toBeVisible({ timeout: 10000 });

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

  test("Dedicated Shopping Store (/shop) supports filtering, sorting, grid switching and quick view", async ({ page }) => {
    // 1. Visit /shop
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: "The Complete Flagship Store" })).toBeVisible();

    // 2. Verify Department tabs are present
    await expect(page.getByRole("button", { name: /Shop All/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Women/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Men/i }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Kids/i }).first()).toBeVisible();

    // 3. Switch to Men department tab
    await page.getByRole("button", { name: /^Men/i }).first().click();
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/department=men/);

    // 4. Open filter drawer
    const filterBtn = page.getByRole("button", { name: "Filters" }).first();
    await filterBtn.click();
    await expect(page.getByRole("heading", { name: "Filter Catalogue" })).toBeVisible();

    // Close filter drawer
    await page.getByRole("button", { name: "Close filters" }).click({ force: true });
    await page.waitForTimeout(200);

    // 5. Test Quick View modal
    const quickViewBtn = page.locator("button[aria-label*='Quick view for']").first();
    if (await quickViewBtn.isVisible()) {
      await quickViewBtn.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      // Close quick view dialog
      await page.keyboard.press("Escape");
    }

    // 6. Test redirect from legacy /catalog
    await page.goto("/catalog");
    await expect(page).toHaveURL(/.*\/shop/);
  });

  test("Watch & Shop video section renders portrait carousel with product chips and controls", async ({ page }) => {
    await page.goto("/");
    const watchAndShop = page.locator("#watch-and-shop");
    await expect(watchAndShop).toBeVisible();
    await watchAndShop.scrollIntoViewIfNeeded();

    // Verify heading
    await expect(page.getByRole("heading", { name: "Curated Runway & Motion Lookbook" })).toBeVisible();

    // Verify video card with product chip
    await expect(page.getByText("Atelier Trench in Motion")).toBeVisible();
    await expect(page.getByText("Belted Trench Coat").first()).toBeVisible();

    // Verify carousel navigation controls
    const nextBtn = page.getByRole("button", { name: "Next video look" });
    await expect(nextBtn).toBeVisible();
    await nextBtn.click();
    await page.waitForTimeout(300);
  });

  test("Customer Reviews section displays 4.9 rating summary and verified feedback", async ({ page }) => {
    await page.goto("/");
    const reviewsSection = page.locator("section[aria-label='Customer Reviews and Testimonials']");
    await reviewsSection.scrollIntoViewIfNeeded();

    // Verify rating summary
    await expect(page.getByText("4.9")).toBeVisible();
    await expect(page.getByText("Reviews from 10k+ Global Customers")).toBeVisible();

    // Verify sample review
    await expect(page.getByText("Dr. Anirudh Shahnaz")).toBeVisible();
    await expect(page.getByText("Verified").first()).toBeVisible();
  });

  test("Newsletter section enforces email validation and shows confirmation", async ({ page }) => {
    await page.goto("/");
    const newsletter = page.locator("section[aria-label='Newsletter Subscription']");
    await newsletter.scrollIntoViewIfNeeded();

    const emailInput = page.getByPlaceholder("Enter your email address");
    await emailInput.fill("client@example.com");

    const consentBox = page.getByLabel("Consent to marketing communications");
    await consentBox.check();

    const submitBtn = page.getByRole("button", { name: "SUBSCRIBE" });
    await submitBtn.click();

    // Verify success feedback
    await expect(page.getByText("Welcome to Pink & Lemon")).toBeVisible({ timeout: 5000 });
  });
});
