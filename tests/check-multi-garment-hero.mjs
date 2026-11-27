import { chromium } from "playwright";

async function verifyMultiGarmentHero() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      console.log(`[BROWSER ${msg.type().toUpperCase()}]:`, msg.text());
    }
  });
  page.on("pageerror", (err) => {
    console.log("[PAGE EXCEPTION]:", err.message);
  });

  console.log("Navigating to http://localhost:3000 ...");
  await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);

  const heroSection = page.locator("section[aria-label*='Multi-Garment']");
  const box = await heroSection.boundingBox();
  console.log("Multi-Garment Hero Section Bounding Box:", box);

  if (!box) {
    console.error("Multi-garment hero section not found!");
    await browser.close();
    process.exit(1);
  }

  const totalTrack = box.height - 900;
  console.log("Total scrollable track:", totalTrack);

  // 5 Multi-garment Stages to verify
  const stages = [
    {
      progress: 0.05,
      expectedHeadline: "Everyday",
      expectedItalic: "Elegance.",
      stageName: "Stage 1 (Blazer)",
      file: "assets/screenshots/multi-garment-01-blazer.png",
      cta: "SHOP BLAZERS",
    },
    {
      progress: 0.28,
      expectedHeadline: "Dress to",
      expectedItalic: "Impress.",
      stageName: "Stage 2 (Formal Suit)",
      file: "assets/screenshots/multi-garment-02-formal.png",
      cta: "SHOP FORMAL SUITS",
    },
    {
      progress: 0.50,
      expectedHeadline: "Made for the",
      expectedItalic: "Occasion.",
      stageName: "Stage 3 (Party Dress)",
      file: "assets/screenshots/multi-garment-03-party-dress.png",
      cta: "SHOP PARTY DRESSES",
    },
    {
      progress: 0.72,
      expectedHeadline: "Style Without",
      expectedItalic: "Rules.",
      stageName: "Stage 4 (Streetwear Hoodie)",
      file: "assets/screenshots/multi-garment-04-streetwear.png",
      cta: "SHOP STREETWEAR",
    },
    {
      progress: 0.94,
      expectedHeadline: "Style for",
      expectedItalic: "Everyone.",
      stageName: "Stage 5 (Kids & Family)",
      file: "assets/screenshots/multi-garment-05-kids.png",
      cta: "SHOP KIDS",
    },
  ];

  const results = [];

  for (const st of stages) {
    const scrollY = box.y + totalTrack * st.progress;
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await page.waitForTimeout(1500);

    const stageData = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      const h1 = document.querySelector("h1");
      const activeLook = Array.from(
        document.querySelectorAll("button.bg-brand-pink.text-white")
      )
        .map((b) => b.textContent?.trim())
        .find(Boolean);

      return {
        canvasFound: Boolean(canvas),
        headlineText: h1?.textContent?.replace(/\s+/g, " ")?.trim(),
        activeLook,
      };
    });

    try {
      await page.screenshot({ path: st.file, timeout: 5000 });
    } catch (e) {
      console.warn(`Screenshot warning for ${st.stageName}:`, e.message);
    }

    const headlineMatches =
      stageData.headlineText?.includes(st.expectedHeadline) &&
      stageData.headlineText?.includes(st.expectedItalic);

    results.push({
      stage: st.stageName,
      progress: `${Math.round(st.progress * 100)}%`,
      canvasActive: stageData.canvasFound,
      headline: stageData.headlineText,
      activeLook: stageData.activeLook,
      headlineMatches,
      screenshot: st.file,
    });

    console.log(
      `Verified ${st.stageName} at ${Math.round(st.progress * 100)}%: "${stageData.headlineText}" (look: ${stageData.activeLook})`
    );
  }

  // Verify interactive Stage Navigation Buttons
  console.log("\nTesting interactive Runway Look pill buttons...");
  const formalLookBtn = page.getByRole("button", { name: "Formalwear" });
  await formalLookBtn.click();
  await page.waitForTimeout(1000);
  const formalHeadline = await page.evaluate(() =>
    document.querySelector("h1")?.textContent?.replace(/\s+/g, " ")?.trim()
  );
  console.log("Clicked 'Formalwear' -> Active Headline:", formalHeadline);

  // Verify Skip to Shopping button bypass (Path B)
  console.log("\nTesting Skip to Shopping button...");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  const skipBtn = page.getByRole("button", { name: /Skip Multi-Garment animation/i });
  await skipBtn.click();
  await page.waitForTimeout(1000);

  const scrollAfterSkip = await page.evaluate(() => window.scrollY);
  console.log("Scroll position after clicking Skip:", scrollAfterSkip);
  const pastHero = scrollAfterSkip >= totalTrack * 0.85;

  console.log("\n=== MULTI-GARMENT RUNWAY AUDIT RESULTS ===");
  console.table(results);
  console.log(`Direct Skip Bypass: ${pastHero} (scrolled to ${scrollAfterSkip}px)`);

  await browser.close();
}

verifyMultiGarmentHero().catch((err) => {
  console.error("Multi-Garment Hero audit error:", err);
  process.exit(1);
});
