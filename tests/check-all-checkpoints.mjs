import { chromium } from "playwright";

async function verifyAllCheckpoints() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const heroSection = page.locator("section[aria-label*='Style in Motion']");
  const box = await heroSection.boundingBox();
  console.log("Hero Section Bounding Box:", box);

  if (!box) {
    console.error("Hero section not found!");
    await browser.close();
    process.exit(1);
  }

  const totalTrack = box.height - 900;
  console.log("Total scrollable track:", totalTrack);

  // User requested checkpoints: 0%, 10%, 25%, 40%, 50%, 60%, 75%, 90%, 100%
  const checkpoints = [0, 0.10, 0.25, 0.40, 0.50, 0.60, 0.75, 0.90, 1.0];
  const auditResults = [];

  for (const cp of checkpoints) {
    const scrollY = box.y + totalTrack * cp;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(800);

    const stageData = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const activePill = document.querySelector(".bg-brand-black.text-white");
      const visibleHeadlines = Array.from(document.querySelectorAll("h1, h2"))
        .filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom <= window.innerHeight && rect.height > 0;
        })
        .map(el => el.textContent?.trim());

      return {
        canvasFound: Boolean(canvas),
        canvasWidth: canvas?.width,
        canvasHeight: canvas?.height,
        activeStagePill: activePill?.textContent?.trim(),
        visibleHeadlines,
      };
    });

    const percent = Math.round(cp * 100);
    const screenshotPath = `assets/screenshots/checkpoint-${percent}.png`;
    await page.screenshot({ path: screenshotPath });

    auditResults.push({
      checkpoint: `${percent}%`,
      scrollY: Math.round(scrollY),
      canvasActive: stageData.canvasFound,
      activeStage: stageData.activeStagePill,
      headlines: stageData.visibleHeadlines.join(" | "),
      screenshot: screenshotPath,
    });

    console.log(`Verified Checkpoint ${percent}%: activeStage=${stageData.activeStagePill}`);
  }

  // Also verify Skip to Shopping button bypass
  console.log("Testing Skip to Shopping button...");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const skipBtn = page.getByRole("button", { name: /Skip Style in Motion animation/i });
  await skipBtn.click();
  await page.waitForTimeout(800);

  const scrollAfterSkip = await page.evaluate(() => window.scrollY);
  console.log("Scroll position after clicking Skip:", scrollAfterSkip);
  const pastHero = scrollAfterSkip >= totalTrack * 0.9;

  console.log("=== CHECKPOINT AUDIT SUMMARY ===");
  console.table(auditResults);
  console.log(`Skip to Shopping bypass functional: ${pastHero} (scrolled to ${scrollAfterSkip}px)`);

  await browser.close();
}

verifyAllCheckpoints().catch((err) => {
  console.error("Checkpoint audit error:", err);
  process.exit(1);
});
