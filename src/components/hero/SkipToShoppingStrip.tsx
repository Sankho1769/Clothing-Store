"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, Sparkles, ShoppingBag } from "lucide-react";

export function SkipToShoppingStrip() {
  const scrollToStore = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById("storefront-content");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <aside
      aria-label="Direct Storefront Navigation Shortcut"
      className="w-full h-14 sm:h-16 bg-white border-y border-brand-border z-20 relative select-none"
    >
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        
        {/* Left: Direct Bypass Anchor & Arrow */}
        <button
          onClick={scrollToStore}
          className="group flex items-center gap-2 sm:gap-3 text-brand-black hover:text-brand-pink transition-colors hit-slop"
          aria-label="Skip remaining 3D animation directly to shopping collection"
        >
          <span className="p-1.5 rounded-full bg-brand-lemon group-hover:bg-brand-pink group-hover:text-white transition-colors border border-brand-lemon">
            <ArrowDown size={14} className="group-hover:translate-y-0.5 transition-transform" />
          </span>
          <span className="text-[11px] sm:text-xs font-bold tracking-widest uppercase">
            EXPLORE THE STORE <span className="text-brand-muted font-normal hidden md:inline">— SKIP TO SHOPPING</span>
          </span>
        </button>

        {/* Center / Right: Direct Department Shortcuts */}
        <div className="flex items-center gap-2 sm:gap-4 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase">
          <Link
            href="/women"
            className="hidden sm:inline-block text-brand-muted hover:text-brand-black transition-colors"
          >
            WOMEN
          </Link>
          <span className="hidden sm:inline-block text-neutral-300">•</span>
          <Link
            href="/men"
            className="hidden sm:inline-block text-brand-muted hover:text-brand-black transition-colors"
          >
            MEN
          </Link>
          <span className="hidden sm:inline-block text-neutral-300">•</span>
          <Link
            href="/kids"
            className="hidden sm:inline-block text-brand-muted hover:text-brand-black transition-colors"
          >
            KIDS
          </Link>

          <Link
            href="/shop"
            className="px-3 sm:px-4 py-1.5 sm:py-2 bg-brand-black hover:bg-brand-pink text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase transition-colors shadow-subtle flex items-center gap-1.5"
          >
            <ShoppingBag size={12} className="text-brand-lemon" />
            <span>SHOP ALL (96)</span>
          </Link>
        </div>

      </div>
    </aside>
  );
}
