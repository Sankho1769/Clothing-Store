import { expect, test } from "@playwright/test";

const widths = [320, 360, 390, 430, 640, 768, 1024, 1440];

test.describe("product detail image labels", () => {
  for (const width of widths) {
    test(`labels remain separate at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/products/sculptural-silk-trench-coat", { waitUntil: "domcontentloaded" });
      const frame = page.getByTestId("product-image-frame");
      const perspective = page.getByTestId("product-angle-badge");
      const color = page.getByTestId("product-color-badge");
      await expect(frame).toBeVisible();
      await expect(perspective).toBeVisible();
      await expect(color).toBeVisible();

      const boxes = await Promise.all([frame.boundingBox(), perspective.boundingBox(), color.boundingBox()]);
      expect(boxes.every(Boolean)).toBe(true);
      const [frameBox, perspectiveBox, colorBox] = boxes as NonNullable<(typeof boxes)[number]>[];
      const intersectionWidth = Math.max(0, Math.min(perspectiveBox.x + perspectiveBox.width, colorBox.x + colorBox.width) - Math.max(perspectiveBox.x, colorBox.x));
      const intersectionHeight = Math.max(0, Math.min(perspectiveBox.y + perspectiveBox.height, colorBox.y + colorBox.height) - Math.max(perspectiveBox.y, colorBox.y));
      expect(intersectionWidth * intersectionHeight).toBe(0);
      for (const badge of [perspectiveBox, colorBox]) {
        expect(badge.x).toBeGreaterThanOrEqual(frameBox.x);
        expect(badge.x + badge.width).toBeLessThanOrEqual(frameBox.x + frameBox.width);
        expect(badge.y).toBeGreaterThanOrEqual(frameBox.y);
        expect(badge.y + badge.height).toBeLessThanOrEqual(frameBox.y + frameBox.height);
      }
      if (width === 390) await page.screenshot({ path: test.info().outputPath("corrected-product-details-mobile.png"), animations: "disabled" });
    });
  }
});

test("catalogue filtering leaves loaded product images visible on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Filter catalogue by title, category, or fabric").fill("Belted Trench Coat");
  const cards = page.locator("article");
  await expect(cards.first()).toBeVisible();
  await expect(cards).toHaveCount(1);
  const image = cards.first().getByTestId("product-card-image");
  await expect.poll(async () => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  await expect(cards.first().getByTestId("product-card-image-skeleton")).toHaveCount(0);
  await expect(image).toHaveClass(/opacity-100/);
});

test("anonymous session verification returns a normal signed-out response", async ({ request }) => {
  const response = await request.get("/api/auth/session");
  expect(response.status()).toBe(200);
  await expect(response).toBeOK();
  await expect(response.json()).resolves.toMatchObject({ authenticated: false, customer: null });
});
