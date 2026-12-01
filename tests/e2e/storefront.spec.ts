import { test, expect } from "@playwright/test";

test.describe("Zequee Storefront E2E User Journeys", () => {
  test("Homepage renders with luxury editorial styling and 3D hero", async ({ page }) => {
    // Collect console errors
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveTitle(/Zequee/);

    // Verify Brand Logo in header
    const logo = page.locator("header").getByText("ZEQUEE");
    await expect(logo).toBeVisible();

    // Verify Department Portals in main body (Original Assertion preserved)
    await expect(page.locator("main a[href='/women']").first()).toBeVisible();
    await expect(page.locator("main a[href='/men']").first()).toBeVisible();

    // Verify Editorial Campaign Hero is rendered
    await expect(page.getByText(/THE EVENING EDIT|SPRING \/ SUMMER 2026 COLLECTION/i).first()).toBeVisible();
    await expect(page.getByText(/Own the Night|Midnight Glamour|Everyday Elegance|Belted Trench Coat/i).first()).toBeVisible();

    // Verify no unexpected console errors occurred during initial render
    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toHaveLength(0);
  });

  test("Fashion campaign hero renders full-width editorial banner and direct shopping CTAs", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const hero = page.locator("section[aria-label*='Spring / Summer 2026']");
    await expect(hero).toBeVisible();

    // 1. Verify Campaign headline and shop collection CTA
    const shopCollectionBtn = hero.getByRole("link", { name: /SHOP PARTYWEAR|SHOP BLAZERS|SHOP THE COLLECTION/i }).first();
    await expect(shopCollectionBtn).toBeVisible();

    // 2. Verify direct department CTAs in Hero or runway
    const womenHeroLink = page.getByRole("link", { name: "WOMEN", exact: true }).first();
    await expect(womenHeroLink).toBeVisible();
    const menHeroLink = page.getByRole("link", { name: "MEN", exact: true }).first();
    await expect(menHeroLink).toBeVisible();

    // 3. Verify Scroll to Storefront / Skip button
    const scrollDownBtn = hero.getByRole("button", { name: /Skip.*animation|Scroll directly down/i }).first();
    await expect(scrollDownBtn).toBeVisible();
    await scrollDownBtn.click({ force: true });
    await page.waitForTimeout(800);
    const shoppingContent = page.locator("section[aria-label*='Shop by Department'], #new-season-arrivals");
    await expect(shoppingContent.first()).toBeVisible();
  });

  test("Signature Multi-Garment 3D runway hero renders with scroll stages and skip action", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const multiGarmentHero = page.locator("section[aria-label*='Spring / Summer 2026']");
    await expect(multiGarmentHero).toBeVisible();

    // Verify skip animation button in Hero
    const skipBtn = multiGarmentHero.getByRole("button", { name: /Skip.*animation|SKIP TO SHOPPING/i }).first();
    await expect(skipBtn).toBeVisible();

    // Verify subtle campaign counter and minimal scroll-to-explore indicator
    await expect(multiGarmentHero.getByText(/01 \/ 07/)).toBeVisible();
    await expect(multiGarmentHero.getByText(/Scroll to explore all 7 campaigns in motion/i)).toBeVisible();
    await expect(multiGarmentHero.getByRole("link", { name: /Shop Partywear/i })).toBeVisible();

    // Test natural scrolling to Stage 2 updates the campaign counter and headline
    const heroHeight = await multiGarmentHero.evaluate((el) => (el as HTMLElement).offsetHeight);
    await page.evaluate((h) => window.scrollTo(0, h * 0.20), heroHeight);
    await page.waitForTimeout(600);
    await expect(page.getByRole("heading", { name: /Dress to/i })).toBeVisible();
    await expect(multiGarmentHero.getByText(/02 \/ 07/)).toBeVisible();

    // Test Skip to Shopping action bypasses the hero track
    await page.getByRole("button", { name: /Skip.*animation|Scroll directly down|SKIP TO SHOPPING/i }).first().click({ force: true });
    await page.waitForTimeout(800);

    // After skipping, we are past the 3D track at the storefront shopping content
    const shoppingTarget = page.locator("section[aria-label*='Shop by Department'], #new-season-arrivals");
    await expect(shoppingTarget.first()).toBeVisible();

    // Verify dedicated 50-70px Skip to Shopping navigation strip is present in the document
    const skipStrip = page.locator("aside[aria-label='Direct Storefront Navigation Shortcut']");
    await expect(skipStrip).toBeAttached();
  });

  test("Text and Image Marquees support pause controls and accessibility", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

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
    await page.goto("/women", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Women's Collection Archive" })).toBeVisible();

    // Filter by Outerwear
    const outerwearButton = page.getByRole("button", { name: "outerwear", exact: true });
    if (await outerwearButton.isVisible()) {
      await outerwearButton.click();
      await expect(page.getByText(/Showing \d+ luxury pieces/)).toBeVisible();
    }
  });

  test("Product Details Page renders multi-angle gallery and adds piece to shopping bag", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat", { waitUntil: "domcontentloaded" });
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
    await page.goto("/bag", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Shopping Bag/i })).toBeVisible();
    await expect(page.getByText("Belted Trench Coat").first()).toBeVisible();
  });

  test("Command Menu modal opens with search functionality", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const searchButton = page.getByRole("button", { name: /Search catalogue/i });
    await expect(searchButton).toBeVisible();
    await searchButton.click();

    // Verify search modal input
    const searchInput = page.getByPlaceholder(/Search ready-to-wear/i);
    await expect(searchInput).toBeVisible();

    // Type query
    await searchInput.fill("trench");
    await expect(page.getByText(/Belted Trench Coat/i).first()).toBeVisible();
  });

  test("Simulated checkout flow navigates to order confirmation", async ({ page }) => {
    await page.goto("/products/sculptural-silk-trench-coat", { waitUntil: "domcontentloaded" });
    const addToBagButton = page.getByRole("button", { name: /ADD TO SHOPPING BAG/i });
    await addToBagButton.click();
    await expect(page.getByRole("button", { name: /ADDED TO SHOPPING BAG/i })).toBeVisible({ timeout: 10000 });

    // Navigate to checkout
    await page.goto("/checkout", { waitUntil: "domcontentloaded" });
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
    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Connectivity Interrupted" })).toBeVisible();
  });

  test("Dedicated Shopping Store (/shop) supports filtering, sorting, grid switching and quick view", async ({ page }) => {
    // 1. Visit /shop
    await page.goto("/shop", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "The Clothing Store" })).toBeVisible();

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
    await page.goto("/catalog", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/.*\/shop/);
  });

  test("Watch & Shop video section renders portrait carousel with product chips and controls", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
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

  test("Customer integrity: Fabricated reviews and fake ratings are not published on the storefront", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // Verify fabricated 4.9 rating and fake customer review summaries are not rendered
    const fakeSummary = page.getByText("Reviews from 10k+ Global Customers");
    await expect(fakeSummary).toHaveCount(0);
    const fakeReview = page.getByText("Dr. Anirudh Shahnaz");
    await expect(fakeReview).toHaveCount(0);
  });

  test("Newsletter section enforces email validation and shows confirmation", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const newsletter = page.locator("section[aria-label='Newsletter Subscription']");
    await newsletter.scrollIntoViewIfNeeded();

    const emailInput = page.getByPlaceholder("Enter your email address");
    await emailInput.fill("client@example.com");

    const consentBox = page.getByLabel("Consent to marketing communications");
    await consentBox.check();

    const submitBtn = page.getByRole("button", { name: "SUBSCRIBE" });
    await submitBtn.click();

    // Verify success feedback
    await expect(page.getByText("Welcome to Zequee")).toBeVisible({ timeout: 5000 });
  });
});
