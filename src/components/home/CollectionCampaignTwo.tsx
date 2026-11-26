"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CollectionCampaignTwo() {
  return (
    <section
      aria-label="Collection Campaign Two: Modern Sartorial Discipline"
      className="w-full bg-white border-b border-brand-border py-12 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left: Campaign Text Information with Lemon Accent */}
          <div className="lg:col-span-5 space-y-5 order-2 lg:order-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-widest text-brand-black bg-brand-lemon px-2.5 py-0.5 uppercase">
                EDITION 02 • MENSWEAR SARTORIAL
              </span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold text-brand-black tracking-tight leading-[1.1]">
              Relaxed Structure &amp; Clean Proportion.
            </h2>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal">
              An unlined, comfortable take on classical menswear tailoring. Lightweight blends cut with soft shoulders, spacious chest construction, and patch pockets engineered for uninhibited movement.
            </p>

            <div className="pt-2">
              <Link
                href="/shop?department=men"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-brand-lemon hover:bg-brand-black text-brand-black hover:text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle group border border-brand-lemon hover:border-brand-black"
              >
                <span>SHOP MENSWEAR</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Right: High-Fashion Campaign Image */}
          <div className="lg:col-span-7 relative group overflow-hidden bg-neutral-200 border border-brand-border aspect-[4/3] sm:aspect-[16/10] shadow-subtle order-1 lg:order-2">
            <img
              src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1400&q=85"
              alt="Modern Sartorial Discipline Campaign"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              loading="lazy"
            />
            <div className="absolute top-4 right-4 bg-brand-black text-white text-[10px] font-bold px-3 py-1 uppercase tracking-widest shadow-subtle">
              MENSWEAR TAILORING
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
