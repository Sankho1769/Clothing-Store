import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CartItem } from "../commerce/types";

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  discountCode: string | null;
  discountMultiplier: number; // 0.9 = 10% off
  lastRemovedItem: CartItem | null;
  showUndoToast: boolean;
  
  // Actions
  addItem: (item: Omit<CartItem, "id">) => void;
  removeItem: (itemId: string) => void;
  undoRemove: () => void;
  dismissUndo: () => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  openBag: () => void;
  closeBag: () => void;
  toggleBag: () => void;
  applyDiscount: (code: string) => { success: boolean; message: string };
  removeDiscount: () => void;
  getTotalItemsCount: () => number;
  getSubtotalUSD: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      discountCode: null,
      discountMultiplier: 1.0,
      lastRemovedItem: null,
      showUndoToast: false,

      addItem: (newItem) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (item) => item.variantId === newItem.variantId
          );

          if (existingIndex > -1) {
            const updated = [...state.items];
            updated[existingIndex].quantity += newItem.quantity;
            return { items: updated, isOpen: true };
          }

          const uniqueId = `cart-line-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
          return {
            items: [...state.items, { ...newItem, id: uniqueId }],
            isOpen: true,
          };
        });
      },

      removeItem: (itemId) => {
        const itemToRemove = get().items.find((i) => i.id === itemId);
        if (!itemToRemove) return;

        set((state) => ({
          items: state.items.filter((i) => i.id !== itemId),
          lastRemovedItem: itemToRemove,
          showUndoToast: true,
        }));
      },

      undoRemove: () => {
        const { lastRemovedItem } = get();
        if (!lastRemovedItem) return;

        set((state) => ({
          items: [...state.items, lastRemovedItem],
          lastRemovedItem: null,
          showUndoToast: false,
        }));
      },

      dismissUndo: () => {
        set({ showUndoToast: false, lastRemovedItem: null });
      },

      updateQuantity: (itemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(itemId);
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.id === itemId ? { ...item, quantity } : item
          ),
        }));
      },

      clearCart: () => set({ items: [], lastRemovedItem: null, showUndoToast: false }),

      openBag: () => set({ isOpen: true }),
      closeBag: () => set({ isOpen: false }),
      toggleBag: () => set((state) => ({ isOpen: !state.isOpen })),

      applyDiscount: (code: string) => {
        const clean = code.trim().toUpperCase();
        if (clean === "ZEQUEE10" || clean === "PINKLEMON10" || clean === "LUXURY10") {
          set({ discountCode: clean, discountMultiplier: 0.9 });
          return { success: true, message: "10% VIP Private client discount applied." };
        } else if (clean === "FREESHIP") {
          set({ discountCode: clean, discountMultiplier: 1.0 });
          return { success: true, message: "Complimentary global express shipping unlocked." };
        }
        return { success: false, message: "Invalid promotional code. Please try ZEQUEE10." };
      },

      removeDiscount: () => set({ discountCode: null, discountMultiplier: 1.0 }),

      getTotalItemsCount: () => {
        return get().items.reduce((acc, item) => acc + item.quantity, 0);
      },

      getSubtotalUSD: () => {
        const base = get().items.reduce(
          (acc, item) => acc + item.unitPriceUSD * item.quantity,
          0
        );
        return Math.round(base * get().discountMultiplier);
      },
    }),
    {
      name: "pklm-cart-storage",
      partialize: (state) => ({
        items: state.items,
        discountCode: state.discountCode,
        discountMultiplier: state.discountMultiplier,
      }),
    }
  )
);
