import { chromium } from "playwright";
import fs from "fs";
import path from "path";

async function verifyConsecutiveTransitions() {
  console.log("=== VERIFYING CONSECUTIVE RUNWAY TRANSITIONS & 11 CHOREOGRAPHY CHECKPOINTS ===");

  const screenshotsDir = path.join(process.cwd(), "assets", "screenshots", "transitions");
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);

  const hero = page.locator("section#cinematic-fashion-hero");
  const box = await hero.boundingBox();
  if (!box) {
    throw new Error("Hero section not found!");
  }

  const scrollTrack = box.height - 900;
  console.log(`Scrollable track height: ${scrollTrack}px`);

  // Transition 0 (Partywear Left -> Formalwear Right)
  // Transition span: [0.0800, 0.1700]
  // 11 checkpoints across the transition:
  const transitionPercentages = [0, 10, 15, 25, 40, 50, 60, 75, 80, 90, 100];
  const tStart = 0.0800;
  const tEnd = 0.1700;
  const tSpan = tEnd - tStart;

  const auditResults = [];

  for (const pct of transitionPercentages) {
    const u = pct / 100;
    const globalProgress = tStart + u * tSpan;
    const scrollY = box.y + scrollTrack * globalProgress;

    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(600);

    const telemetry = await page.evaluate(() => {
      // Find all h1s and their computed opacities
      const allH1 = Array.from(document.querySelectorAll("h1"));
      const visibleH1s = allH1.filter((h) => {
        const style = window.getComputedStyle(h.parentElement);
        const opacity = parseFloat(style.opacity);
        return opacity > 0.05 && style.display !== "none" && style.visibility !== "hidden";
      });

      // Find all primary shopping links
      const allLinks = Array.from(document.querySelectorAll("a[href^='/shop'], a[href^='/kids']"));
      const visibleLinks = allLinks.filter((a) => {
        const style = window.getComputedStyle(a);
        const parentStyle = window.getComputedStyle(a.parentElement?.parentElement);
        const opacity = Math.min(parseFloat(style.opacity || "1"), parseFloat(parentStyle.opacity || "1"));
        return opacity > 0.05 && style.display !== "none" && style.visibility !== "hidden";
      });

      // Find visible model images
      const modelImgs = Array.from(document.querySelectorAll("img[src*='campaign-']"));
      const visibleModels = modelImgs.map((img) => {
        const parent = img.parentElement;
        const style = window.getComputedStyle(parent);
        const transform = style.transform;
        const opacity = parseFloat(style.opacity);
        return {
          src: img.src.split("/").pop(),
          opacity,
          transform,
        };
      }).filter((m) => m.opacity > 0.05);

      return {
        visibleH1Count: visibleH1s.length,
        visibleH1Text: visibleH1s.map((h) => h.textContent.replace(/\s+/g, " ").trim()),
        visibleLinkCount: visibleLinks.length,
        visibleModels,
      };
    });

    const screenshotPath = path.join(screenshotsDir, `t0-transition-${String(pct).padStart(3, "0")}pct.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    console.log(`[CHECKPOINT ${pct}%] Global: ${(globalProgress * 100).toFixed(2)}% | Visible H1s: ${telemetry.visibleH1Count} | Visible Models: ${telemetry.visibleModels.map(m => m.src).join(", ")}`);

    auditResults.push({
      progressPct: `${pct}%`,
      globalProgress: `${(globalProgress * 100).toFixed(2)}%`,
      visibleHeadlines: telemetry.visibleH1Count,
      visibleLinks: telemetry.visibleLinkCount,
      modelsInFrame: telemetry.visibleModels.length,
      modelAssets: telemetry.visibleModels.map(m => m.src).join(" & "),
      screenshot: path.basename(screenshotPath),
    });
  }

  console.log("\n=== 11-CHECKPOINT TRANSITION VERIFICATION AUDIT ===");
  console.table(auditResults);

  // Assertions:
  // 1. Never more than 1 visible headline at any point
  const maxHeadlines = Math.max(...auditResults.map(r => r.visibleHeadlines));
  if (maxHeadlines > 1) {
    throw new Error(`CRITICAL: Found ${maxHeadlines} simultaneous headlines! Zero-ghosting violated.`);
  }
  console.log(`✓ Max simultaneous headlines: ${maxHeadlines} (Strict Single Authority confirmed)`);

  // 2. Text is gone between 15% and 80%
  const midPhaseHeadlines = auditResults.filter(r => {
    const p = parseInt(r.progressPct);
    return p >= 15 && p <= 80;
  });
  const anyMidHeadlines = midPhaseHeadlines.some(r => r.visibleHeadlines > 0);
  if (anyMidHeadlines) {
    throw new Error("CRITICAL: Headline did not disappear during main spin movement!");
  }
  console.log("✓ Zero text ghosting during main spin movement (15% to 80%) confirmed!");

  // 3. Models remain visible throughout
  const anyMissingModels = auditResults.some(r => r.modelsInFrame === 0);
  if (anyMissingModels) {
    throw new Error("CRITICAL: Blank frame detected where no model was visible!");
  }
  console.log("✓ Zero blank frames: fashion model remained primary focal subject throughout!");

  await browser.close();
  console.log("✓ All 11 transition checkpoints verified with 100% compliance!\n");
}

verifyConsecutiveTransitions().catch((err) => {
  console.error("Transition verification failed:", err);
  process.exit(1);
});
