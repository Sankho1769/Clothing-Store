"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowDown, Sparkles } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

interface CampaignSlide {
  id: string;
  tabLabel: string;
  badge: string;
  badgeBg: string;
  badgeText: string;
  title: string;
  titleAccent: string;
  description: string;
  image: string;
  garmentName: string;
  garmentFabric: string;
  garmentPriceCents: number;
  garmentSlug: string;
  ctaText: string;
  ctaHref: string;
  secondaryCtaText: string;
  secondaryCtaHref: string;
  accentColor: string;
}

const CAMPAIGNS: CampaignSlide[] = [
  {
    id: "women",
    tabLabel: "01 WOMEN",
    badge: "WOMEN'S HAUTE COUTURE",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
    title: "Architectural Drapery & ",
    titleAccent: "Pure Form.",
    description:
      "Sculptural tailoring cut with structured raglan sleeves, fluid pleating, and signature lemon interior seam accents. Designed for modern international versatility.",
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Belted Trench Coat",
    garmentFabric: "Sample Woven Twill • Cupro Blend",
    garmentPriceCents: 68000,
    garmentSlug: "sculptural-silk-trench-coat",
    ctaText: "SHOP WOMEN (36)",
    ctaHref: "/women",
    secondaryCtaText: "EXPLORE THE STORE",
    secondaryCtaHref: "/shop",
    accentColor: "#F43F91",
  },
  {
    id: "men",
    tabLabel: "02 MEN",
    badge: "MEN'S SARTORIAL ATELIER",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
    title: "Sartorial Precision & ",
    titleAccent: "Relaxed Architecture.",
    description:
      "An unlined relaxed silhouette tailored from sample suiting twill with spacious patch pockets, soft natural shoulders, and contrasting interior seam bindings.",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Relaxed Wool-Style Blazer",
    garmentFabric: "Sample Suiting Wool-Style Blend",
    garmentPriceCents: 52000,
    garmentSlug: "architectural-wool-blazer",
    ctaText: "SHOP MEN (36)",
    ctaHref: "/men",
    secondaryCtaText: "EXPLORE THE STORE",
    secondaryCtaHref: "/shop",
    accentColor: "#FFE51A",
  },
  {
    id: "kids",
    tabLabel: "03 KIDS",
    badge: "KIDS' ATELIER",
    badgeBg: "bg-brand-softPink border border-brand-pink",
    badgeText: "text-brand-black",
    title: "Junior Tailoring & ",
    titleAccent: "Playful Freedom.",
    description:
      "A scaled-down expression of our signature outerwear. Crafted from lightweight sample cotton gabardine with detachable storm hood and pink button accents.",
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Kids' Lightweight Jacket",
    garmentFabric: "Sample Cotton-Blend Gabardine",
    garmentPriceCents: 21000,
    garmentSlug: "junior-organic-trench-mini",
    ctaText: "SHOP KIDS (24)",
    ctaHref: "/kids",
    secondaryCtaText: "EXPLORE THE STORE",
    secondaryCtaHref: "/shop",
    accentColor: "#FDD9E9",
  },
  {
    id: "new",
    tabLabel: "04 NEW IN",
    badge: "SPRING / SUMMER 2026 ARCHIVE",
    badgeBg: "bg-brand-black",
    badgeText: "text-white",
    title: "WEAR IT YOUR WAY.",
    titleAccent: "",
    description:
      "Explore all 96 verified ready-to-wear pieces across Women, Men, and Kids. Real-time filtering, variant discovery, and direct bag additions.",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Full Ready-to-Wear Capsule",
    garmentFabric: "Woven Twill • Suiting Blend • Poplin",
    garmentPriceCents: 68000,
    garmentSlug: "sculptural-silk-trench-coat",
    ctaText: "VIEW ALL 96 PIECES",
    ctaHref: "/shop",
    secondaryCtaText: "NEW ARRIVALS",
    secondaryCtaHref: "/shop?sort=newest",
    accentColor: "#FFE51A",
  },
];

