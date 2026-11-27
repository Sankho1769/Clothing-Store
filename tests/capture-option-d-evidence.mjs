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

  // 1. Full-Width Fashion Campaign Hero
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-01-women-hero.png") });
  await page.screenshot({ path: path.join(OUT_DIR, "commercial-hero-fullwidth.png") });
  console.log("Captured commercial-hero-fullwidth.png");

  // 2. Shop by Department
  const deptSection = page.locator("#shop-by-department");
  if (await deptSection.isVisible()) {
    await deptSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "shop-by-department.png") });
    console.log("Captured shop-by-department.png");
  }

  // 3. New Arrivals Product Grid
  const newArrivals = page.locator("#new-season-arrivals");
  if (await newArrivals.isVisible()) {
    await newArrivals.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "new-season-arrivals.png") });
    console.log("Captured new-season-arrivals.png");
  }

  // 3b. Style in Motion 3D Signature Section
  const styleInMotion = page.locator("section[aria-label*='Style in Motion']");
  if (await styleInMotion.isVisible()) {
    await styleInMotion.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, "style-in-motion-3d.png") });
    console.log("Captured style-in-motion-3d.png");
  }

  // 4. Split Collection Campaign One
  const campaignOne = page.locator("section[aria-label*='The Monochrome Edit']");
  if (await campaignOne.isVisible()) {
    await campaignOne.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "split-campaign-one.png") });
    console.log("Captured split-campaign-one.png");
  }

  // 5. Split Collection Campaign Two
  const campaignTwo = page.locator("section[aria-label*='Modern Essentials']");
  if (await campaignTwo.isVisible()) {
    await campaignTwo.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "split-campaign-two.png") });
    console.log("Captured split-campaign-two.png");
  }

  // 6. Image Marquee on Homepage
  const marqueeHeading = page.getByRole("heading", { name: "The Continuous Collection Stream" });
  if (await marqueeHeading.isVisible()) {
    await marqueeHeading.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "homepage-image-marquee.png") });
    console.log("Captured homepage-image-marquee.png");
  }

  // 7. Watch & Shop Video Carousel
  const watchAndShop = page.locator("#watch-and-shop");
  if (await watchAndShop.isVisible()) {
    await watchAndShop.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "watch-and-shop-carousel.png") });
    console.log("Captured watch-and-shop-carousel.png");
  }

  // 8. Editorial Craftsmanship & Textile Showcase
  const craftsmanshipSection = page.locator("section[aria-label='Atelier Craftsmanship Showcase']");
  if (await craftsmanshipSection.isVisible()) {
    await craftsmanshipSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "editorial-craftsmanship.png") });
    await page.screenshot({ path: path.join(OUT_DIR, "option-d-05-editorial-craftsmanship.png") });
    console.log("Captured editorial-craftsmanship.png");
  }

  // 9. Customer Reviews
  const reviews = page.locator("section[aria-label='Customer Reviews and Testimonials']");
  if (await reviews.isVisible()) {
    await reviews.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "customer-reviews-section.png") });
    console.log("Captured customer-reviews-section.png");
  }

  // 10. Footer Oversized Wordmark
  const footerWordmark = page.locator("footer");
  if (await footerWordmark.isVisible()) {
    await footerWordmark.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "footer-oversized-wordmark.png") });
    console.log("Captured footer-oversized-wordmark.png");
  }

  // 11. PDP Multi-angle Gallery
  await page.goto("http://localhost:3000/products/sculptural-silk-trench-coat", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT_DIR, "pdp-multiangle-gallery.png") });
  await page.screenshot({ path: path.join(OUT_DIR, "option-d-06-pdp-multiangle-gallery.png") });
  console.log("Captured pdp-multiangle-gallery.png");

  // 12. Dedicated Shopping Store (/shop)
  await page.goto("http://localhost:3000/shop", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, "shop-01-desktop.png") });
  console.log("Captured shop-01-desktop.png");

  // 13. /shop Filter Drawer
  const filterBtn = page.getByRole("button", { name: "Filters" });
  if (await filterBtn.isVisible()) {
    await filterBtn.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, "shop-02-filter-drawer.png") });
    console.log("Captured shop-02-filter-drawer.png");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  }

  // 14. /shop Quick View Modal
  const qvBtn = page.locator("button[aria-label*='Quick view for']").first();
  if (await qvBtn.isVisible()) {
    await qvBtn.click({ force: true });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, "shop-03-quickview-modal.png") });
    console.log("Captured shop-03-quickview-modal.png");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // 15. Mobile view of Homepage
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(1000);
  await mobilePage.screenshot({ path: path.join(OUT_DIR, "homepage-mobile-hero.png") });
  await mobilePage.screenshot({ path: path.join(OUT_DIR, "option-d-07-mobile-hero.png") });
  console.log("Captured homepage-mobile-hero.png");

  // 16. Mobile view of /shop
  await mobilePage.goto("http://localhost:3000/shop", { waitUntil: "networkidle" });
  await mobilePage.waitForTimeout(800);
  await mobilePage.screenshot({ path: path.join(OUT_DIR, "shop-04-mobile.png") });
  console.log("Captured shop-04-mobile.png");

  // 17. Tablet view of /shop (768 x 1024)
  const tabletContext = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    deviceScaleFactor: 2,
  });
  const tabletPage = await tabletContext.newPage();
  await tabletPage.goto("http://localhost:3000/shop", { waitUntil: "networkidle" });
  await tabletPage.waitForTimeout(800);
  await tabletPage.screenshot({ path: path.join(OUT_DIR, "shop-05-tablet.png") });
  console.log("Captured shop-05-tablet.png");

  await browser.close();
  console.log("All visual evidence successfully captured!");
}

captureEvidence().catch((err) => {
  console.error(err);
  process.exit(1);
});
