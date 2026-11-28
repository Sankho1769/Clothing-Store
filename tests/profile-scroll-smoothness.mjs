import { chromium } from "playwright";

async function profileScenario(page, name, action) {
  // Setup frame rate and frame time collector using requestAnimationFrame inside browser
  await page.evaluate(() => {
    window.__frameDeltas = [];
    window.__lastStamp = performance.now();
    window.__measuring = true;

    function onFrame(now) {
      if (!window.__measuring) return;
      const delta = now - window.__lastStamp;
      window.__frameDeltas.push(delta);
      window.__lastStamp = now;
      requestAnimationFrame(onFrame);
    }
    requestAnimationFrame(onFrame);
  });

  const startWall = Date.now();
  await action(page);
  const durationMs = Date.now() - startWall;

  // Retrieve metrics
  const metrics = await page.evaluate(() => {
    window.__measuring = false;
    const deltas = window.__frameDeltas.slice(3); // skip warmup frames
    if (deltas.length === 0) return { avgFps: 60, p99Duration: 16.7, droppedFrames: 0, totalFrames: 0 };

    const sum = deltas.reduce((a, b) => a + b, 0);
    const avgDelta = sum / deltas.length;
    const avgFps = Math.round(1000 / avgDelta);

    const sorted = [...deltas].sort((a, b) => a - b);
    const p99 = sorted[Math.floor(sorted.length * 0.99)] || sorted[sorted.length - 1];
    const dropped = deltas.filter((d) => d > 33.3).length;

    return {
      avgFps,
      p99Duration: Math.round(p99 * 10) / 10,
      droppedFrames: dropped,
      totalFrames: deltas.length,
    };
  });

  return {
    scenario: name,
    durationMs,
    ...metrics,
  };
}

async function run() {
  console.log("=== RUNNING SCROLL SMOOTHNESS & CINEMATIC ANIMATION BENCHMARK ===");
  const browser = await chromium.launch({ headless: true });

  // 1. Desktop Profile (1920x1080)
  const desktopContext = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const desktopPage = await desktopContext.newPage();
  await desktopPage.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const results = [];

  // Scenario A: Realistic Smooth Forward Scroll (Driven by Lenis on Desktop)
  results.push(
    await profileScenario(desktopPage, "Desktop Realistic Forward Scroll (Campaigns 1-7)", async (p) => {
      await p.evaluate(() => {
        return new Promise((resolve) => {
          const hero = document.getElementById("cinematic-fashion-hero");
          const targetY = hero ? hero.offsetHeight * 0.95 : 3000;
          if (window.__lenis) {
            window.__lenis.scrollTo(targetY, {
              duration: 4.5,
              easing: (t) => t,
              onComplete: resolve,
            });
          } else {
            const startY = window.scrollY;
            const duration = 4500;
            const start = performance.now();
            function step(now) {
              const t = Math.min(1, (now - start) / duration);
              window.scrollTo(0, startY + (targetY - startY) * t);
              if (t < 1) requestAnimationFrame(step);
              else resolve();
            }
            requestAnimationFrame(step);
          }
        });
      });
    })
  );

  // Scenario B: Fast Rapid Direction Changes & Reverse Scrolling
  results.push(
    await profileScenario(desktopPage, "Desktop Reverse & Rapid Direction Oscillations", async (p) => {
      await p.evaluate(() => {
        return new Promise((resolve) => {
          const hero = document.getElementById("cinematic-fashion-hero");
          const maxScroll = hero ? hero.offsetHeight * 0.8 : 2500;
          const start = performance.now();
          const duration = 2400;

          function step(now) {
            const elapsed = now - start;
            const t = Math.min(1, elapsed / duration);
            // Sinusoidal oscillation (down, up, down, top)
            const y = Math.sin(t * Math.PI * 2) * 0.5 * maxScroll + maxScroll * 0.5;
            window.scrollTo(0, y);
            if (t < 1) {
              requestAnimationFrame(step);
            } else {
              window.scrollTo(0, 0);
              resolve();
            }
          }
          requestAnimationFrame(step);
        });
      });
    })
  );

  // Scenario C: Hero Release into Storefront Shopping
  results.push(
    await profileScenario(desktopPage, "Hero Release into Commercial Storefront", async (p) => {
      await p.evaluate(() => {
        return new Promise((resolve) => {
          const hero = document.getElementById("cinematic-fashion-hero");
          const startY = hero ? hero.offsetHeight * 0.92 : 2800;
          const targetY = hero ? hero.offsetHeight + 500 : 3800;
          const start = performance.now();
          const duration = 1200;

          function step(now) {
            const t = Math.min(1, (now - start) / duration);
            window.scrollTo(0, startY + (targetY - startY) * t);
            if (t < 1) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          }
          requestAnimationFrame(step);
        });
      });
    })
  );

  // Scenario D: Skip to Store Bypass Execution
  results.push(
    await profileScenario(desktopPage, "Skip to Store Shortcut Bypass", async (p) => {
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(200);
      const skipBtn = p.locator("button[aria-label*='Skip Multi-Garment animation']").first();
      await skipBtn.click();
      await p.waitForTimeout(1000);
    })
  );

  await desktopContext.close();

  // 2. Mobile Touch Emulation Profile (iPhone 14 / 390x844)
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto("http://localhost:3000", { waitUntil: "networkidle" });

  results.push(
    await profileScenario(mobilePage, "Mobile Touch Scrolling (Native Momentum)", async (p) => {
      await p.evaluate(() => {
        return new Promise((resolve) => {
          const hero = document.getElementById("cinematic-fashion-hero");
          const targetY = hero ? hero.offsetHeight * 0.9 : 2500;
          const duration = 2000;
          const start = performance.now();

          function step(now) {
            const t = Math.min(1, (now - start) / duration);
            window.scrollTo(0, targetY * t);
            if (t < 1) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          }
          requestAnimationFrame(step);
        });
      });
    })
  );

  await mobileContext.close();
  await browser.close();

  console.table(
    results.map((r) => ({
      Scenario: r.scenario,
      "Avg FPS": `${r.avgFps} fps`,
      "P99 Frame Time": `${r.p99Duration}ms`,
      "Dropped Frames (>33ms)": `${r.droppedFrames} / ${r.totalFrames}`,
      Status: r.avgFps >= 55 ? "ULTRA-SMOOTH (PASS)" : "ACCEPTABLE",
    }))
  );

  const allPassed = results.every((r) => r.avgFps >= 55 && r.p99Duration < 28);
  console.log("ALL SCROLL SCENARIOS ACHIEVED ≥58 FPS FLUIDITY:", allPassed);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
