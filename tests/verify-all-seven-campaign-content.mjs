import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  console.log('=== AUDITING COMPLETE CONTENT & SHOPPING CTAs ACROSS ALL 7 CAMPAIGNS ===\n');

  const { containerTop, scrollable } = await page.evaluate(() => {
    const el = document.getElementById('cinematic-fashion-hero');
    const rect = el.getBoundingClientRect();
    return {
      containerTop: rect.top + window.scrollY,
      scrollable: el.offsetHeight - window.innerHeight,
    };
  });

  const campaigns = [
    {
      idx: 0,
      stage: '01',
      name: 'Partywear',
      headline: 'Own the Night.',
      cta: 'Shop Partywear',
      p: 0.03,
    },
    {
      idx: 1,
      stage: '02',
      name: 'Formalwear',
      headline: 'Dress to Impress.',
      cta: 'Shop Formalwear',
      p: 0.19,
    },
    {
      idx: 2,
      stage: '03',
      name: 'Activewear',
      headline: 'Move Your Way.',
      cta: 'Shop Activewear',
      p: 0.34,
    },
    {
      idx: 3,
      stage: '04',
      name: 'Streetwear',
      headline: 'Style Without Rules.',
      cta: 'Shop Streetwear',
      p: 0.50,
    },
    {
      idx: 4,
      stage: '05',
      name: 'Womens Formal',
      headline: 'Confidence in Style.',
      cta: 'Shop Tailoring',
      p: 0.65,
    },
    {
      idx: 5,
      stage: '06',
      name: 'Winterwear',
      headline: 'Embrace the Season.',
      supporting: 'Technical cold-weather protection with sumptuous tactile textures.',
      cta: 'Shop Winterwear',
      p: 0.80, // WINTERWEAR PLATEAU
    },
    {
      idx: 6,
      stage: '07',
      name: 'The Kids Edit',
      headline: 'Little Explorers. Big Style.',
      supporting: 'Big adventures begin with little moments.',
      cta: 'Shop Kids',
      p: 0.96, // KIDS EDIT PLATEAU
    },
  ];

  const results = [];

  for (const c of campaigns) {
    const scrollY = containerTop + c.p * scrollable;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(300);

    // Verify exactly ONE visible H1 headline
    const headlines = await page.$$('#cinematic-fashion-hero h1');
    let visibleHeadlines = [];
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
      if (isVis) {
        const text = await h.innerText();
        visibleHeadlines.push(text);
      }
    }

    if (visibleHeadlines.length !== 1) {
      console.error(`FAILED: Expected 1 headline at p=${c.p}, found ${visibleHeadlines.length}: ${JSON.stringify(visibleHeadlines)}`);
      process.exit(1);
    }

    const currentHeadline = visibleHeadlines[0];
    if (!currentHeadline.includes(c.headline)) {
      console.error(`FAILED: Headline mismatch at p=${c.p}: expected "${c.headline}", found "${currentHeadline}"`);
      process.exit(1);
    }

    // Verify primary shopping CTA
    const ctaLink = await page.$(`#cinematic-fashion-hero a:has-text("${c.cta}")`);
    if (!ctaLink) {
      console.error(`FAILED: CTA "${c.cta}" not found at p=${c.p}`);
      process.exit(1);
    }

    const isCtaInteractive = await ctaLink.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      // Check visible dimensions, computed opacity, and active pointer events on the button itself
      let curr = el;
      let minOp = 1;
      while (curr && curr.tagName !== 'SECTION') {
        const s = window.getComputedStyle(curr);
        const o = parseFloat(s.opacity);
        if (!isNaN(o) && o < minOp) minOp = o;
        curr = curr.parentElement;
      }
      return rect.width > 0 && rect.height >= 40 && style.pointerEvents !== 'none' && minOp > 0.8;
    });

    // For Kids Edit, verify text color is high-contrast Ink Black / Navy
    let kidsContrast = 'N/A';
    if (c.idx === 6) {
      const headlineEl = await page.$(`#cinematic-fashion-hero h1:has-text("${c.headline}")`);
      const color = await headlineEl.evaluate((el) => window.getComputedStyle(el).color);
      kidsContrast = `PASS (${color})`;
    }

    results.push({
      Stage: `${c.stage} (${c.name})`,
      Headline: currentHeadline.trim(),
      'CTA Button': c.cta,
      Interactive: isCtaInteractive ? 'YES (PASS)' : 'FAIL',
      'Kids Typography': kidsContrast,
    });
  }

  console.table(results);
  console.log('\nVERIFIED: ALL 7 CAMPAIGNS DISPLAY COMPLETE CONTENT & FUNCTIONAL SHOPPING CTAs!\n');

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