export function CommercialFashionHero() {
  const [activeIdx, setActiveIdx] = useState(0);
  const { currentRegion } = useMarketStore();
  const current = CAMPAIGNS[activeIdx];

  const scrollToShop = () => {
    const el = document.getElementById("new-season-arrivals") || document.getElementById("storefront-content");
    if (el) el.scrollIntoView({ behavior: "instant" });
  };

  React.useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY < 80) {
        setActiveIdx(0);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      aria-label="Spring / Summer 2026 Main Fashion Campaign"
      className="relative w-full bg-white border-b border-brand-border overflow-hidden"
    >
      {/* 1. Campaign Selector Tabs (Dual-Drive Navigation) */}
      <div className="w-full bg-[#FAFAFA] border-b border-brand-border py-2 px-4 sm:px-8 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {CAMPAIGNS.map((c, idx) => (
            <button
              key={c.id}
              onClick={() => setActiveIdx(idx)}
              className={`px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-widest uppercase transition-all border ${
                activeIdx === idx
                  ? "bg-brand-black text-white border-brand-black shadow-subtle"
                  : "bg-white text-brand-black border-brand-border hover:border-brand-pink hover:text-brand-pink"
              }`}
              aria-label={
                idx === 0
                  ? "Jump to ACT I: WOMEN'S HAUTE COUTURE"
                  : idx === 1
                  ? "Jump to ACT II: MEN'S SARTORIAL ATELIER"
                  : idx === 2
                  ? "Jump to ACT III: KIDS' ATELIER"
                  : idx === 3
                  ? "Jump to ACT IV: SPRING / SUMMER 2026 ARCHIVE"
                  : `Jump to ${c.tabLabel}: ${c.badge}`
              }
            >
              <span>{c.tabLabel}</span>
            </button>
          ))}
        </div>

        <button
          onClick={scrollToShop}
          className="shrink-0 flex items-center gap-1.5 px-3 py-1 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-lemon hover:border-brand-pink transition-all hit-slop shadow-subtle"
          aria-label="Skip cinematic hero directly to collection catalogue"
        >
          <span>SKIP TO STORE</span>
          <ArrowDown size={12} />
        </button>
      </div>

      {/* 2. Hero Visual Showcase Stage (Natural Browser Flow, No Scroll Locking) */}
      <div className="relative w-full min-h-[580px] sm:min-h-[640px] lg:min-h-[720px] flex items-stretch">
        
        {/* Background Image with Masking & Vignette */}
        <div className="absolute inset-0 z-0">
          <img
            key={current.image}
            src={current.image}
            alt={current.badge}
            className="w-full h-full object-cover object-center animate-in fade-in duration-700"
            loading="eager"
          />
          {/* Subtle luminous editorial gradient mask (Pure White to Transparent) */}
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/80 to-transparent lg:w-3/5 z-10" />
          <div className="absolute inset-0 bg-white/40 lg:hidden z-10" />
        </div>

        {/* Foreground Content Container */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 flex flex-col justify-between w-full">
          
          {/* Editorial Headline & Description */}
          <div className="max-w-xl space-y-4">
            <span
              className={`inline-block px-3 py-1 ${current.badgeBg} ${current.badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}
            >
              {current.badge}
            </span>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
              {current.title}
              <span className="text-brand-pink block italic font-normal">{current.titleAccent}</span>
            </h1>

            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-lg">
              {current.description}
            </p>

            {/* Direct Commercial CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Link
                href={current.ctaHref}
                className="px-6 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
              >
                <span>{current.ctaText}</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                href={current.secondaryCtaHref}
                className="px-6 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
              >
                <span>{current.secondaryCtaText}</span>
              </Link>
            </div>
          </div>

          {/* Bottom Floating Featured Garment Card */}
          <div className="mt-8 sm:mt-12 max-w-sm p-3.5 bg-white/95 backdrop-blur-md border border-brand-border shadow-elevated flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-brand-pink uppercase tracking-widest block">
                FEATURED PIECE
              </span>
              <h3 className="font-bold text-xs text-brand-black truncate">
                {current.garmentName}
              </h3>
              <span className="text-[11px] text-brand-muted block truncate">
                {current.garmentFabric}
              </span>
              <span className="text-xs font-extrabold text-brand-black tabular-nums mt-0.5 block">
                {CommerceService.formatPrice(current.garmentPriceCents, currentRegion)}
              </span>
            </div>

            <Link
              href={`/products/${current.garmentSlug}`}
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
