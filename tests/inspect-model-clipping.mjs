import { chromium } from "playwright";

async function inspectModelClipping() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });

  const header = page.locator("header");
  const headerRect = await header.boundingBox();
  console.log("Header bounding box:", headerRect);

  const stickyStage = page.locator(".sticky.top-0").first();
  const stickyRect = await stickyStage.boundingBox();
  console.log("Sticky Stage bounding box at scroll=0:", stickyRect);

  const track = page.locator("#cinematic-fashion-hero");
  const trackHeight = await track.evaluate((el) => el.offsetHeight);

  const stages = [
    { name: "Partywear", progress: 0.05 },
    { name: "Mens Formal", progress: 0.20 },
    { name: "Activewear", progress: 0.35 },
    { name: "Streetwear", progress: 0.50 },
    { name: "Womens Formal", progress: 0.65 },
    { name: "Winterwear", progress: 0.80 },
    { name: "Kids", progress: 0.95 },
  ];

  for (const st of stages) {
    await page.evaluate((y) => window.scrollTo(0, y), trackHeight * st.progress);
    await page.waitForTimeout(400);

    const modelImgs = await page.$$eval("img[alt*='Model']", (imgs) =>
      imgs.map((img) => {
        const rect = img.getBoundingClientRect();
        const parentRect = img.parentElement?.getBoundingClientRect();
        return {
          alt: img.alt,
          naturalW: img.naturalWidth,
          naturalH: img.naturalHeight,
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
          parentTop: parentRect?.top,
          parentBottom: parentRect?.bottom,
          opacity: window.getComputedStyle(img.parentElement || img).opacity,
        };
      })
    );

    const visible = modelImgs.find((m) => parseFloat(m.opacity) > 0.5);
    console.log(`\n--- ${st.name} (progress: ${st.progress * 100}%) ---`);
    if (visible) {
      console.log(`Model: "${visible.alt}"`);
      console.log(`Natural: ${visible.naturalW}x${visible.naturalH} | Rendered: ${Math.round(visible.width)}x${Math.round(visible.height)}`);
      console.log(`Img Top: ${Math.round(visible.top)}px | Img Bottom: ${Math.round(visible.bottom)}px | Parent Top: ${Math.round(visible.parentTop)}px`);
      console.log(`Header Bottom: ${Math.round(headerRect.top + headerRect.height)}px`);
      if (visible.top < (headerRect.top + headerRect.height)) {
        console.warn(`>>> CLIPPING ALERT: Model top (${Math.round(visible.top)}px) is ABOVE header bottom (${Math.round(headerRect.top + headerRect.height)}px) by ${Math.round((headerRect.top + headerRect.height) - visible.top)}px!`);
      }
      if (visible.top < 0) {
        console.warn(`>>> VIEWPORT CLIPPING ALERT: Model top (${Math.round(visible.top)}px) is above viewport top (0px)!`);
      }
    }
  }

  await browser.close();
}

inspectModelClipping().catch(console.error);
