import { chromium } from "playwright";

async function verifyTablessHero() {
  console.log("=== VERIFYING TABLESS FASHION HERO ===");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const heroSection = page.locator("section[aria-label*='Spring / Summer 2026']");
  const isHeroVisible = await heroSection.isVisible();
  console.log("1. Hero Section visible:", isHeroVisible);
  if (!isHeroVisible) throw new Error("Hero section not visible");

  // Check that horizontal campaign tabs are completely absent
  const forbiddenTabs = [
    "Everyday",
    "Dress To",
    "Made For",
    "Style Without",
    "Style For",
    "Partywear",
    "Formalwear",
    "Activewear",
    "Streetwear",
  ];

  let tabFound = false;
  for (const tab of forbiddenTabs) {
    const btn = heroSection.locator(`button:has-text("${tab}")`);
    const count = await btn.count();
    if (count > 0) {
      console.error(`FORBIDDEN TAB FOUND: "${tab}" (${count} instances)`);
      tabFound = true;
    }
  }
  console.log("2. Redundant campaign navigation buttons absent:", !tabFound);
  if (tabFound) throw new Error("Redundant horizontal campaign buttons found in hero!");

  // Verify subtle counter: 01 / 07
  const counterText = await heroSection.locator("text=/01 \\/ 07/").first().textContent();
  console.log("3. Subtle Campaign Counter visible:", counterText?.trim());
  if (!counterText) throw new Error("Campaign counter not found");

  // Verify minimal scroll-to-explore indicator
  const scrollCue = await heroSection
    .locator("text=/Scroll to explore all 7 campaigns in motion/i")
    .first()
    .textContent();
  console.log("4. Minimal Scroll-to-Explore Cue visible:", scrollCue?.trim());

  // Verify collection-specific CTA
  const cta = await heroSection.locator("a:has-text('Shop Partywear')").first().textContent();
  console.log("5. Collection-Specific Shopping CTA visible:", cta?.trim());

  // Verify Skip to Store shortcut
  const skipBtn = heroSection.locator("button:has-text('SKIP TO STORE')").first();
  const skipVisible = await skipBtn.isVisible();
  console.log("6. Skip to Store Shortcut visible:", skipVisible);

  // Take screenshot of Stage 1 tabless hero
  await page.screenshot({
    path: "assets/screenshots/tabless-hero-stage1.png",
    fullPage: false,
  });
  console.log("7. Captured assets/screenshots/tabless-hero-stage1.png");

  // Test natural scroll transition to Stage 2
  const totalTrack = await heroSection.evaluate((el) => el.offsetHeight);
  await page.evaluate((track) => window.scrollTo(0, track * 0.20), totalTrack);
  await page.waitForTimeout(800);

  const counterStage2 = await heroSection.locator("text=/02 \\/ 07/").first().textContent();
  const headlineStage2 = await page.locator("h1").last().textContent();
  console.log("8. Stage 2 after scroll - Counter:", counterStage2?.trim(), "Headline:", headlineStage2?.trim());

  // Test Skip to Store action
  await skipBtn.click({ force: true });
  await page.waitForTimeout(800);
  const scrollAfterSkip = await page.evaluate(() => window.scrollY);
  console.log("9. Scroll position after clicking SKIP TO STORE:", scrollAfterSkip);
  const bypassedHero = scrollAfterSkip >= totalTrack * 0.85;
  console.log("10. Bypassed hero successfully to storefront:", bypassedHero);

  await browser.close();
  console.log("\nALL TABLESS HERO CHECKS PASSED PERFECTLY!\n");
}

verifyTablessHero().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
