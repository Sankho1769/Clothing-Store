import { chromium } from "playwright";

async function testSticky() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  const stickyAnalysis = await page.evaluate(() => {
    const stickyEl = document.querySelector("section[aria-label*='Style in Motion'] > div.sticky");
    if (!stickyEl) return "No sticky element found";

    let el = stickyEl.parentElement;
    const ancestors = [];
    while (el && el !== document.documentElement) {
      const style = window.getComputedStyle(el);
      const overflow = `${style.overflowX}/${style.overflowY}`;
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
        ancestors.push({ tag: el.tagName, id: el.id, class: el.className, overflow });
      }
      el = el.parentElement;
    }
    return {
      stickyTag: stickyEl.tagName,
      stickyStyle: window.getComputedStyle(stickyEl).position,
      problematicAncestors: ancestors
    };
  });

  console.log("Sticky analysis:", JSON.stringify(stickyAnalysis, null, 2));
  await browser.close();
}

testSticky().catch(console.error);
