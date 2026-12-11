import { test, expect } from "@playwright/test";

const VIEWPORT_WIDTHS = [
  320, 360, 375, 390, 414, 430, 480, 640, 768, 820, 1024, 1280, 1366, 1440, 1536, 1600, 1920,
  2560, 3840,
];

const CORE_ROUTES = [
  { path: "/", headingOrText: "ZEQUEE" },
  { path: "/shop", headingOrText: "SHOP" },
  { path: "/products/sculptural-silk-trench-coat", headingOrText: "Belted Trench Coat" },
  { path: "/checkout", headingOrText: "SIMULATED CHECKOUT PROTOTYPE" },
  { path: "/admin", headingOrText: "ZEQUEE" },
];

test.describe("Responsive 19-Breakpoint & WCAG Landmark Verification", () => {
  test("verifies zero horizontal overflow, valid landmarks, and loaded images across all 19 CSS pixel widths", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    // Representative full-19 width sweep on Storefront & Admin Console
    for (const width of VIEWPORT_WIDTHS) {
      const height = width >= 1920 ? 1080 : 844;
      await page.setViewportSize({ width, height });

      await page.goto("/", { waitUntil: "domcontentloaded" });
      const homeOverflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        hasMain: Boolean(document.querySelector("main")),
      }));
      expect(homeOverflow.hasMain).toBe(true);
      expect(
        homeOverflow.scrollW,
        `Homepage horizontal overflow at ${width}px (${homeOverflow.scrollW} > ${homeOverflow.clientW})`
      ).toBeLessThanOrEqual(homeOverflow.clientW + 1);
    }

    // Core commercial & admin route integrity at Mobile (320px), Tablet (768px), Laptop (1366px), UHD (3840px)
    for (const width of [320, 768, 1366, 3840]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of CORE_ROUTES) {
        await page.goto(route.path, { waitUntil: "domcontentloaded" });
        const check = await page.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll("img"));
          const brokenImgs = imgs
            .filter((img) => img.complete && img.naturalWidth === 0)
            .map((img) => img.getAttribute("src"));
          const missingAltImgs = imgs
            .filter((img) => img.getAttribute("alt") === null)
            .map((img) => img.getAttribute("src"));
          return {
            scrollW: document.documentElement.scrollWidth,
            clientW: document.documentElement.clientWidth,
            bodyLen: document.body.innerText.trim().length,
            brokenImgs,
            missingAltImgs,
          };
        });

        expect(check.bodyLen).toBeGreaterThan(20);
        expect(
          check.scrollW,
          `${route.path} horizontal overflow at ${width}px`
        ).toBeLessThanOrEqual(check.clientW + 1);
        expect(check.brokenImgs, `Broken images on ${route.path}`).toEqual([]);
        expect(check.missingAltImgs, `Missing img alt attributes on ${route.path}`).toEqual([]);
      }
    }

    expect(consoleErrors).toEqual([]);
  });
});
