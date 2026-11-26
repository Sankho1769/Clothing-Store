import { describe, it, expect, beforeEach } from "vitest";
import { useCartStore } from "../src/lib/store/useCartStore";

describe("Cart Store State & Undo Toasts (Pattern 02 & 05)", () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
    useCartStore.getState().removeDiscount();
  });

  it("should add new items to the shopping bag", () => {
    const store = useCartStore.getState();
    store.addItem({
      productId: "PKLM-W-001",
      productSlug: "silk-trench",
      productTitle: "Sculptural Silk Trench Coat",
      productImage: "https://example.com/img.jpg",
      variantId: "var-001",
      size: "S",
      colorName: "Signature Pink",
      colorHex: "#F43F91",
      unitPriceUSD: 68000,
      quantity: 1,
    });

    expect(useCartStore.getState().items.length).toBe(1);
    expect(useCartStore.getState().getTotalItemsCount()).toBe(1);
    expect(useCartStore.getState().getSubtotalUSD()).toBe(68000);
  });

  it("should increment quantity when adding the same variant", () => {
    const store = useCartStore.getState();
    const item = {
      productId: "PKLM-W-001",
      productSlug: "silk-trench",
      productTitle: "Sculptural Silk Trench Coat",
      productImage: "https://example.com/img.jpg",
      variantId: "var-001",
      size: "S",
      colorName: "Signature Pink",
      colorHex: "#F43F91",
      unitPriceUSD: 68000,
      quantity: 1,
    };

    store.addItem(item);
    store.addItem(item);

    expect(useCartStore.getState().items.length).toBe(1);
    expect(useCartStore.getState().items[0].quantity).toBe(2);
    expect(useCartStore.getState().getSubtotalUSD()).toBe(136000);
  });

  it("should support reversible removal via Undo Toast (Pattern 05)", () => {
    const store = useCartStore.getState();
    store.addItem({
      productId: "PKLM-W-001",
      productSlug: "silk-trench",
      productTitle: "Sculptural Silk Trench Coat",
      productImage: "https://example.com/img.jpg",
      variantId: "var-001",
      size: "S",
      colorName: "Signature Pink",
      colorHex: "#F43F91",
      unitPriceUSD: 68000,
      quantity: 1,
    });

    const addedItem = useCartStore.getState().items[0];
    store.removeItem(addedItem.id);

    expect(useCartStore.getState().items.length).toBe(0);
    expect(useCartStore.getState().showUndoToast).toBe(true);
    expect(useCartStore.getState().lastRemovedItem).toBeDefined();

    // Trigger Undo Action
    useCartStore.getState().undoRemove();

    expect(useCartStore.getState().items.length).toBe(1);
    expect(useCartStore.getState().showUndoToast).toBe(false);
  });

  it("should apply 10% discount correctly with code PINKLEMON10", () => {
    const store = useCartStore.getState();
    store.addItem({
      productId: "PKLM-W-001",
      productSlug: "silk-trench",
      productTitle: "Sculptural Silk Trench Coat",
      productImage: "https://example.com/img.jpg",
      variantId: "var-001",
      size: "S",
      colorName: "Signature Pink",
      colorHex: "#F43F91",
      unitPriceUSD: 10000, // $100.00
      quantity: 1,
    });

    expect(store.getSubtotalUSD()).toBe(10000);

    const res = store.applyDiscount("PINKLEMON10");
    expect(res.success).toBe(true);
    expect(useCartStore.getState().getSubtotalUSD()).toBe(9000); // 10% off -> $90.00
  });
});
