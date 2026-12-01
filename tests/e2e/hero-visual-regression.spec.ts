import { test, expect, type Page } from "@playwright/test";
import fs from "fs";
import path from "path";

interface CampaignSpec {
  id: string;
  stageNumber: string;
  headline: string;
  ctaText: string;
  ctaHref: string;
  modelPosition: "left" | "right";
  plateauP: number;
  imageSrc: string;
  envImage: string;
}

const CAMPAIGNS: CampaignSpec[] = [
  {
    id: "partywear",
    stageNumber: "01",
    headline: "Own the Night.",
    ctaText: "Shop Partywear",
    ctaHref: "/shop?category=dresses&department=women",
    modelPosition: "left",
    plateauP: 0.03,
    imageSrc: "/campaigns/campaign-01-partywear.webp",
    envImage: "/campaigns/environments/env-01-partywear.webp",
  },
  {
    id: "mens-formal",
    stageNumber: "02",
    headline: "Dress to Impress.",
    ctaText: "Shop Formalwear",
    ctaHref: "/shop?category=tailoring&department=men",
    modelPosition: "right",
    plateauP: 0.19,
    imageSrc: "/campaigns/campaign-02-formalwear.webp",
    envImage: "/campaigns/environments/env-02-formalwear.webp",
  },
  {
    id: "activewear",
    stageNumber: "03",
    headline: "Move Your Way.",
    ctaText: "Shop Activewear",
    ctaHref: "/shop?category=outerwear&department=women",
    modelPosition: "left",
    plateauP: 0.34,
    imageSrc: "/campaigns/campaign-03-activewear.webp",
    envImage: "/campaigns/environments/env-03-activewear.webp",
  },
  {
    id: "streetwear",
    stageNumber: "04",
    headline: "Style Without Rules.",
    ctaText: "Shop Streetwear",
    ctaHref: "/shop?category=outerwear&department=men",
    modelPosition: "right",
    plateauP: 0.495,
    imageSrc: "/campaigns/campaign-04-streetwear.webp",
    envImage: "/campaigns/environments/env-04-streetwear.webp",
  },
  {
    id: "womens-formal",
    stageNumber: "05",
    headline: "Confidence in Style.",
    ctaText: "Shop Tailoring",
    ctaHref: "/shop?category=tailoring&department=women",
    modelPosition: "left",
    plateauP: 0.65,
    imageSrc: "/campaigns/campaign-05-womens-formal.webp",
    envImage: "/campaigns/environments/env-05-womens-formal.webp",
  },
  {
    id: "winterwear",
    stageNumber: "06",
    headline: "Embrace the Season.",
    ctaText: "Shop Winterwear",
    ctaHref: "/shop?category=outerwear",
    modelPosition: "right",
    plateauP: 0.80,
    imageSrc: "/campaigns/campaign-06-winterwear.webp",
    envImage: "/campaigns/environments/env-06-winterwear.webp",
  },
  {
    id: "kids-fashion",
    stageNumber: "07",
    headline: "Little Explorers. Big Style.",
    ctaText: "Shop Kids",
    ctaHref: "/kids",
    modelPosition: "left",
    plateauP: 0.96,
    imageSrc: "/campaigns/campaign-07-kids.webp",
    envImage: "/campaigns/environments/env-07-kids.webp",
  },
];

async function scrollHeroToProgress(page: Page, progress: number) {
  await page.evaluate((p) => {
    const hero = document.getElementById("cinematic-fashion-hero");
    if (!hero) throw new Error("Hero section not found");
    const rect = hero.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const travel = Math.max(1, hero.offsetHeight - window.innerHeight);
    window.scrollTo(0, Math.round(top + travel * p));
  }, progress);
  await page.waitForTimeout(450);
}

