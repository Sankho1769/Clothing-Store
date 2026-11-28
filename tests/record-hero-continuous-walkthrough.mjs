import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

async function main() {
  const recordingsDir = path.resolve('assets/recordings');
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
  console.log('=== RECORDING SLOW CONTINUOUS HERO WALKTHROUGH (FORWARD & REVERSE) ===');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  const heroSection = await page.$('#cinematic-fashion-hero');
  const heroBox = await heroSection.boundingBox();
  const heroScrollable = heroBox.height - 900;
  console.log(`Hero track scrollable distance: ${heroScrollable}`);

  // Stage 1: Partywear (Initial presentation)
  console.log('1. Showcasing Stage 1: Partywear (Resting Plateau)...');
  await page.waitForTimeout(1000);

  // Smooth scroll through all campaigns with pauses at each plateau
  const scrollSteps = [
    { label: 'Transition 1 -> 2 (Partywear to Formalwear)', targetY: 0.19 * heroScrollable },
    { label: 'Transition 2 -> 3 (Formalwear to Activewear)', targetY: 0.34 * heroScrollable },
    { label: 'Transition 3 -> 4 (Activewear to Streetwear)', targetY: 0.50 * heroScrollable },
    { label: 'Transition 4 -> 5 (Streetwear to Womens Formal)', targetY: 0.65 * heroScrollable },
    { label: 'Transition 5 -> 6 (Womens Formal to Winterwear)', targetY: 0.80 * heroScrollable },
    { label: 'Transition 6 -> 7 (Winterwear to Kids Edit)', targetY: 0.96 * heroScrollable },
  ];

  let currentY = 0;
  for (const step of scrollSteps) {
    console.log(`Scrolling forward: ${step.label}...`);
    const diff = step.targetY - currentY;
    const microSteps = 24;
    for (let s = 1; s <= microSteps; s++) {
      const y = currentY + (diff * s) / microSteps;
      await page.evaluate((val) => window.scrollTo(0, val), y);
      await page.waitForTimeout(40);
    }
    currentY = step.targetY;
    await page.waitForTimeout(700); // Showcase plateau
  }

  console.log('Demonstrating Stage 7: The Kids Edit (Both children visible, Navy/Ink Black text)...');
  await page.waitForTimeout(1200);

  // REVERSE SCROLLING
  console.log('\nNow demonstrating DETERMINISTIC REVERSE SCROLLING (Stage 7 back to Stage 1)...');
  const reverseSteps = [
    { label: 'Reverse 7 -> 6 (Kids Edit to Winterwear)', targetY: 0.80 * heroScrollable },
    { label: 'Reverse 6 -> 5 (Winterwear to Womens Formal)', targetY: 0.65 * heroScrollable },
    { label: 'Reverse 5 -> 4 (Womens Formal to Streetwear)', targetY: 0.50 * heroScrollable },
    { label: 'Reverse 4 -> 3 (Streetwear to Activewear)', targetY: 0.34 * heroScrollable },
    { label: 'Reverse 3 -> 2 (Activewear to Formalwear)', targetY: 0.19 * heroScrollable },
    { label: 'Reverse 2 -> 1 (Formalwear to Partywear)', targetY: 0.00 * heroScrollable },
  ];

  for (const step of reverseSteps) {
    console.log(`Scrolling reverse: ${step.label}...`);
    const diff = step.targetY - currentY;
    const microSteps = 20;
    for (let s = 1; s <= microSteps; s++) {
      const y = currentY + (diff * s) / microSteps;
      await page.evaluate((val) => window.scrollTo(0, val), y);
      await page.waitForTimeout(35);
    }
    currentY = step.targetY;
    await page.waitForTimeout(500);
  }

  console.log('Back at Stage 1: Partywear settled on Left Flank.');
  await page.waitForTimeout(600);

  // DEMONSTRATE SKIP TO STORE ACTION
  console.log('Demonstrating SKIP TO STORE bypass action...');
  const skipBtn = await page.$('button:has-text("SKIP TO STORE")');
  if (skipBtn) {
    await skipBtn.click();
    await page.waitForTimeout(1000);
  }

  const finalScroll = await page.evaluate(() => window.scrollY);
  console.log(`Final scroll position after Skip to Store: ${finalScroll}`);

  // Capture video path
  const video = page.video();
  await page.close();
  await context.close();
  await browser.close();

  const originalVideoPath = await video.path();
  const targetVideoPath = path.join(recordingsDir, 'hero-continuous-runway-walkthrough.webm');

  // Overwrite target file
  fs.copyFileSync(originalVideoPath, targetVideoPath);
  console.log(`\n✓ VIDEO RECORDING SAVED SUCCESSFULLY: ${targetVideoPath}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
