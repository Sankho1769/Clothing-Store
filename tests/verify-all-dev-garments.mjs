import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const GARMENT_KEYS = [
  { id: "blazer", file: "evidence-01-blazer.png", label: "Contemporary Women's Blazer" },
  { id: "formal", file: "evidence-02-formal.png", label: "Premium Men's Trench Suit" },
  { id: "dress", file: "evidence-03-party-dress.png", label: "Silk Evening Party Dress" },
  { id: "streetwear", file: "evidence-04-streetwear.png", label: "Streetwear Oversized Hoodie" },
  { id: "kids", file: "evidence-05-kids.png", label: "Kids Junior Fashion Tee" },
  { id: "field-jacket", file: "evidence-06-field-jacket.png", label: "Heritage Field Jacket (Reference)" },
];

async function run() {
  console.log("Launching headless Chromium for /dev-garments verification...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.log(`[BROWSER ERROR] ${msg.text()}`);
    }
  });

  console.log("Navigating to http://localhost:3000/dev-garments...");
  await page.goto("http://localhost:3000/dev-garments", { waitUntil: "networkidle" });

  const results = [];

  for (const item of GARMENT_KEYS) {
    console.log(`\nTesting Garment: ${item.label} (#garment-btn-${item.id})...`);
    await page.click(`#garment-btn-${item.id}`);

    // Wait for metric-status to indicate Verified & Rendered
    await page.waitForFunction(() => {
      const el = document.getElementById("metric-status");
      return el && el.textContent && el.textContent.includes("Verified & Rendered");
    }, { timeout: 10000 });

    // Allow frame to render completely
    await page.waitForTimeout(600);

    const metrics = await page.evaluate(() => {
      return {
        status: document.getElementById("metric-status")?.textContent,
        vertices: document.getElementById("metric-vertices")?.textContent,
        triangles: document.getElementById("metric-triangles")?.textContent,
        dimensions: document.getElementById("metric-dimensions")?.textContent,
        loadTime: document.getElementById("metric-loadtime")?.textContent,
      };
    });

    console.log(`Metrics for ${item.id}:`, metrics);

    const screenshotPath = path.join("tests", item.file);
    await page.screenshot({ path: screenshotPath, fullPage: false });
    console.log(`Saved visual evidence screenshot to ${screenshotPath}`);

    results.push({ item, metrics, screenshot: screenshotPath });
  }

  console.log("\n=== ALL GARMENTS INDEPENDENTLY VERIFIED ===");
  console.log(JSON.stringify(results, null, 2));

  await browser.close();
}

run().catch((e) => {
  console.error("Verification script failed:", e);
  process.exit(1);
});
