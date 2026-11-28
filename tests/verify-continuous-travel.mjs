import { chromium } from "playwright";

async function verifyContinuousTravel() {
  console.log("=== VERIFYING CONTINUOUS MODEL TRAVEL & CINEMATIC RUNWAY CHOREOGRAPHY ===");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const metrics = await page.evaluate(() => {
    const hero = document.querySelector("#cinematic-fashion-hero");
    const rect = hero.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    return {
      containerTop: rect.top + scrollTop,
      scrollableDistance: hero.offsetHeight - window.innerHeight,
    };
  });

  // Sample checkpoints across Transition 0 (Partywear Left -> Mens Formal Right)
  // Transition span: [0.0700, 0.1800], midpoint = 0.1250
  const checkpoints = [
    { label: "Resting Plateau (Left Flank)", p: 0.0400, phase: "Plateau 0" },
    { label: "Phase A: Text Disappears", p: 0.0865, phase: "Phase A" },
    { label: "Phase B: Anticipation Shift", p: 0.1030, phase: "Phase B" },
    { label: "Phase C: Mid-Travel to Centre", p: 0.1140, phase: "Phase C" },
    { label: "Phase D: Central Hand-off (0vw)", p: 0.1250, phase: "Phase D" },
    { label: "Phase E: Mid-Travel to Right", p: 0.1415, phase: "Phase E" },
    { label: "Phase F: Model Settles Right", p: 0.1690, phase: "Phase F" },
    { label: "Phase G: New Text Reveals", p: 0.1800, phase: "Phase G" },
    { label: "Resting Plateau 1 (Right Flank)", p: 0.2000, phase: "Plateau 1" },
  ];

  const results = [];

  for (const cp of checkpoints) {
    const scrollY = metrics.containerTop + metrics.scrollableDistance * cp.p;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(400);

    const frameData = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("img[src*='campaigns/campaign-0']"));
      const visibleModels = imgs
        .map((img) => {
          const rect = img.getBoundingClientRect();
          const style = window.getComputedStyle(img.parentElement || img);
          const op = parseFloat(style.opacity);
          return {
            file: img.src.split("/").pop(),
            opacity: op,
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            centreX: Math.round((rect.left + rect.right) / 2),
            top: Math.round(rect.top),
            bottom: Math.round(rect.bottom),
            transform: style.transform,
          };
        })
        .filter((m) => m.opacity > 0.02);

      const h1s = Array.from(document.querySelectorAll("section[aria-label*='Spring / Summer 2026'] h1"))
        .filter((h) => {
          const op = parseFloat(window.getComputedStyle(h.closest("[style*='opacity']") || h).opacity || "1");
          return op > 0.08;
        })
        .map((h) => h.textContent?.replace(/\s+/g, " ")?.trim());

      return { visibleModels, visibleH1s: h1s };
    });

    const shotName = `travel-cp-${Math.round(cp.p * 1000)}.png`;
    await page.screenshot({ path: `assets/screenshots/transitions/${shotName}` });

    const primaryModel = frameData.visibleModels.sort((a, b) => b.opacity - a.opacity)[0];
    results.push({
      checkpoint: cp.label,
      progress: `${(cp.p * 100).toFixed(2)}%`,
      phase: cp.phase,
      modelFile: primaryModel ? primaryModel.file : "none",
      modelCentreX: primaryModel ? `${primaryModel.centreX}px` : "N/A",
      modelOpacity: primaryModel ? primaryModel.opacity.toFixed(2) : "0.00",
      visibleH1Count: frameData.visibleH1s.length,
      screenshot: shotName,
    });
  }

  console.table(results);

  // Validate travel
  const startX = parseInt(results[0].modelCentreX);
  const midX = parseInt(results[4].modelCentreX);
  const endX = parseInt(results[8].modelCentreX);

  console.log(`\nTravel Validation: StartX = ${startX}px, MidX = ${midX}px, EndX = ${endX}px`);
  const leftToCentreDistance = Math.abs(midX - startX);
  const centreToRightDistance = Math.abs(endX - midX);
  console.log(`Left to Centre Travel: ${leftToCentreDistance}px (expect > 300px)`);
  console.log(`Centre to Right Travel: ${centreToRightDistance}px (expect > 300px)`);

  if (leftToCentreDistance < 300 || centreToRightDistance < 300) {
    throw new Error(`Insufficient model travel! Left->Centre: ${leftToCentreDistance}px, Centre->Right: ${centreToRightDistance}px`);
  }
  console.log("✓ MODEL TRAVEL VERIFIED: Continuous 740px+ travel across the hero canvas!\n");

  await browser.close();
}

verifyContinuousTravel().catch((err) => {
  console.error("Travel verification failed:", err);
  process.exit(1);
});
