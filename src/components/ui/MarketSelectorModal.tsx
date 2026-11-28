"use client";

import React from "react";
import { X, Check } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { REGIONS } from "@/lib/commerce/regions-data";

export function MarketSelectorModal() {
  const { isModalOpen, closeModal, currentRegion, setRegion } = useMarketStore();

  if (!isModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-lg shadow-elevated border border-neutral-300 p-6 sm:p-8 rounded-none">
        <div className="flex items-center justify-between pb-4 border-b border-brand-border mb-6">
          <div>
            <h3 className="font-serif text-lg font-bold text-brand-black">International Market &amp; Currency</h3>
            <p className="text-xs text-brand-muted">Select your delivery country for localized prices, taxes, and shipping.</p>
          </div>
          <button onClick={closeModal} className="text-neutral-400 hover:text-black hit-slop p-1" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Region Grid */}
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1" data-lenis-prevent>
          {REGIONS.map((region) => {
            const isSelected = region.code === currentRegion.code;
            return (
              <button
                key={region.code}
                onClick={() => setRegion(region.code)}
                className={`w-full flex items-center justify-between p-3.5 border transition-all text-left ${
                  isSelected
                    ? "border-brand-pink bg-brand-softPink/30"
                    : "border-brand-border hover:border-neutral-400 bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-brand-black">{region.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 font-semibold text-neutral-600 rounded">
                      {region.currency} ({region.symbol})
                    </span>
                  </div>
                  <p className="text-[11px] text-brand-muted mt-0.5">{region.taxLabel}</p>
                </div>

                {isSelected && <Check size={16} className="text-brand-pink flex-shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-4 border-t border-brand-border flex items-center justify-between text-xs text-brand-muted">
          <span>* Exchange rates deterministic for demonstration</span>
          <button
            onClick={closeModal}
            className="px-4 py-2 bg-brand-black text-white text-[11px] font-bold uppercase tracking-wider hover:bg-brand-pink transition-colors"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
