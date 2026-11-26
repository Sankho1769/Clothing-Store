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

        if (exists) {
          set({ itemIds: current.filter((id) => id !== productId) });
          return false;
        } else {
          set({ itemIds: [...current, productId] });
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
