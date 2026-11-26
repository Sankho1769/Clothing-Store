import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Region } from "../commerce/types";
import { REGIONS, DEFAULT_REGION } from "../commerce/regions-data";

interface MarketState {
  currentRegion: Region;
  isModalOpen: boolean;
  setRegion: (regionCode: string) => void;
  openModal: () => void;
  closeModal: () => void;
}

export const useMarketStore = create<MarketState>()(
  persist(
    (set) => ({
      currentRegion: DEFAULT_REGION,
      isModalOpen: false,

      setRegion: (regionCode: string) => {
        const found = REGIONS.find((r) => r.code === regionCode) || DEFAULT_REGION;
        set({ currentRegion: found, isModalOpen: false });
      },

      openModal: () => set({ isModalOpen: true }),
      closeModal: () => set({ isModalOpen: false }),
    }),
    {
      name: "pklm-market-storage",
      partialize: (state) => ({
        currentRegion: state.currentRegion,
      }),
    }
  )
);
