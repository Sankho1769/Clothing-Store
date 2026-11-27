import { chromium } from "@playwright/test";

const viewports = [
  320, 360, 375, 390, 414, 430, 480, 640, 768, 820, 1024, 1280, 1366, 1440, 1536, 1600, 1920, 2560, 3840
];

async function runResponsiveAudit() {
  const browser = await chromium.launch();
  const results = [];

  for (const width of viewports) {
    const page = await browser.newPage({
      viewport: { width, height: 900 }
    });

    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" });

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);

    results.push({
      width,
      overflow,
      clientWidth,
      scrollWidth,
      status: overflow ? "FAIL (Horizontal Scroll Detected)" : "PASS (Zero Overflow)"
    });

    await page.close();
  }

  await browser.close();

  console.log("=== 19 VIEWPORT RESPONSIVE AUDIT RESULTS ===");
  console.table(results);
  const allPassed = results.every(r => !r.overflow);
  console.log(`TOTAL AUDITED: ${results.length} | PASSED: ${results.filter(r => !r.overflow).length} | ALL CLEAN: ${allPassed}`);
}

runResponsiveAudit().catch(err => {
  console.error("Audit failed:", err);
  process.exit(1);
});
