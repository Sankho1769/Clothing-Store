import path from "path";
import { test, expect } from "@playwright/test";

const ARTIFACT_DIR = process.env.CI
  ? path.resolve(process.cwd(), "test-results/admin-screenshots")
  : "C:/Users/SHUBHAM/.gemini/antigravity/brain/2dba8efe-476f-4097-bddf-af1a15a87e87/admin-screenshots";

test.describe("Admin Dashboard Desktop & Mobile Verification", () => {
  test("renders Protected Admin Console cleanly without console errors or horizontal overflow", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Protected Admin Console/i })).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByRole("heading", { name: /Primary Admin Authentication/i })).toBeVisible({
      timeout: 20000,
    });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);

    const filename =
      testInfo.project.name === "mobile-chrome"
        ? "admin-mobile-login.png"
        : "admin-desktop-login.png";
    await page.screenshot({ path: `${ARTIFACT_DIR}/${filename}`, fullPage: true });
  });
});
