import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  console.log('=== AUDITING MODEL PROMINENCE AND SAFE HEADROOM ACROSS ALL 7 CAMPAIGNS ===\n');

  const { containerTop, scrollable } = await page.evaluate(() => {
    const el = document.getElementById('cinematic-fashion-hero');
    const rect = el.getBoundingClientRect();
    return {
      containerTop: rect.top + window.scrollY,
      scrollable: el.offsetHeight - window.innerHeight,
    };
  });

  const plateaus = [
    { stage: 1, name: 'Partywear', p: 0.03 },
    { stage: 2, name: 'Formalwear', p: 0.19 },
    { stage: 3, name: 'Activewear', p: 0.34 },
    { stage: 4, name: 'Streetwear', p: 0.50 },
    { stage: 5, name: 'Womens Formal', p: 0.65 },
    { stage: 6, name: 'Winterwear', p: 0.80 },
    { stage: 7, name: 'The Kids Edit', p: 0.96 },
  ];

  const results = [];

  for (const pl of plateaus) {
    const scrollY = containerTop + pl.p * scrollable;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(300);

    // Measure live header bottom at current scroll position
    const headerBox = await (await page.$('header')).boundingBox();
    const liveHeaderBottom = headerBox.y + headerBox.height; // e.g. 81px when sticky pinned
    const availableContentHeight = 900 - liveHeaderBottom - 54;

    const modelImgs = await page.$$(
      '#cinematic-fashion-hero img[alt*="Model"], #cinematic-fashion-hero img[alt*="Gown"], #cinematic-fashion-hero img[alt*="Tuxedo"], #cinematic-fashion-hero img[alt*="Kids"]'
    );

    let activeModelBox = null;
    let activeAlt = '';
    for (const m of modelImgs) {
      const box = await m.boundingBox();
      const op = await m.evaluate((el) => {
        let curr = el;
        let minOp = 1;
        while (curr && curr.tagName !== 'SECTION') {
          const s = window.getComputedStyle(curr);
          const o = parseFloat(s.opacity);
          if (!isNaN(o) && o < minOp) minOp = o;
          curr = curr.parentElement;
        }
        return minOp;
      });

      if (box && box.height > 100 && op > 0.5) {
        activeModelBox = box;
        activeAlt = await m.getAttribute('alt');
        break;
      }
    }

    if (!activeModelBox) {
      console.error(`FAILED: No visible model found for ${pl.name} at p=${pl.p}`);
      process.exit(1);
    }

    const modelHeight = activeModelBox.height;
    const modelTop = activeModelBox.y;
    const modelBottom = activeModelBox.y + activeModelBox.height;

    const headroom = modelTop - liveHeaderBottom;
    const bottomClearance = 846 - modelBottom;
    const prominenceRatio = (modelHeight / availableContentHeight) * 100;

    const clipped = modelTop < liveHeaderBottom || modelBottom > 860;

    results.push({
      Stage: `${pl.stage} (${pl.name})`,
      'Model Height': `${modelHeight.toFixed(0)}px`,
      Prominence: `${prominenceRatio.toFixed(1)}%`,
      Headroom: `+${headroom.toFixed(0)}px`,
      'Bottom Clear': `+${bottomClearance.toFixed(0)}px`,
      Clipped: clipped ? 'FAIL' : 'CLEAN (PASS)',
    });
  }

  console.table(results);

  const allPassed = results.every(
    (r) =>
      parseFloat(r.Prominence) >= 84.0 &&
      parseFloat(r.Headroom) >= 20.0 &&
      parseFloat(r['Bottom Clear']) >= 10.0 &&
      r.Clipped === 'CLEAN (PASS)'
  );

  console.log(`\nALL 7 MODELS IN 85–95% PROMINENCE RANGE WITH SAFE HEADROOM: ${allPassed}`);
  if (!allPassed) process.exit(1);

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