async function assertCampaignRendered(
  page: Page,
  campaign: CampaignSpec,
  isDesktop: boolean
) {
  const counter = page.locator("#cinematic-fashion-hero .tabular-nums");
  await expect(counter).toHaveText(`${campaign.stageNumber} / 07`);

  const cta = page.locator("#cinematic-fashion-hero").getByRole("link", { name: campaign.ctaText });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", campaign.ctaHref);

  const heading = page
    .locator("#cinematic-fashion-hero h1")
    .filter({ hasText: campaign.headline });
  await expect(heading).toBeVisible();

  const metrics = await page.evaluate(
    ({ id }) => {
      const modelImg = document.querySelector(
        `#cinematic-fashion-hero img[data-hero-stage="${id}"][data-hero-kind="model"]`
      ) as HTMLImageElement | null;
      const envImg = document.querySelector(
        `#cinematic-fashion-hero img[data-hero-stage="${id}"][data-hero-kind="environment"]`
      ) as HTMLImageElement | null;

      if (!modelImg || !envImg) {
        return { missing: true };
      }

      const modelWrapper = modelImg.parentElement as HTMLElement;
      const envOuter = envImg.parentElement?.parentElement as HTMLElement;
      const modelRect = modelImg.getBoundingClientRect();
      const vw = window.innerWidth;

      // Ensure no duplicate active models simultaneously visible at full opacity
      const allModels = Array.from(
        document.querySelectorAll('#cinematic-fashion-hero img[data-hero-kind="model"]')
      );
      const visibleModelCount = allModels.filter(
        (m) => parseFloat(getComputedStyle(m.parentElement as HTMLElement).opacity) > 0.85
      ).length;

      return {
        missing: false,
        modelSrc: modelImg.getAttribute("src"),
        modelComplete: modelImg.complete,
        modelNaturalWidth: modelImg.naturalWidth,
        modelNaturalHeight: modelImg.naturalHeight,
        modelOpacity: parseFloat(getComputedStyle(modelWrapper).opacity),
        modelVisibility: getComputedStyle(modelImg).visibility,
        modelBox: {
          x: Math.round(modelRect.x),
          y: Math.round(modelRect.y),
          width: Math.round(modelRect.width),
          height: Math.round(modelRect.height),
          centerX: Math.round(modelRect.x + modelRect.width / 2),
        },
        viewportWidth: vw,
        envComplete: envImg.complete,
        envNaturalWidth: envImg.naturalWidth,
        envNaturalHeight: envImg.naturalHeight,
        envOpacity: parseFloat(getComputedStyle(envOuter).opacity),
        visibleModelCount,
        docOverflowPx: document.documentElement.scrollWidth - vw,
      };
    },
    { id: campaign.id }
  );

  expect(metrics.missing).toBe(false);
  expect(metrics.modelComplete).toBe(true);
  expect(metrics.modelNaturalWidth).toBeGreaterThan(0);
  expect(metrics.modelNaturalHeight).toBeGreaterThan(0);
  expect(metrics.modelOpacity).toBeGreaterThan(0.95);
  expect(metrics.modelVisibility).toBe("visible");
  expect(metrics.modelBox!.width).toBeGreaterThan(80);
  expect(metrics.modelBox!.height).toBeGreaterThan(150);

  expect(metrics.envComplete).toBe(true);
  expect(metrics.envNaturalWidth).toBeGreaterThan(0);
  expect(metrics.envNaturalHeight).toBeGreaterThan(0);
  expect(metrics.envOpacity).toBeGreaterThan(0.95);

  expect(metrics.visibleModelCount).toBe(1);
  expect(metrics.docOverflowPx).toBeLessThanOrEqual(0);

  if (isDesktop) {
    if (campaign.modelPosition === "left") {
      expect(metrics.modelBox!.centerX).toBeLessThan(metrics.viewportWidth! / 2);
    } else {
      expect(metrics.modelBox!.centerX).toBeGreaterThan(metrics.viewportWidth! / 2);
    }
  }
}

