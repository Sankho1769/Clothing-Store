"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowDown, Sparkles } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

export function CommercialFashionHero() {
  const { currentRegion } = useMarketStore();

  const scrollToStore = () => {
    const el = document.getElementById("new-season-arrivals") || document.getElementById("storefront-content");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section
      aria-label="Spring / Summer 2026 Main Fashion Campaign"
      className="relative w-full bg-white border-b border-brand-border overflow-hidden"
    >
      {/* Visual Showcase Stage (Natural Browser Flow, Zero Pinned Sequences) */}
      <div className="relative w-full min-h-[560px] sm:min-h-[640px] lg:min-h-[720px] flex items-stretch">
        
        {/* Full-width High-Fashion Photography */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=2000&q=85"
            alt="Pink & Lemon Spring / Summer 2026 Campaign"
            className="w-full h-full object-cover object-center"
            loading="eager"
          />
          {/* Subtle luminous editorial gradient mask (Pure White to Transparent) */}
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent lg:w-3/5 z-10" />
          <div className="absolute inset-0 bg-white/45 lg:hidden z-10" />
        </div>

        {/* Foreground Editorial & Commercial Content */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 flex flex-col justify-between w-full">
          
          {/* Editorial Headline & Value Proposition */}
          <div className="max-w-xl space-y-4 pt-4 sm:pt-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
              <Sparkles size={12} />
              <span>SPRING / SUMMER 2026 ATELIER</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
              Architectural Drapery &amp;{" "}
              <span className="text-brand-pink block italic font-normal">Pure Form.</span>
            </h1>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-lg">
              Sculptural silhouettes cut with structured raglan sleeves, fluid pleating, and signature lemon interior seam accents. Designed for modern international versatility.
            </p>

            {/* Direct Shopping CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Link
                href="/shop"
                className="px-6 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
              >
                <span>SHOP THE COLLECTION</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                href="/women"
                className="px-5 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
              >
                <span>WOMEN</span>
              </Link>

              <Link
                href="/men"
                className="px-5 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
              >
                <span>MEN</span>
              </Link>

              <button
                onClick={scrollToStore}
                className="p-3.5 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white transition-colors border border-brand-lemon hover:border-brand-pink shadow-subtle"
                aria-label="Scroll directly down to new arrivals"
                title="Scroll down to new arrivals"
              >
                <ArrowDown size={14} />
              </button>
            </div>
          </div>

          {/* Bottom Floating Featured Garment Card */}
          <div className="mt-8 sm:mt-12 max-w-sm p-3.5 bg-white/95 backdrop-blur-md border border-brand-border shadow-elevated flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-brand-pink uppercase tracking-widest block">
                FEATURED PIECE
              </span>
              <h3 className="font-bold text-xs text-brand-black truncate">
                Belted Trench Coat
              </h3>
              <span className="text-[11px] text-brand-muted block truncate">
                Sample Woven Twill • Cupro Blend
              </span>
              <span className="text-xs font-extrabold text-brand-black tabular-nums mt-0.5 block">
                {CommerceService.formatPrice(68000, currentRegion)}
              </span>
            </div>

            <Link
              href="/products/sculptural-silk-trench-coat"
              className="px-3.5 py-2 bg-brand-black hover:bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest transition-colors shrink-0 shadow-subtle"
            >
              View Piece →
            </Link>
          </div>

        </div>

      </div>
    </section>
  );
}
