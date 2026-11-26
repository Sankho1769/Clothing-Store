"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, X, ArrowRight, Eye } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface Hotspot {
  id: string;
  xPercent: number; // percentage from left
  yPercent: number; // percentage from top
  title: string;
  category: string;
  priceUSD: number;
  slug: string;
  image: string;
}

interface LookbookOutfit {
  id: string;
  title: string;
  season: string;
  department: string;
  mainImage: string;
  hotspots: Hotspot[];
}

const LOOKBOOK_OUTFITS: LookbookOutfit[] = [
  {
    id: "look-01",
    title: "Look 01: The Monolith Silhouette",
    season: "PARIS SPRING / SUMMER 2026",
    department: "WOMEN",
    mainImage: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85",
    hotspots: [
      {
        id: "hs-1",
        xPercent: 48,
        yPercent: 32,
        title: "Sculptural Silk Trench Coat",
        category: "Outerwear",
        priceUSD: 680,
        slug: "sculptural-silk-trench-coat",
        image: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80",
      },
      {
        id: "hs-2",
        xPercent: 52,
        yPercent: 68,
        title: "Column Crepe Maxi Dress",
        category: "Dresses",
        priceUSD: 520,
        slug: "column-crepe-maxi-dress",
        image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=600&q=80",
      },
    ],
  },
  {
    id: "look-02",
    title: "Look 02: Architectural Sartorial",
    season: "MILAN SPRING / SUMMER 2026",
    department: "MEN",
    mainImage: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    hotspots: [
      {
        id: "hs-3",
        xPercent: 50,
        yPercent: 35,
        title: "Architectural Wool Blazer",
        category: "Tailoring",
        priceUSD: 540,
        slug: "architectural-wool-blazer",
        image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80",
      },
      {
        id: "hs-4",
        xPercent: 46,
        yPercent: 72,
        title: "Pleated Wide-Leg Wool Trousers",
        category: "Trousers",
        priceUSD: 360,
        slug: "men-tailoring-40",
        image: "https://images.unsplash.com/photo-1517445312882-bc9910d016b7?auto=format&fit=crop&w=600&q=80",
      },
    ],
  },
];

export function ShoppableLookbook() {
  const [activeLookIndex, setActiveLookIndex] = useState(0);
  const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);
  const { currentRegion } = useMarketStore();

  const currentLook = LOOKBOOK_OUTFITS[activeLookIndex];

  return (
    <section className="w-full py-16 sm:py-24 bg-white border-b border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header with Look Switcher */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase block mb-1">
              DIGITAL RUNWAY &amp; LOOKBOOK
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-bold text-brand-black">
              Shoppable Runway Ensembles
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {LOOKBOOK_OUTFITS.map((look, idx) => (
              <button
                key={look.id}
                onClick={() => {
                  setActiveLookIndex(idx);
                  setActiveHotspot(null);
                }}
                className={`px-4 py-2 text-xs font-bold tracking-wider uppercase transition-all border ${
                  activeLookIndex === idx
                    ? "bg-brand-black text-white border-brand-black"
                    : "bg-white text-neutral-600 border-neutral-300 hover:border-black"
                }`}
              >
                {look.department} EDIT
              </button>
            ))}
          </div>
        </div>

        {/* Main Interactive Stage */}
        <div className="relative aspect-[4/5] sm:aspect-[16/9] w-full bg-neutral-900 overflow-hidden shadow-elevated border border-brand-border">
          <img
            src={currentLook.mainImage}
            alt={currentLook.title}
            className="w-full h-full object-cover object-center filter brightness-95"
          />

          {/* Top Left Look Metadata */}
          <div className="absolute top-4 left-4 sm:top-6 sm:left-6 z-10 bg-black/70 backdrop-blur-md p-3 sm:p-4 text-white border border-white/20 max-w-xs">
            <span className="text-[9px] font-mono tracking-widest text-brand-lemon uppercase block">
              {currentLook.season}
            </span>
            <h3 className="font-serif text-sm sm:text-lg font-bold text-white mt-0.5">
              {currentLook.title}
            </h3>
            <span className="text-[10px] text-neutral-300 block mt-1">
              Tap the pulsing pins to explore and shop each garment.
            </span>
          </div>

          {/* Interactive Pulsing Hotspot Pins */}
          {currentLook.hotspots.map((hs) => {
            const isSelected = activeHotspot?.id === hs.id;

            return (
              <div
                key={hs.id}
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${hs.xPercent}%`, top: `${hs.yPercent}%` }}
              >
                <button
                  onClick={() => setActiveHotspot(isSelected ? null : hs)}
                  className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all shadow-elevated hit-slop ${
                    isSelected
                      ? "bg-brand-pink text-white scale-125 ring-4 ring-white"
                      : "bg-black/80 text-white hover:bg-brand-pink hover:scale-110 ring-2 ring-white/80"
                  }`}
                  aria-label={`Explore ${hs.title}`}
                >
                  {isSelected ? <X size={16} /> : <Plus size={16} className="animate-spin-slow" />}
                </button>
              </div>
            );
          })}

          {/* Active Hotspot Preview Popover */}
          {activeHotspot && (
            <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 bg-white text-brand-black p-4 shadow-elevated border border-brand-border max-w-xs animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="flex gap-3 items-center">
                <img
                  src={activeHotspot.image}
                  alt={activeHotspot.title}
                  className="w-16 h-20 object-cover bg-neutral-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <span className="text-[9px] font-bold text-brand-pink tracking-widest uppercase block">
                    {activeHotspot.category}
                  </span>
                  <h4 className="font-serif text-xs font-bold text-brand-black truncate">
                    {activeHotspot.title}
                  </h4>
                  <div className="text-xs font-bold tabular-nums text-neutral-800 mt-1">
                    {CommerceService.formatPrice(activeHotspot.priceUSD * 100, currentRegion)}
                  </div>
                  <Link
                    href={`/products/${activeHotspot.slug}`}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-brand-black hover:text-brand-pink mt-2 group"
                  >
                    <span>View Piece</span>
                    <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </section>
  );
}