test.describe("Hero Seven-Campaign Asset, Scroll & Recovery Regression", () => {
  test("Verifies all 7 campaigns forward/reverse scrolling, Winterwear refresh, Skip/Return, and captures screenshots", async ({
    page,
  }, testInfo) => {
    const failedHeroRequests: Array<{ url: string; reason: string }> = [];
    const badStatusResponses: Array<{ url: string; status: number; contentType: string | null }> = [];
    const consoleErrors: string[] = [];

    const seenHeroRequestUrls: string[] = [];

    page.on("request", (req) => {
      if (req.url().includes("/campaigns/")) {
        seenHeroRequestUrls.push(req.url());
      }
    });
    page.on("requestfailed", (req) => {
      if (req.url().includes("/campaigns/") || req.url().includes("assets.mixkit.co")) {
        failedHeroRequests.push({
          url: req.url(),
          reason: req.failure()?.errorText || "unknown",
        });
      }
    });
    page.on("response", (res) => {
      if (res.url().includes("/campaigns/")) {
        const ct = res.headers()["content-type"] || null;
        if (res.status() === 200 && !ct?.startsWith("image/")) {
          badStatusResponses.push({ url: res.url(), status: res.status(), contentType: ct });
        } else if (res.status() !== 200 && res.status() !== 304) {
          badStatusResponses.push({ url: res.url(), status: res.status(), contentType: ct });
        }
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/", { waitUntil: "networkidle" });
    const vw = page.viewportSize()?.width ?? 1440;
    const isDesktop = vw >= 1024;
    const shotDir = path.resolve("test-results", "hero-regression", testInfo.project.name);
    fs.mkdirSync(shotDir, { recursive: true });

    // 1. Forward pass across all 7 campaigns with visual screenshots
    for (const c of CAMPAIGNS) {
      await scrollHeroToProgress(page, c.plateauP);
      await assertCampaignRendered(page, c, isDesktop);
      await page.screenshot({ path: path.join(shotDir, `stage-${c.stageNumber}-${c.id}.png`) });
    }

    // 2. Rapid reverse & alternating scroll back to Winterwear (06), Activewear (03), Partywear (01)
    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP); // 06 Winterwear
    await assertCampaignRendered(page, CAMPAIGNS[5], isDesktop);

    await scrollHeroToProgress(page, CAMPAIGNS[2].plateauP); // 03 Activewear
    await assertCampaignRendered(page, CAMPAIGNS[2], isDesktop);

    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP); // Back to 06 Winterwear again
    await assertCampaignRendered(page, CAMPAIGNS[5], isDesktop);

    // 3. Browser reload recovery test at Stage 06 (Winterwear)
    await page.reload({ waitUntil: "networkidle" });
    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP);
    await assertCampaignRendered(page, CAMPAIGNS[5], isDesktop);

    // 4. Skip to Store -> Return to Hero Stage 01 & Stage 06
    await scrollHeroToProgress(page, CAMPAIGNS[0].plateauP);
    await page
      .locator("#cinematic-fashion-hero")
      .getByRole("button", { name: /Skip.*animation|SKIP TO STORE/i })
      .click();
    await page.waitForTimeout(700);
    await expect(page.locator("#shop-by-department")).toBeVisible();

    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP);
    await assertCampaignRendered(page, CAMPAIGNS[5], isDesktop);

    expect(failedHeroRequests).toEqual([]);
    expect(badStatusResponses).toEqual([]);
    expect(seenHeroRequestUrls.some((u) => u.includes(".png") || u.includes(".jpg"))).toBe(false);
    expect(consoleErrors.filter((e) => !e.includes("favicon"))).toEqual([]);
  });

  test("Recovers gracefully via PNG fallback and suppresses orphan shadow if all assets fail", async ({
    page,
  }) => {
    // Abort primary WebP model for Winterwear (06) to simulate transient CDN/WebP delivery failure
    await page.route("**/campaigns/campaign-06-winterwear.webp*", (route) => route.abort("failed"));

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP);

    const winterModelLocator = page.locator(
      '#cinematic-fashion-hero img[data-hero-stage="winterwear"][data-hero-kind="model"]'
    );
    await expect(winterModelLocator).toHaveAttribute("src", "/campaigns/campaign-06-winterwear.png");

    await expect
      .poll(
        () =>
          winterModelLocator.evaluate((img: HTMLImageElement) => ({
            src: img.getAttribute("src"),
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          })),
        { timeout: 10000 }
      )
      .toMatchObject({
        src: "/campaigns/campaign-06-winterwear.png",
        complete: true,
      });

    const fallbackMetrics = await winterModelLocator.evaluate((img: HTMLImageElement) => ({
      src: img.getAttribute("src"),
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    }));

    expect(fallbackMetrics.naturalWidth).toBeGreaterThan(0);
    expect(fallbackMetrics.naturalHeight).toBeGreaterThan(0);

    // Clear SW caches and abort BOTH WebP and PNG -> verify broken img + orphaned shadows are suppressed
    await page.evaluate(async () => {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    });
    await page.unroute("**/campaigns/campaign-06-winterwear.webp*");
    await page.route("**/campaigns/campaign-06-winterwear.*", (route) => route.abort("failed"));

    await page.reload({ waitUntil: "domcontentloaded" });
    await scrollHeroToProgress(page, CAMPAIGNS[5].plateauP);
    await expect(winterModelLocator).toHaveCount(0);
    await expect(
      page.locator("#cinematic-fashion-hero .z-20 > div").nth(5).locator(".blur-lg")
    ).toHaveCount(0);

    const totalFailureState = await page.evaluate(() => {
      const modelImg = document.querySelector(
        '#cinematic-fashion-hero img[data-hero-stage="winterwear"][data-hero-kind="model"]'
      );
      const ctaVisible = Array.from(
        document.querySelectorAll("#cinematic-fashion-hero a")
      ).some((a) => a.textContent?.includes("Shop Winterwear"));
      return {
        brokenImgPresent: Boolean(modelImg),
        ctaPresent: ctaVisible,
      };
    });

    expect(totalFailureState.brokenImgPresent).toBe(false);
    expect(totalFailureState.ctaPresent).toBe(true);
  });

  test("Reduced-motion fallback renders valid model and environment without broken images", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });

    const rmMetrics = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("section img[data-hero-stage]")) as HTMLImageElement[];
      return imgs.map((img) => ({
        kind: img.getAttribute("data-hero-kind"),
        stage: img.getAttribute("data-hero-stage"),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      }));
    });

    expect(rmMetrics.length).toBeGreaterThanOrEqual(2);
    for (const m of rmMetrics) {
      expect(m.complete).toBe(true);
      expect(m.naturalWidth).toBeGreaterThan(0);
      expect(m.naturalHeight).toBeGreaterThan(0);
    }
  });
});
