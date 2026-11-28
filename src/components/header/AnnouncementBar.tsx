"use client";

import { useMarketStore } from "@/lib/store/useMarketStore";

export function AnnouncementBar() {
  const { currentRegion, openModal } = useMarketStore();

  return (
    <aside aria-label="Announcement" className="bg-brand-black text-white text-xs py-2.5 px-3 sm:px-4 transition-colors overflow-hidden border-b border-neutral-800">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 overflow-hidden">
        <p className="text-center flex-1 min-w-0 tracking-wider text-brand-softLemon truncate text-xs font-semibold">
          COMPLIMENTARY EXPRESS GLOBAL SHIPPING OVER $250 • {currentRegion.taxLabel.toUpperCase()}
        </p>

        <button
          onClick={openModal}
          className="text-xs font-bold text-brand-lemon hover:underline flex items-center gap-1 hit-slop whitespace-nowrap transition-transform active:scale-95 flex-shrink-0 min-h-[32px] px-2"
          aria-label={`Change market from ${currentRegion.name}`}
        >
          <span>{currentRegion.code} / {currentRegion.currency}</span>
          <span className="text-[9px]">▾</span>
        </button>
      </div>
    </aside>
  );
}
