import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  const outDir = path.resolve('assets/screenshots/transitions');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const { containerTop, scrollable } = await page.evaluate(() => {
    const el = document.getElementById('cinematic-fashion-hero');
    const rect = el.getBoundingClientRect();
    return {
      containerTop: rect.top + window.scrollY,
      scrollable: el.offsetHeight - window.innerHeight,
    };
  });

  console.log('=== AUDITING 7-PHASE TRANSITION CHECKPOINTS (0%, 15%, 30%, 50%, 80%, 90%, 100%) ===\n');

  const transitionsToAudit = [
    { name: 'T0 (Partywear -> Formalwear)', start: 0.0730, end: 0.1530 },
    { name: 'T5 (Winterwear -> The Kids Edit)', start: 0.8400, end: 0.9200 },
  ];

  const checkpoints = [
    { pct: 0, label: '0% (Resting / Phase A start)' },
    { pct: 15, label: '15% (Phase A end: Text Disappears)' },
    { pct: 30, label: '30% (Phase B end: Spin Prep & Anticipation)' },
    { pct: 50, label: '50% (Phase D: Central Outfit & Env Hand-off)' },
    { pct: 80, label: '80% (Phase E: Model Travel to Opposite Flank)' },
    { pct: 90, label: '90% (Phase F: Model Settles)' },
    { pct: 100, label: '100% (Phase G: New Text Appears)' },
  ];

  for (const t of transitionsToAudit) {
    console.log(`--- Auditing ${t.name} ---`);
    const w = t.end - t.start;

    for (const cp of checkpoints) {
      const u = cp.pct / 100.0;
      const p = t.start + u * w;
      const scrollY = containerTop + p * scrollable;

      await page.evaluate((y) => window.scrollTo(0, y), scrollY);
      await page.waitForTimeout(250);

      // Inspect visible headlines count
      const headlines = await page.$$('#cinematic-fashion-hero h1');
      let visibleHeadlines = 0;
      for (const h of headlines) {
        const isVis = await h.evaluate((el) => {
          let curr = el;
          while (curr && curr.tagName !== 'SECTION') {
            const style = window.getComputedStyle(curr);
            if (parseFloat(style.opacity) < 0.2) return false;
            curr = curr.parentElement;
          }
          return true;
        });
        if (isVis) visibleHeadlines++;
      }

      // At u between 0.15 and 0.85, headlines should be 0 (clean runway during spin!)
      // At u == 0 or u == 1.0, headlines should be exactly 1
      const headlineCompliant =
        cp.pct === 0 || cp.pct === 100
          ? visibleHeadlines === 1
          : visibleHeadlines <= 0;

      // Save screenshot
      const shotName = `${t.name.split(' ')[0]}-phase-${String(cp.pct).padStart(3, '0')}pct.png`;
      await page.screenshot({ path: path.join(outDir, shotName) });

      console.log(
        `  ${cp.label.padEnd(45)} | p=${p.toFixed(4)} | Visible Headlines: ${visibleHeadlines} | Compliant: ${
          headlineCompliant ? 'PASS' : 'FAIL'
        }`
      );

      if (!headlineCompliant) {
        console.error(`FAILED: Non-compliant headline visibility at ${cp.label}`);
        process.exit(1);
      }
    }
    console.log('');
  }

  console.log('VERIFIED: ALL 7-PHASE TRANSITION CHECKPOINTS STRICTLY COMPLIANT!\n');
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
