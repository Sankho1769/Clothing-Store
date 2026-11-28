import { chromium } from "playwright";

async function inspectAllSevenModels() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const heroMetrics = await page.evaluate(() => {
    const hero = document.querySelector("#cinematic-fashion-hero");
    const rect = hero.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const containerTop = rect.top + scrollTop;
    const containerHeight = hero.offsetHeight;
    const viewportHeight = window.innerHeight;
    const scrollableDistance = containerHeight - viewportHeight;
    return { containerTop, containerHeight, viewportHeight, scrollableDistance };
  });

  console.log("HERO SCROLL METRICS:", heroMetrics);

  const stages = [
    { idx: 0, name: "Partywear", progress: 0.03 },
    { idx: 1, name: "Mens Formal", progress: 0.20 },
    { idx: 2, name: "Activewear", progress: 0.36 },
    { idx: 3, name: "Streetwear", progress: 0.52 },
    { idx: 4, name: "Womens Formal", progress: 0.68 },
    { idx: 5, name: "Winterwear", progress: 0.84 },
    { idx: 6, name: "Kids", progress: 0.98 },
  ];

  console.log(`\n=== ACCURATE 7-MODEL FRAMING AUDIT (Viewport: 1440x900) ===\n`);

  for (const st of stages) {
    const targetY = heroMetrics.containerTop + heroMetrics.scrollableDistance * st.progress;
    await page.evaluate((y) => window.scrollTo(0, y), targetY);
    await page.waitForTimeout(400);

    const modelInfo = await page.evaluate((stageIdx) => {
      const imgs = Array.from(document.querySelectorAll("img[src*='campaigns/campaign-0']"));
      const targetImg = imgs[stageIdx];
      if (!targetImg) return null;

      const rect = targetImg.getBoundingClientRect();
      const style = window.getComputedStyle(targetImg.parentElement || targetImg);

      return {
        src: targetImg.src,
        alt: targetImg.alt,
        naturalW: targetImg.naturalWidth,
        naturalH: targetImg.naturalHeight,
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
        opacity: style.opacity,
        transform: style.transform,
      };
    }, st.idx);

    if (modelInfo) {
      const headroom = modelInfo.top - 81; // 81px sticky header
      const bottomClearance = 844 - modelInfo.bottom; // 844px telemetry bar
      console.log(`[STAGE ${st.idx + 1}: ${st.name} (p = ${st.progress * 100}%)]`);
      console.log(`  File: ${modelInfo.src.split("/").pop()}`);
      console.log(`  Rendered: ${Math.round(modelInfo.width)}x${Math.round(modelInfo.height)}px (Natural: ${modelInfo.naturalW}x${modelInfo.naturalH})`);
      console.log(`  Top: ${Math.round(modelInfo.top)}px | Headroom below header: +${Math.round(headroom)}px`);
      console.log(`  Bottom: ${Math.round(modelInfo.bottom)}px | Clearance above telemetry: +${Math.round(bottomClearance)}px`);
      console.log(`  Horizontal Pos: [${Math.round(modelInfo.left)}px to ${Math.round(modelInfo.right)}px] (centre = ${Math.round((modelInfo.left + modelInfo.right)/2)}px)`);
      console.log(`  Opacity: ${modelInfo.opacity} | Head Clipped: ${headroom <= 0 ? "YES (FAIL)" : "NO (PASS)"}`);
      console.log(`  Bottom Clipped: ${bottomClearance <= 0 ? "YES (FAIL)" : "NO (PASS)"}\n`);
    }
  }

  await browser.close();
}

inspectAllSevenModels().catch(console.error);
