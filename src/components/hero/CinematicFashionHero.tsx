"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles, Layers, ShieldCheck } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";

interface CampaignStage {
  act: string;
  department: string;
  watermark: string;
  title: string;
  titleAccent: string;
  subtitle: string;
  description: string;
  tagline: string;
  image: string;
  garmentName: string;
  garmentFabric: string;
  garmentPriceCents: number;
  slug: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    act: "ACT I",
    department: "WOMEN'S HAUTE COUTURE",
    watermark: "ATELIER",
    title: "Architectural Drapery & ",
    titleAccent: "Pure Silk.",
    subtitle: "PARIS RUNWAY ATELIER",
    description:
      "Crafted from 100% heavyweight Mulberry silk with hand-piped Lemon Yellow interior seam bindings. Structured lapels meet kinetic, fluid drape.",
    tagline: "SCULPTURAL TAILORING",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Sculptural Silk Trench Coat",
    garmentFabric: "100% Mulberry Silk • 22 Momme",
    garmentPriceCents: 68000,
    slug: "sculptural-silk-trench-coat",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    act: "ACT II",
    department: "MEN'S SARTORIAL ATELIER",
    watermark: "SARTORIAL",
    title: "Sartorial Discipline & ",
    titleAccent: "Tasmanian Wool.",
    subtitle: "THE UNSTRUCTURED BLAZER",
    description:
      "Tailored from 280g double-faced virgin wool. Natural horn buttons, unlined interior architecture, and contrasting lemon seam piping.",
    tagline: "MODERN SARTORIAL DISCIPLINE",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Architectural Wool Blazer",
    garmentFabric: "100% Tasmanian Virgin Wool • Super 150s",
    garmentPriceCents: 54000,
    slug: "architectural-wool-blazer",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
  },
  {
    act: "ACT III",
    department: "JUNIOR COUTURE & ATELIER",
    watermark: "JUNIOR",
    title: "Generational Luxury & ",
    titleAccent: "Organic Purity.",
    subtitle: "ORGANIC GENERATIONAL CLOTHING",
    description:
      "Weather-resistant organic cotton gabardine paired with breathable French linen essentials. Pure, uncompromised materials engineered for movement.",
    tagline: "JUNIOR ATELIER",
    image: "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Junior Weatherproof Trench",
    garmentFabric: "GOTS Certified Organic Cotton",
    garmentPriceCents: 24000,
    slug: "kids-outerwear-95",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    act: "ACT IV",
    department: "SPRING / SUMMER 2026 ARCHIVE",
    watermark: "RUNWAY",
    title: "WEAR IT YOUR WAY.",
    titleAccent: "",
    subtitle: "WOMEN • MEN • KIDS",
    description:
      "Explore the convergence of architectural draping, precision tailoring, and organic junior wear across 8 international currency markets.",
    tagline: "DISCOVER THE ATELIER",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Complete Capsule Collection",
    garmentFabric: "Mulberry Silk • Tasmanian Wool • Egyptian Poplin",
    garmentPriceCents: 68000,
    slug: "catalog",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
  },
];

