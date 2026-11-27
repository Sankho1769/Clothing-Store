"use client";

import { useMarketStore } from "@/lib/store/useMarketStore";

export function AnnouncementBar() {
  const { currentRegion, openModal } = useMarketStore();

  return (
    <aside aria-label="Announcement" className="bg-brand-black text-white text-[10px] sm:text-[11px] font-medium py-2 px-3 sm:px-4 transition-colors overflow-hidden">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 overflow-hidden">
        <p className="text-center flex-1 min-w-0 tracking-wider text-brand-softLemon truncate text-[10px] sm:text-[11px]">
          COMPLIMENTARY EXPRESS GLOBAL SHIPPING OVER $250 • {currentRegion.taxLabel.toUpperCase()}
        </p>

        <button
          onClick={openModal}
          className="text-[10px] sm:text-[11px] font-semibold text-brand-lemon hover:underline flex items-center gap-1 hit-slop whitespace-nowrap transition-transform active:scale-95 flex-shrink-0"
          aria-label={`Change market from ${currentRegion.name}`}
        >
          <span>{currentRegion.code} / {currentRegion.currency}</span>
          <span className="text-[9px]">▾</span>
        </button>
      </div>
    </aside>
  );
}
