"use client";

import React from "react";
import Link from "next/link";
import { Globe, ArrowUpRight, ShieldCheck, Heart } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";

export function Footer() {
  const { currentRegion, openModal } = useMarketStore();

  return (
    <footer className="bg-[#111111] text-white pt-16 sm:pt-20 pb-8 border-t border-neutral-800 overflow-hidden relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Footer Links Columns */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-12 pb-14 border-b border-neutral-800 text-xs">
          
          {/* Col 1 & 2: Brand Story & Market */}
          <div className="col-span-2 space-y-4">
            <span className="font-serif text-2xl font-bold tracking-tight text-white block">
              PINK &amp; LEMON
            </span>
            <p className="text-neutral-400 leading-relaxed max-w-sm font-light">
              An international fashion atelier rooted in contemporary proportion, architectural tailoring, and uncompromised fabric selection across Women, Men, and Kids.
            </p>

            {/* Currency & Region Selector Trigger */}
            <div className="pt-2">
              <button
                onClick={openModal}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-white font-bold uppercase tracking-wider text-[11px] transition-colors hit-slop"
                aria-label="Change shipping country and currency"
              >
                <Globe size={14} className="text-brand-lemon" />
                <span>Shipping to: {currentRegion.name} ({currentRegion.code} • {currentRegion.symbol})</span>
                <span className="text-brand-pink text-[9px]">CHANGE</span>
              </button>
            </div>
          </div>

          {/* Col 3: Shopping Portals */}
          <div>
            <h4 className="text-[11px] font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Shopping
            </h4>
            <ul className="space-y-2.5 text-neutral-400">
              <li><Link href="/shop" className="hover:text-white transition-colors">Shop All (96 Pieces)</Link></li>
              <li><Link href="/women" className="hover:text-white transition-colors">Women's Collection</Link></li>
              <li><Link href="/men" className="hover:text-white transition-colors">Men's Sartorial</Link></li>
              <li><Link href="/kids" className="hover:text-white transition-colors">Kids' Atelier</Link></li>
              <li><Link href="/shop?sort=newest" className="hover:text-white transition-colors">New Season Arrivals</Link></li>
              <li><Link href="/collections" className="hover:text-white transition-colors">Capsule Editions</Link></li>
              <li><Link href="/lookbook" className="hover:text-white transition-colors">Shoppable Lookbook</Link></li>
              <li><Link href="/#watch-and-shop" className="hover:text-white transition-colors">Watch &amp; Shop</Link></li>
            </ul>
          </div>

          {/* Col 4: Client Services */}
          <div>
            <h4 className="text-[11px] font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Client Service
            </h4>
            <ul className="space-y-2.5 text-neutral-400">
              <li><Link href="/support" className="hover:text-white transition-colors">Customer Care</Link></li>
              <li><Link href="/account" className="hover:text-white transition-colors">Order Tracking</Link></li>
              <li><Link href="/support#shipping" className="hover:text-white transition-colors">Shipping &amp; Delivery</Link></li>
              <li><Link href="/support#returns" className="hover:text-white transition-colors">Returns &amp; Exchanges</Link></li>
              <li><Link href="/support#sizing" className="hover:text-white transition-colors">Global Sizing Guide</Link></li>
              <li><Link href="/support#care" className="hover:text-white transition-colors">Garment Care Advice</Link></li>
            </ul>
          </div>

          {/* Col 5: Legal & Privacy */}
          <div>
            <h4 className="text-[11px] font-bold tracking-widest uppercase text-brand-lemon mb-4">
              Legal &amp; Privacy
            </h4>
            <ul className="space-y-2.5 text-neutral-400">
              <li><Link href="/support" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/support" className="hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link href="/support" className="hover:text-white transition-colors">Cookie Preferences</Link></li>
              <li><Link href="/support" className="hover:text-white transition-colors">Accessibility Statement</Link></li>
              <li><Link href="/support" className="hover:text-white transition-colors">Security Disclosure</Link></li>
            </ul>
          </div>

        </div>

        {/* Popular Category Searches (Reference-inspired) */}
        <div className="py-6 border-b border-neutral-800 text-[11px] text-neutral-400 flex flex-wrap items-center gap-2">
          <span className="font-bold text-white uppercase tracking-wider mr-1">Popular Searches:</span>
          {[
            "Belted Trench Coat",
            "Wool Blazers",
            "Column Maxi Dress",
            "Men's Tailoring",
            "Kids' Jackets",
            "Poplin Shirts",
            "Capsule 01",
            "Evening Ready-to-Wear",
            "New In This Week",
          ].map((tag) => (
            <Link
              key={tag}
              href={`/shop?q=${encodeURIComponent(tag)}`}
              className="px-2 py-0.5 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white transition-colors border border-neutral-800"
            >
              {tag}
            </Link>
          ))}
        </div>

        {/* Development Disclosure & Copyright */}
        <div className="pt-6 pb-6 flex flex-col md:flex-row items-center justify-between text-[11px] text-neutral-500 gap-4">
          <div>
            <p>© {new Date().getFullYear()} PINK &amp; LEMON FLAGSHIP ATELIER. ALL RIGHTS RESERVED.</p>
            <p className="text-neutral-400 mt-1">
              Development Preview. Products, pricing, and checkout are currently for demonstration purposes.
            </p>
          </div>

          <div className="flex items-center space-x-6 text-neutral-400">
            <span className="flex items-center gap-1">
              <ShieldCheck size={13} className="text-brand-lemon" />
              <span>Commercial Prototype</span>
            </span>
            <Link href="/support" className="hover:text-white">Security</Link>
            <Link href="/support" className="hover:text-white">Privacy</Link>
          </div>
        </div>

        {/* Oversized Signature Brand Wordmark Finishing Element on High-Contrast Brand Surface */}
        <div className="mt-10 pt-8 pb-6 select-none pointer-events-none text-center overflow-hidden w-full border-t border-neutral-800">
          <div className="py-6 px-4 bg-gradient-to-r from-neutral-900 via-neutral-950 to-neutral-900 border border-neutral-800/80 shadow-2xl relative">
            <span className="font-serif text-[clamp(2.2rem,9.8vw,8rem)] font-black tracking-widest leading-none uppercase block whitespace-nowrap text-transparent bg-clip-text bg-gradient-to-r from-brand-pink via-white to-brand-lemon drop-shadow-md">
              PINK &amp; LEMON
            </span>
            <div className="mt-3 flex items-center justify-center gap-3 text-[10px] sm:text-xs font-bold tracking-[0.25em] text-neutral-400 uppercase">
              <span className="w-8 h-[1px] bg-brand-pink/60" />
              <span>International Luxury Fashion Flagship</span>
              <span className="w-8 h-[1px] bg-brand-lemon/60" />
            </div>
          </div>
        </div>

      </div>
    </footer>
  );
}
