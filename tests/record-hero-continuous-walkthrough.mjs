import { chromium } from "playwright";
import fs from "fs";
import path from "path";

async function recordHeroContinuousWalkthrough() {
  console.log("=== RECORDING SLOW CONTINUOUS HERO WALKTHROUGH (FORWARD & REVERSE) ===");
  const recordingsDir = "assets/recordings";
  if (!fs.existsSync(recordingsDir)) {
    fs.mkdirSync(recordingsDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: {
      dir: recordingsDir,
      size: { width: 1440, height: 900 },
    },
  });

  const page = await context.newPage();
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  const metrics = await page.evaluate(() => {
    const hero = document.querySelector("#cinematic-fashion-hero");
    const rect = hero.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    return {
      containerTop: rect.top + scrollTop,
      scrollableDistance: hero.offsetHeight - window.innerHeight,
    };
  });

  console.log("Hero track scrollable distance:", metrics.scrollableDistance);

  // Helper for smooth slow scrolling
  async function smoothScrollTo(startP, endP, steps, delayMs) {
    for (let i = 1; i <= steps; i++) {
      const p = startP + (endP - startP) * (i / steps);
      const targetY = metrics.containerTop + metrics.scrollableDistance * p;
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "auto" }), targetY);
      await page.waitForTimeout(delayMs);
    }
  }

  console.log("1. Showcasing Stage 1: Partywear (Resting Plateau)...");
  await page.waitForTimeout(1200);

  // Forward scroll through all 7 campaigns
  const stages = [
    { from: 0.03, to: 0.20, label: "Transition 1 -> 2 (Partywear Left to Formalwear Right)" },
    { from: 0.20, to: 0.36, label: "Transition 2 -> 3 (Formalwear Right to Activewear Left)" },
    { from: 0.36, to: 0.52, label: "Transition 3 -> 4 (Activewear Left to Streetwear Right)" },
    { from: 0.52, to: 0.68, label: "Transition 4 -> 5 (Streetwear Right to Womens Formal Left)" },
    { from: 0.68, to: 0.84, label: "Transition 5 -> 6 (Womens Formal Left to Winterwear Right)" },
    { from: 0.84, to: 0.98, label: "Transition 6 -> 7 (Winterwear Right to Kids Edit Left)" },
  ];

  for (const st of stages) {
    console.log(`Scrolling forward: ${st.label}...`);
    // Slow smooth scrolling: 25 steps with 80ms delay = 2 seconds per transition
    await smoothScrollTo(st.from, st.to, 25, 80);
    // Pause at plateau to showcase the settled look and typography
    await page.waitForTimeout(1200);
  }

  console.log("Demonstrating Stage 7: The Kids Edit (Both children visible, text on right)...");
  await page.screenshot({ path: "assets/screenshots/kids-edit-verified.png" });
  await page.waitForTimeout(1500);

  // Reverse scroll back through campaigns to demonstrate deterministic reverse choreography
  console.log("\nNow demonstrating DETERMINISTIC REVERSE SCROLLING (Stage 7 back to Stage 1)...");
  const reverseStages = [
    { from: 0.98, to: 0.84, label: "Reverse 7 -> 6 (Kids Edit Left to Winterwear Right)" },
    { from: 0.84, to: 0.68, label: "Reverse 6 -> 5 (Winterwear Right to Womens Formal Left)" },
    { from: 0.68, to: 0.52, label: "Reverse 5 -> 4 (Womens Formal Left to Streetwear Right)" },
    { from: 0.52, to: 0.36, label: "Reverse 4 -> 3 (Streetwear Right to Activewear Left)" },
    { from: 0.36, to: 0.20, label: "Reverse 3 -> 2 (Activewear Left to Formalwear Right)" },
    { from: 0.20, to: 0.03, label: "Reverse 2 -> 1 (Formalwear Right to Partywear Left)" },
  ];

  for (const rSt of reverseStages) {
    console.log(`Scrolling reverse: ${rSt.label}...`);
    await smoothScrollTo(rSt.from, rSt.to, 20, 60);
    await page.waitForTimeout(800);
  }

  console.log("Back at Stage 1: Partywear settled on Left Flank.");
  await page.waitForTimeout(1000);

  // Test Skip to Store action
  console.log("Demonstrating SKIP TO STORE bypass action...");
  const skipBtn = page.locator("button:has-text('SKIP TO STORE')").first();
  await skipBtn.click({ force: true });
  await page.waitForTimeout(1000);
  const finalScroll = await page.evaluate(() => window.scrollY);
  console.log("Final scroll position after Skip to Store:", finalScroll);

  const video = page.video();
  await page.close();
  await context.close();
  await browser.close();

  if (video) {
    const videoPath = await video.path();
    const finalDest = path.join(recordingsDir, "hero-continuous-runway-walkthrough.webm");
    fs.copyFileSync(videoPath, finalDest);
    console.log(`\n✓ VIDEO RECORDING SAVED SUCCESSFULLY: ${finalDest}\n`);
  }
}

recordHeroContinuousWalkthrough().catch((err) => {
  console.error("Recording failed:", err);
  process.exit(1);
});
