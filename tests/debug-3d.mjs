import { chromium } from "playwright";

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(2000);

  const section = page.locator("section[aria-label*='Style in Motion']");
  const box = await section.boundingBox();
  console.log("Section bounding box:", box);

  if (!box) {
    console.log("Section not found!");
    await browser.close();
    return;
  }

  // Test at 0%, 25%, 50%, 75%, 100% scroll of the section
  const totalTrack = box.height - 900;
  console.log("Total scrollable track:", totalTrack);

  const checkpoints = [0, 0.25, 0.5, 0.75, 1.0];
  for (const cp of checkpoints) {
    const scrollY = box.y + totalTrack * cp;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(1000);

    const canvasInfo = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (!canvas) return "No canvas found";
      return {
        width: canvas.width,
        height: canvas.height,
        clientWidth: canvas.clientWidth,
        clientHeight: canvas.clientHeight,
        visible: canvas.offsetParent !== null,
        parentClass: canvas.parentElement ? canvas.parentElement.className : "no parent",
      };
    });
    console.log(`Checkpoint ${cp * 100}%:`, canvasInfo);

    await page.screenshot({ path: `assets/screenshots/checkpoint-${cp * 100}.png` });
    console.log(`Saved checkpoint-${cp * 100}.png`);
  }

  await browser.close();
}

run().catch(console.error);
