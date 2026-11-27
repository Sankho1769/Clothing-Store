import { chromium } from "playwright";
import fs from "fs";

async function captureRunwayEvidence() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  const client = await page.context().newCDPSession(page);

  const heroSection = page.locator("section[aria-label*='Multi-Garment']");
  const box = await heroSection.boundingBox();
  console.log("Hero Section Bounding Box:", box);

  const totalTrack = box.height - 900;

  const stages = [
    { name: "Stage 1 (Blazer)", p: 0.05, file: "assets/screenshots/multi-garment-01-blazer.png", cta: "SHOP BLAZERS" },
    { name: "Stage 2 (Formal Trench)", p: 0.28, file: "assets/screenshots/multi-garment-02-formal.png", cta: "SHOP FORMALWEAR" },
    { name: "Stage 3 (Party Dress)", p: 0.50, file: "assets/screenshots/multi-garment-03-party-dress.png", cta: "SHOP PARTY DRESSES" },
    { name: "Stage 4 (Streetwear Hoodie)", p: 0.72, file: "assets/screenshots/multi-garment-04-streetwear.png", cta: "SHOP STREETWEAR" },
    { name: "Stage 5 (Kids & Family)", p: 0.94, file: "assets/screenshots/multi-garment-05-kids.png", cta: "SHOP KIDS" },
  ];

  const results = [];

  for (const st of stages) {
    const scrollY = box.y + totalTrack * st.p;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(1000);

    const headline = await page.evaluate(() =>
      document.querySelector("h1")?.textContent?.replace(/\s+/g, " ")?.trim()
    );
    const sub = await page.evaluate(() =>
      document.querySelector("p.font-semibold")?.textContent?.trim()
    );
    const activeLook = await page.evaluate(() =>
      document.querySelector("button.bg-brand-pink.text-white")?.textContent?.trim()
    );

    // Instant capture via CDP
    const { data } = await client.send("Page.captureScreenshot");
    fs.writeFileSync(st.file, Buffer.from(data, "base64"));
    console.log(`[SAVED] ${st.name} -> "${headline}" | "${sub}" -> ${st.file}`);

    results.push({
      stage: st.name,
      progress: `${Math.round(st.p * 100)}%`,
      headline,
      subheadline: sub,
      activeLook,
      screenshot: st.file,
    });
  }

  // Test interactive buttons
  console.log("\nTesting interactive button clicks...");
  const formalBtn = page.getByRole("button", { name: "Formalwear" });
  await formalBtn.click({ force: true });
  await page.waitForTimeout(1000);
  const headlineAfterJump = await page.evaluate(() =>
    document.querySelector("h1")?.textContent?.replace(/\s+/g, " ")?.trim()
  );
  console.log("After clicking Formalwear:", headlineAfterJump);

  // Test skip bypass button
  console.log("\nTesting Skip to Shopping button...");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const skipBtn = page.getByRole("button", { name: /Skip Multi-Garment animation/i });
  await skipBtn.click({ force: true });
  await page.waitForTimeout(1000);
  const scrollY = await page.evaluate(() => window.scrollY);
  console.log("Scrolled after bypass:", scrollY, "px (past hero:", scrollY > totalTrack * 0.8, ")");

  console.log("\n=== ALL 5 MULTI-GARMENT STAGES AUDIT SUMMARY ===");
  console.table(results);

  await browser.close();
  console.log("\nMulti-Garment Runway visual audit complete!");
}

captureRunwayEvidence().catch((err) => {
  console.error("Capture error:", err);
  process.exit(1);
});
