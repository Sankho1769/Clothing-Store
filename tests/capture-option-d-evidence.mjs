import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT_DIR = path.resolve("./assets/screenshots");
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

async function captureEvidence() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  console.log("Navigating to http://localhost:3000/ ...");
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  // 1. Act I (Women - Belted Trench Coat)
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-01-women-hero.png") });
  console.log("Captured option-d-01-women-hero.png");

  // 2. Act II (Men - Relaxed Wool-Style Blazer)
  const act2Btn = page.getByRole("button", { name: /Jump to ACT II:/i });
  await act2Btn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-02-men-hero.png") });
  console.log("Captured option-d-02-men-hero.png");

  // 3. Act III (Kids - Kids' Lightweight Jacket)
  const act3Btn = page.getByRole("button", { name: /Jump to ACT III:/i });
  await act3Btn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-03-kids-hero.png") });
  console.log("Captured option-d-03-kids-hero.png");

  // 4. Act IV (Archive Finale)
  const act4Btn = page.getByRole("button", { name: /Jump to ACT IV:/i });
  await act4Btn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-04-archive-hero.png") });
  console.log("Captured option-d-04-archive-hero.png");

  // 5. Scroll down to Editorial Craftsmanship & Textile Showcase
  const craftsmanshipSection = page.locator("section[aria-label='Atelier Craftsmanship Showcase']");
  if (await craftsmanshipSection.isVisible()) {
    await craftsmanshipSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "option-d-05-editorial-craftsmanship.png") });
    console.log("Captured option-d-05-editorial-craftsmanship.png");
  }

  // 6. PDP Multi-angle Gallery
  await page.goto("http://localhost:3000/products/sculptural-silk-trench-coat", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-06-pdp-multiangle-gallery.png") });
  console.log("Captured option-d-06-pdp-multiangle-gallery.png");

  // 7. Dedicated Shopping Store (/shop)
  await page.goto("http://localhost:3000/shop", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, "shop-01-desktop.png") });
  console.log("Captured shop-01-desktop.png");

  // 8. /shop Filter Drawer
  const filterBtn = page.getByRole("button", { name: "Filters" });
  if (await filterBtn.isVisible()) {
    await filterBtn.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "shop-02-filter-drawer.png") });
    console.log("Captured shop-02-filter-drawer.png");
    // Close filter drawer using Escape key
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  }

  // 9. /shop Quick View Modal
  const qvBtn = page.locator("button[aria-label*='Quick view for']").first();
  if (await qvBtn.isVisible()) {
    await qvBtn.click({ force: true });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "shop-03-quickview-modal.png") });
    console.log("Captured shop-03-quickview-modal.png");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // 10. Image Marquee on Homepage
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  const marqueeSection = page.locator("section[aria-label='Runway in Motion - Image Marquee']");
  if (await marqueeSection.isVisible()) {
    await marqueeSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "homepage-image-marquee.png") });
    console.log("Captured homepage-image-marquee.png");
  }

  // 11. Mobile view of Option D Hero
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(1000);
  await mobilePage.screenshot({ path: path.join(OUT_DIR, "option-d-07-mobile-hero.png") });
  console.log("Captured option-d-07-mobile-hero.png");

  // 12. Mobile view of /shop
  await mobilePage.goto("http://localhost:3000/shop", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(800);
  await mobilePage.screenshot({ path: path.join(OUT_DIR, "shop-04-mobile.png") });
  console.log("Captured shop-04-mobile.png");

  await browser.close();
  console.log("All visual evidence successfully captured!");
}

captureEvidence().catch((err) => {
  console.error(err);
  process.exit(1);
});