export function CinematicFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const { currentRegion } = useMarketStore();

  // Preload all 4 high-res campaign images immediately
  useEffect(() => {
    CAMPAIGN_STAGES.forEach((stage) => {
      const img = new Image();
      img.src = stage.image;
    });
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (latest < 0.25) setActiveStage(0);
    else if (latest < 0.5) setActiveStage(1);
    else if (latest < 0.75) setActiveStage(2);
    else setActiveStage(3);
  });

  // Continuous seamless overlapping crossfades — zero black frames or gaps
  const stage1Opacity = useTransform(scrollYProgress, [0, 0.22, 0.28], [1, 1, 0]);
  const stage1Scale = useTransform(scrollYProgress, [0, 0.28], [1, 1.03]);

  const stage2Opacity = useTransform(scrollYProgress, [0.22, 0.28, 0.47, 0.53], [0, 1, 1, 0]);
  const stage2Scale = useTransform(scrollYProgress, [0.22, 0.53], [0.98, 1.03]);

  const stage3Opacity = useTransform(scrollYProgress, [0.47, 0.53, 0.72, 0.78], [0, 1, 1, 0]);
  const stage3Scale = useTransform(scrollYProgress, [0.47, 0.78], [0.98, 1.03]);

  const stage4Opacity = useTransform(scrollYProgress, [0.72, 0.78, 1], [0, 1, 1]);
  const stage4Scale = useTransform(scrollYProgress, [0.72, 1], [0.98, 1.02]);

  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  const scrollToStage = (stageIdx: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const containerTop = rect.top + scrollTop;
    const containerHeight = containerRef.current.offsetHeight;
    const viewportHeight = window.innerHeight;
    const scrollableDistance = Math.max(0, containerHeight - viewportHeight);
    
    // Stage offsets: 0%, 30%, 55%, 85%
    const progressTargets = [0, 0.32, 0.58, 0.88];
    const targetScroll = containerTop + (scrollableDistance * progressTargets[stageIdx]);
    window.scrollTo({ top: targetScroll, behavior: "smooth" });
  };

  const skipHero = () => {
    const content = document.getElementById("storefront-content");
    if (content) {
      content.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Accessible fallback for users with reduced motion preferences
  if (prefersReducedMotion) {
    const current = CAMPAIGN_STAGES[activeStage];
    return (
      <section className="relative w-full bg-black text-white min-h-[80vh] flex flex-col justify-between" id="cinematic-fashion-hero">
        <div className="w-full px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between border-b border-white/10 bg-black/80">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-lemon uppercase tracking-widest">
              ATELIER RUNWAY
            </span>
          </div>
          <div className="flex items-center gap-2">
            {CAMPAIGN_STAGES.map((s, idx) => (
              <button
                key={s.act}
                onClick={() => setActiveStage(idx)}
                className={`px-3 py-1 text-xs font-bold tracking-widest border ${
                  activeStage === idx ? "bg-white text-black border-white" : "bg-black text-white border-white/30"
                }`}
              >
                {s.act}
              </button>
            ))}
          </div>
          <button
            onClick={skipHero}
            className="px-3 py-1 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest"
          >
            SKIP TO STORE ↓
          </button>
        </div>

        <div className="relative flex-1 w-full min-h-[60vh] flex items-center">
          <img
            src={current.image}
            alt={current.department}
            className="absolute inset-0 w-full h-full object-cover filter brightness-75"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-12">
            <span className={`inline-block px-3 py-1 ${current.badgeBg} ${current.badgeText} text-xs font-bold tracking-widest uppercase mb-4`}>
              {current.department}
            </span>
            <h1 className="font-serif text-3xl sm:text-6xl font-extrabold max-w-2xl mb-4 leading-tight">
              {current.title} <span className="text-brand-lemon">{current.titleAccent}</span>
            </h1>
            <p className="text-sm text-neutral-200 max-w-lg mb-6 leading-relaxed">
              {current.description}
            </p>
            <Link
              href={current.slug === "catalog" ? "/catalog" : `/products/${current.slug}`}
              className="inline-block px-6 py-3 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-colors"
            >
              Explore Collection →
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[180vh] sm:h-[200vh] lg:h-[220vh] bg-black text-white"
      id="cinematic-fashion-hero"
    >
      {/* 
        Sticky Viewport Stage:
        Pins at `top-16 sm:top-20` (directly below the 64px/80px sticky header)
        Height is precisely `calc(100vh - 4rem)` on mobile, `calc(100vh - 5rem)` on desktop.
        Zero header overlap. Zero clipping. Zero black void.
      */}
      <div className="sticky top-16 sm:top-20 h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)] w-full overflow-hidden flex flex-col justify-between">
        
        {/* Top Floating Control Bar */}
        <div className="relative z-30 w-full px-4 sm:px-8 pt-3 pb-2.5 flex items-center justify-between border-b border-white/10 bg-black/60 backdrop-blur-md">
          {/* Active Campaign Act Indicator */}
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="text-[10px] sm:text-xs font-bold text-brand-lemon uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
              <span>ATELIER RUNWAY</span>
            </span>
            <span className="text-white/30 hidden sm:inline">•</span>
            <span className="text-[10px] sm:text-xs text-neutral-300 font-mono tracking-wider hidden sm:inline">
              SCROLL DRIVEN OUTFIT SEQUENCE
            </span>
          </div>

          {/* Interactive Act Navigator Pills */}
          <div className="flex items-center gap-1 sm:gap-2">
            {CAMPAIGN_STAGES.map((s, idx) => (
              <button
                key={s.act}
                onClick={() => scrollToStage(idx)}
                className={`px-2.5 py-1 text-[10px] sm:text-[11px] font-bold tracking-widest transition-all rounded-none border ${
                  activeStage === idx
                    ? "bg-white text-black border-white shadow-subtle scale-105"
                    : "bg-black/50 text-neutral-400 border-white/20 hover:border-white/60 hover:text-white"
                }`}
                aria-label={`Jump to ${s.act}: ${s.department}`}
              >
                <span>{s.act}</span>
              </button>
            ))}
          </div>

          {/* Skip Directly to Shopping Action */}
          <button
            onClick={skipHero}
            className="flex items-center gap-1.5 px-3 py-1 bg-brand-pink/20 hover:bg-brand-pink text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-pink/40 hover:border-brand-pink transition-all hit-slop"
            aria-label="Skip cinematic hero directly to collection catalogue"
          >
            <span>SKIP TO STORE</span>
            <ArrowDown size={12} />
          </button>
        </div>

        {/* 4 Layered Editorial Acts */}
        <div className="relative flex-1 w-full overflow-hidden">
          
          {/* ===================== ACT I: WOMEN'S HAUTE COUTURE ===================== */}
          <motion.div
            style={{ opacity: stage1Opacity, scale: stage1Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 0 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            {/* Giant Background Watermark Layered Behind Model */}
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-white/[0.04] leading-none uppercase">
                {CAMPAIGN_STAGES[0].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[0].image}
              alt="Women's Mulberry Silk Haute Couture Trench"
              className="w-full h-full object-cover object-center lg:object-right filter brightness-95"
              loading="eager"
            />

            {/* Editorial Content Overlay */}
            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[0].badgeBg} ${CAMPAIGN_STAGES[0].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase`}>
                  {CAMPAIGN_STAGES[0].department}
                </span>

                <h1 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  {CAMPAIGN_STAGES[0].title}<span className="text-brand-pink italic font-normal">{CAMPAIGN_STAGES[0].titleAccent}</span>
                </h1>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[0].description}
                </p>

                {/* Garment Tech Card with Live Localized Price */}
                <div className="p-3 bg-black/80 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[0].garmentName}</span>
                    <span className="text-neutral-400 text-[11px] block">{CAMPAIGN_STAGES[0].garmentFabric}</span>
                    <span className="text-brand-lemon font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[0].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[0].slug}`}
                    className="px-3 py-2 bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-colors shrink-0"
                  >
                    View Piece →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ===================== ACT II: MEN'S SARTORIAL ATELIER ===================== */}
          <motion.div
            style={{ opacity: stage2Opacity, scale: stage2Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 1 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-lemon/[0.04] leading-none uppercase">
                {CAMPAIGN_STAGES[1].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[1].image}
              alt="Men's Architectural Tasmanian Wool Tailoring"
              className="w-full h-full object-cover object-center lg:object-right filter brightness-95"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[1].badgeBg} ${CAMPAIGN_STAGES[1].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase`}>
                  {CAMPAIGN_STAGES[1].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  {CAMPAIGN_STAGES[1].title}<span className="text-brand-lemon italic font-normal">{CAMPAIGN_STAGES[1].titleAccent}</span>
                </h2>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[1].description}
                </p>

                <div className="p-3 bg-black/80 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[1].garmentName}</span>
                    <span className="text-neutral-400 text-[11px] block">{CAMPAIGN_STAGES[1].garmentFabric}</span>
                    <span className="text-brand-lemon font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[1].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[1].slug}`}
                    className="px-3 py-2 bg-brand-lemon text-black text-[10px] font-bold uppercase tracking-widest hover:bg-white transition-colors shrink-0"
                  >
                    View Piece →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ===================== ACT III: JUNIOR ATELIER ===================== */}
          <motion.div
            style={{ opacity: stage3Opacity, scale: stage3Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 2 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-pink/[0.04] leading-none uppercase">
                {CAMPAIGN_STAGES[2].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[2].image}
              alt="Kids' Organic Atelier Collection"
              className="w-full h-full object-cover object-center lg:object-right filter brightness-95"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[2].badgeBg} ${CAMPAIGN_STAGES[2].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase`}>
                  {CAMPAIGN_STAGES[2].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  {CAMPAIGN_STAGES[2].title}<span className="text-brand-softLemon italic font-normal">{CAMPAIGN_STAGES[2].titleAccent}</span>
                </h2>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[2].description}
                </p>

                <div className="p-3 bg-black/80 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[2].garmentName}</span>
                    <span className="text-neutral-400 text-[11px] block">{CAMPAIGN_STAGES[2].garmentFabric}</span>
                    <span className="text-brand-lemon font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[2].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[2].slug}`}
                    className="px-3 py-2 bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-colors shrink-0"
                  >
                    View Piece →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ===================== ACT IV: GRAND RUNWAY FINALE ===================== */}
          <motion.div
            style={{ opacity: stage4Opacity, scale: stage4Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 3 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-white/[0.04] leading-none uppercase">
                {CAMPAIGN_STAGES[3].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-black/75 z-10" />
            <img
              src={CAMPAIGN_STAGES[3].image}
              alt="Spring Summer 2026 Grand Runway Collection"
              className="w-full h-full object-cover object-center filter grayscale-[25%]"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-4xl mx-auto px-4 sm:px-8 flex flex-col items-center justify-center text-center">
              <span className="text-xs sm:text-sm font-bold tracking-widest text-brand-lemon uppercase mb-2 sm:mb-3">
                SPRING / SUMMER 2026 RUNWAY ARCHIVE
              </span>

              <h2 className="font-serif text-3xl sm:text-6xl lg:text-8xl font-black tracking-tight leading-[1] mb-4 sm:mb-6">
                WEAR IT YOUR WAY.
              </h2>

              <p className="text-xs sm:text-base text-neutral-300 max-w-xl mx-auto leading-relaxed mb-6 sm:mb-8 font-light">
                All 96 architectural pieces available across Women, Men, and Kids.
                Zero compromise on materials, proportion, or finishing.
              </p>

              {/* Department Portals Action Grid */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 w-full">
                <Link
                  href="/women"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-brand-pink text-white text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP WOMEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/men"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-brand-lemon text-black text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-white transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP MEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/kids"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-white text-black text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-pink hover:text-white transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP KIDS (24)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/catalog"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-transparent border border-white/60 text-white text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all flex items-center gap-2"
                >
                  <span>VIEW FULL ARCHIVE (96)</span>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Scroll Progress Bar & Cue */}
        <div className="relative z-30 w-full px-4 sm:px-8 py-2.5 sm:py-3 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3 text-[11px] text-neutral-400">
            <span className="font-bold text-white tracking-widest uppercase">
              {CAMPAIGN_STAGES[activeStage].act}: {CAMPAIGN_STAGES[activeStage].department}
            </span>
          </div>

          {/* Timeline Progress Bar */}
          <div className="hidden sm:block flex-1 max-w-xs mx-6 h-1 bg-white/20 overflow-hidden rounded-full">
            <motion.div
              style={{ width: progressWidth }}
              className="h-full bg-brand-pink transition-all"
            />
          </div>

          <div className="flex items-center gap-2 text-[10px] text-neutral-400 tracking-wider">
            <span>SCROLL TO ADVANCE OUTFITS</span>
            <ArrowDown size={11} className="animate-bounce" />
          </div>
        </div>

      </div>
    </div>
  );
}
