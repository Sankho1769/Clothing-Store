"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export function CollectionCampaignOne() {
  return (
    <section
      aria-label="Collection Campaign One: The Monochrome Atelier"
      className="w-full bg-[#FAFAFA] border-b border-brand-border py-12 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left: High-Fashion Campaign Image */}
          <div className="lg:col-span-7 relative group overflow-hidden bg-neutral-200 border border-brand-border aspect-[4/3] sm:aspect-[16/10] shadow-subtle">
            <img
              src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=85"
              alt="The Monochrome Atelier Campaign"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              loading="lazy"
            />
            <div className="absolute top-4 left-4 bg-brand-pink text-white text-[10px] font-bold px-3 py-1 uppercase tracking-widest shadow-subtle">
              ATELIER CAPSULE
            </div>
          </div>

          {/* Right: Curated Campaign Editorial Information */}
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-widest text-brand-pink uppercase">
                EDITION 01 • SPRING / SUMMER 2026
              </span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold text-brand-black tracking-tight leading-[1.1]">
              Architectural Drapery &amp; Pure Form.
            </h2>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal">
              Structured silhouettes crafted for effortless contemporary dressing. Highlighting sharp raglan cuts, fluid pleating, and contrasting interior seam finishes designed for day-to-evening versatility.
            </p>

            <div className="pt-2">
              <Link
                href="/shop?department=women"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-brand-black hover:bg-brand-pink text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle group"
              >
                <span>EXPLORE CAPSULE</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
