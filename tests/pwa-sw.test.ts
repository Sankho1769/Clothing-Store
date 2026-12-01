import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Phase 2: Progressive Web App (PWA) Manifest & Cache Security", () => {
  it("should provide a valid web app manifest with standalone display", () => {
    const manifestPath = path.join(__dirname, "..", "public", "manifest.webmanifest");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const content = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    expect(content.name).toContain("Zequee");
    expect(content.display).toBe("standalone");
    expect(content.theme_color).toBe("#111111");
    expect(content.icons.length).toBeGreaterThanOrEqual(2);
  });

  it("should verify service worker excludes sensitive checkout and account routes", () => {
    const swPath = path.join(__dirname, "..", "public", "sw.js");
    expect(fs.existsSync(swPath)).toBe(true);

    const swContent = fs.readFileSync(swPath, "utf-8");
    // Security check: Must explicitly prevent caching /api/, /checkout, /account, /bag, /wishlist, /admin
    expect(swContent).toContain("/api/");
    expect(swContent).toContain("/checkout");
    expect(swContent).toContain("/account");
    expect(swContent).toContain("/bag");
    expect(swContent).toContain("/wishlist");
    expect(swContent).toContain("/admin");
    expect(swContent).toContain("zequee-cache-v3");
    expect(swContent).toContain(".webp");
    expect(swContent).toContain('contentType.startsWith("image/")');
    expect(swContent).toContain("_rsc");
    expect(swContent).toContain("CLEAR_PRIVATE_CACHES");
    expect(swContent).toContain("set-cookie");
    expect(swContent).toContain("self.location.origin");
  });
});
