import { chromium } from "playwright";

async function verifySevenCampaignHero() {
  console.log("Launching headless Chromium for 7-Campaign Hero audit...");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.log("[BROWSER ERROR]:", msg.text());
    }
  });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const heroSection = page.locator("section#cinematic-fashion-hero, section[aria-label*='Seven-Stage']");
  const box = await heroSection.boundingBox();
  console.log("Seven-Campaign Hero Section Bounding Box:", box);

  if (!box) {
    console.error("Seven-campaign hero section not found!");
    await browser.close();
    process.exit(1);
  }

  const totalTrack = box.height - 900;
  console.log("Total scrollable track:", totalTrack);

  const campaigns = [
    {
      idx: 1,
      id: "partywear",
      progress: 0.05,
      headline: "Midnight Glamour.",
      pos: "left",
      file: "assets/screenshots/campaign-01-partywear.png",
      cta: "Shop Partywear",
    },
    {
      idx: 2,
      id: "mens-formal",
      progress: 0.20,
      headline: "Dress to Impress.",
      pos: "right",
      file: "assets/screenshots/campaign-02-formalwear.png",
      cta: "Shop Formalwear",
    },
    {
      idx: 3,
      id: "activewear",
      progress: 0.35,
      headline: "Power in Motion.",
      pos: "left",
      file: "assets/screenshots/campaign-03-activewear.png",
      cta: "Shop Activewear",
    },
    {
      idx: 4,
      id: "streetwear",
      progress: 0.50,
      headline: "Street Sophistication.",
      pos: "right",
      file: "assets/screenshots/campaign-04-streetwear.png",
      cta: "Shop Streetwear",
    },
    {
      idx: 5,
      id: "womens-formal",
      progress: 0.65,
      headline: "Modern Authority.",
      pos: "left",
      file: "assets/screenshots/campaign-05-womens-formal.png",
      cta: "Shop Blazers",
    },
    {
      idx: 6,
      id: "winterwear",
      progress: 0.80,
      headline: "Winter Warmth.",
      pos: "right",
      file: "assets/screenshots/campaign-06-winterwear.png",
      cta: "Shop Outerwear",
    },
    {
      idx: 7,
      id: "kids-fashion",
      progress: 0.95,
      headline: "Little Explorers.",
      pos: "left",
      file: "assets/screenshots/campaign-07-kids.png",
      cta: "Shop Kids",
    },
  ];

  const results = [];

  for (const c of campaigns) {
    const scrollY = box.y + totalTrack * c.progress;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(1200);

    const stageData = await page.evaluate((currentIdx) => {
      const h1Elements = Array.from(document.querySelectorAll("h1"));
      const h1 = h1Elements[currentIdx] || h1Elements[0];
      const ctaBtn = document.querySelectorAll("a[href^='/shop'], a[href^='/kids']")[currentIdx];
      return {
        headline: h1?.textContent?.replace(/\s+/g, " ")?.trim(),
        cta: ctaBtn?.textContent?.trim(),
      };
    }, c.idx - 1);

    try {
      await page.screenshot({ path: c.file, fullPage: false });
      console.log(`[SAVED] Stage ${c.idx} (${c.id}) -> "${stageData.headline}" -> ${c.file}`);
    } catch (e) {
      console.warn(`Could not save screenshot for ${c.id}:`, e.message);
    }

    results.push({
      stage: `Stage ${c.idx} (${c.id})`,
      progress: `${Math.round(c.progress * 100)}%`,
      expectedHeadline: c.headline,
      observedHeadline: stageData.headline,
      cta: stageData.cta,
      modelPosition: c.pos,
      screenshot: c.file,
    });
  }

  console.log("\nTesting interactive look buttons...");
  const kidsBtn = page.getByRole("button", { name: "Kids" }).first();
  await kidsBtn.click({ force: true });
  await page.waitForTimeout(800);
  const headlineAfterKidsClick = await page.locator("h1").last().textContent();
  console.log("After clicking Kids button: " + headlineAfterKidsClick?.replace(/\s+/g, " ")?.trim());

  console.log("\nTesting Skip to Shopping button...");
  const skipBtn = page.getByRole("button", { name: /Skip.*directly|SKIP TO SHOPPING|Skip.*animation/i }).first();
  await skipBtn.click({ force: true });
  await page.waitForTimeout(1000);
  const scrollPosAfterSkip = await page.evaluate(() => window.scrollY);
  console.log("Scroll position after clicking Skip:", scrollPosAfterSkip);

  console.log("\n=== SEVEN-CAMPAIGN RUNWAY AUDIT RESULTS ===");
  console.table(results);
  console.log(`Direct Skip Bypass: ${scrollPosAfterSkip > 1000} (scrolled to ${scrollPosAfterSkip}px)`);

  await browser.close();
  console.log("Seven-Campaign Runway visual audit complete!\n");
}

verifySevenCampaignHero().catch((err) => {
  console.error("Audit failed:", err);
  process.exit(1);
});
