import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Product } from "@/lib/commerce/types";
import { ProductCard } from "@/components/product/ProductCard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));
vi.mock("@/lib/commerce/commerce-service", () => ({
  CommerceService: { formatPrice: () => "$120.00" },
}));
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: () => ({ toggleWishlist: vi.fn(), isInWishlist: () => false }),
}));
vi.mock("@/lib/store/useMarketStore", () => ({
  useMarketStore: () => ({ currentRegion: { taxIncluded: false } }),
}));
vi.mock("@/lib/store/useCartStore", () => ({
  useCartStore: (selector: (state: { addItem: () => void }) => unknown) => selector({ addItem: vi.fn() }),
}));

const product = {
  id: "test-coat",
  slug: "test-coat",
  title: "Test Coat",
  subtitle: "A synthetic test product",
  description: "Used only for component regression tests.",
  department: "women",
  category: "outerwear",
  collection: "Test collection",
  material: "Cotton",
  careInstructions: "Dry clean",
  basePriceUSD: 12000,
  images: ["data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="],
  colors: [{ name: "Ink", hex: "#111111" }],
  sizes: ["S", "M"],
  variants: [],
} as Product;

describe("ProductCard image hydration", () => {
  let container: HTMLDivElement;
  let root: Root;
  let imageState: "loading" | "cached" | "loaded";

  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    imageState = "loading";
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockImplementation(() => imageState !== "loading");
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockImplementation(() => imageState === "loading" ? 0 : 1);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("reveals an image already complete when hydration commits", async () => {
    imageState = "cached";
    await act(async () => root.render(<ProductCard product={product} />));
    expect(container.querySelector('[data-testid="product-card-image-skeleton"]')).toBeNull();
    expect(container.querySelector('[data-testid="product-card-image"]')?.className).toContain("opacity-100");
  });

  it("dismisses the loading skeleton after a normal image load", async () => {
    await act(async () => root.render(<ProductCard product={product} />));
    expect(container.querySelector('[data-testid="product-card-image-skeleton"]')).not.toBeNull();
    imageState = "loaded";
    await act(async () => {
      container.querySelector('[data-testid="product-card-image"]')?.dispatchEvent(new Event("load"));
    });
    expect(container.querySelector('[data-testid="product-card-image-skeleton"]')).toBeNull();
    expect(container.querySelector('[data-testid="product-card-image"]')?.className).toContain("opacity-100");
  });

  it("shows the product fallback when the source fails", async () => {
    await act(async () => root.render(<ProductCard product={product} />));
    await act(async () => {
      container.querySelector('[data-testid="product-card-image"]')?.dispatchEvent(new Event("error"));
    });
    const image = container.querySelector('[data-testid="product-card-image"]');
    expect(image?.getAttribute("src")).toBe("/images/product-placeholder.svg");
    expect(image?.className).toContain("opacity-100");
    expect(container.querySelector('[data-testid="product-card-image-skeleton"]')).toBeNull();
  });
});
