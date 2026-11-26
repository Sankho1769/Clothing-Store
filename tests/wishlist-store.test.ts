import { describe, it, expect, beforeEach } from "vitest";
import { useWishlistStore } from "../src/lib/store/useWishlistStore";

describe("Wishlist Store State & Optimistic Toggling (Pattern 02)", () => {
  beforeEach(() => {
    useWishlistStore.getState().clearWishlist();
  });

  it("should toggle wishlist state optimistically", () => {
    const store = useWishlistStore.getState();
    const productId = "PKLM-W-TR-001";

    expect(store.isInWishlist(productId)).toBe(false);

    // Toggle on
    const isAdded = store.toggleWishlist(productId);
    expect(isAdded).toBe(true);
    expect(useWishlistStore.getState().isInWishlist(productId)).toBe(true);
    expect(useWishlistStore.getState().getCount()).toBe(1);

    // Toggle off
    const isRemoved = store.toggleWishlist(productId);
    expect(isRemoved).toBe(false);
    expect(useWishlistStore.getState().isInWishlist(productId)).toBe(false);
    expect(useWishlistStore.getState().getCount()).toBe(0);
  });
});
