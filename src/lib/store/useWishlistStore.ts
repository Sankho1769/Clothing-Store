import { create } from "zustand";
import { persist } from "zustand/middleware";

interface WishlistState {
  itemIds: string[];
  toggleWishlist: (productId: string) => boolean;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
  getCount: () => number;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      itemIds: [],

      toggleWishlist: (productId: string) => {
        const current = get().itemIds;
        const exists = current.includes(productId);
        const shouldSync =
          typeof window !== "undefined" &&
          window.location?.protocol?.startsWith("http") &&
          !(typeof process !== "undefined" && process.env.VITEST);

        if (exists) {
          set({ itemIds: current.filter((id) => id !== productId) });
          if (shouldSync) {
            fetch(`/api/wishlist?productId=${encodeURIComponent(productId)}`, {
              method: "DELETE",
              credentials: "include",
            }).catch(() => {});
          }
          return false;
        } else {
          set({ itemIds: [...current, productId] });
          if (shouldSync) {
            fetch("/api/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ productId }),
            }).catch(() => {});
          }
          return true;
        }
      },

      isInWishlist: (productId: string) => {
        return get().itemIds.includes(productId);
      },

      clearWishlist: () => set({ itemIds: [] }),

      getCount: () => get().itemIds.length,
    }),
    {
      name: "pklm-wishlist-storage",
    }
  )
);
