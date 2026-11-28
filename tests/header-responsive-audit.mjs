import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

async function main() {
  const screenshotsDir = path.resolve('assets/screenshots/header');
  if (!fs.existsSync(screenshotsDir)) {
    fs.mkdirSync(screenshotsDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });

  const viewports = [
    320, 360, 375, 390, 414, 430, 480, 640, 768, 820, 1024, 1280, 1366, 1440, 1536, 1600, 1920, 2560, 3840
  ];

  console.log('=== AUDITING GLOBAL HEADER ACROSS ALL 19 APPROVED VIEWPORTS ===\n');

  const results = [];

  for (const width of viewports) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    const page = await context.newPage();
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

    const auditData = await page.evaluate((vpWidth) => {
      const header = document.querySelector('header');
      const nav = header.querySelector('nav');
      const bagBtn = header.querySelector('button[aria-label*="Shopping bag"]');
      const logo = header.querySelector('a[aria-label="Pink & Lemon Home"]');
      const exploreBtn = header.querySelector('button[aria-haspopup="true"]');

      const headerRect = header.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      const bagRect = bagBtn ? bagBtn.getBoundingClientRect() : null;
      const logoRect = logo ? logo.getBoundingClientRect() : null;

      const docOverflow = document.documentElement.scrollWidth > vpWidth;
      const bagClipped = bagRect ? bagRect.right > vpWidth || bagRect.left < 0 : true;
      const bagClearance = bagRect ? vpWidth - bagRect.right : -1;

      return {
        headerHeight: headerRect.height,
        navWidth: navRect.width,
        docOverflow,
        bagClipped,
        bagWidth: bagRect ? bagRect.width : 0,
        bagClearance,
        hasExplore: !!exploreBtn,
      };
    }, width);

    // Capture screenshot at key representative viewports
    if ([375, 820, 1440, 1920, 2560].includes(width)) {
      const shotPath = path.join(screenshotsDir, `header-viewport-${width}px.png`);
      await page.screenshot({
        path: shotPath,
        clip: { x: 0, y: 0, width, height: 160 },
      });
    }

    const pass = !auditData.docOverflow && !auditData.bagClipped && auditData.bagClearance >= 0;

    results.push({
      Viewport: `${width}px`,
      'Header Height': `${auditData.headerHeight.toFixed(0)}px`,
      'Bag Width': `${auditData.bagWidth.toFixed(0)}px`,
      'Bag Margin Right': `+${auditData.bagClearance.toFixed(1)}px`,
      'Doc Overflow': auditData.docOverflow ? 'OVERFLOW' : 'None',
      Status: pass ? 'CLEAN (PASS)' : 'FAIL',
    });

    await context.close();
  }

  console.table(results);

  const allPassed = results.every((r) => r.Status === 'CLEAN (PASS)');
  console.log(`\nALL 19 VIEWPORTS PASSED WITH ZERO CLIPPING & ZERO OVERFLOW: ${allPassed}\n`);

  if (!allPassed) process.exit(1);

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
