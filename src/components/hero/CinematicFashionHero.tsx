"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";
import { CommerceService } from "@/lib/commerce/commerce-service";

interface CampaignStage {
  act: string;
  tabLabel: string;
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
    tabLabel: "01 WOMEN",
    department: "WOMEN'S HAUTE COUTURE",
    watermark: "WOMEN",
    title: "Architectural Drapery & ",
    titleAccent: "Pure Form.",
    subtitle: "PARIS RUNWAY ATELIER",
    description:
      "Masterfully tailored with structured raglan sleeves, storm flap detail, and signature lemon interior seam bindings. Demonstration model.",
    tagline: "SCULPTURAL TAILORING",
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Belted Trench Coat",
    garmentFabric: "Sample Woven Silk-Style Twill • Cupro Blend",
    garmentPriceCents: 68000,
    slug: "sculptural-silk-trench-coat",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    act: "ACT II",
    tabLabel: "02 MEN",
    department: "MEN'S SARTORIAL ATELIER",
    watermark: "MEN",
    title: "Sartorial Precision & ",
    titleAccent: "Relaxed Architecture.",
    subtitle: "THE UNSTRUCTURED BLAZER",
    description:
      "Modern menswear tailoring essential. Cut with an unlined relaxed silhouette from sample suiting twill with patch pockets and contrast interior seam details.",
    tagline: "MODERN SARTORIAL DISCIPLINE",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Relaxed Wool-Style Blazer",
    garmentFabric: "Sample Suiting Wool-Style Blend",
    garmentPriceCents: 52000,
    slug: "architectural-wool-blazer",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
  },
  {
    act: "ACT III",
    tabLabel: "03 KIDS",
    department: "KIDS' ATELIER",
    watermark: "KIDS",
    title: "Junior Tailoring & ",
    titleAccent: "Playful Freedom.",
    subtitle: "KIDS' LIGHTWEIGHT JACKET",
    description:
      "A scaled-down expression of our flagship trench. Crafted from lightweight sample cotton gabardine with detachable hood and signature pink buttons.",
    tagline: "ORGANIC JUNIOR ATELIER",
    image: "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Kids' Lightweight Jacket",
    garmentFabric: "Sample Cotton-Blend Gabardine",
    garmentPriceCents: 21000,
    slug: "junior-organic-trench-mini",
    accentColor: "#FDD9E9",
    badgeBg: "bg-brand-softPink border border-brand-pink",
    badgeText: "text-brand-black",
  },
  {
    act: "ACT IV",
    tabLabel: "04 ARCHIVE",
    department: "SPRING / SUMMER 2026 ARCHIVE",
    watermark: "RUNWAY",
    title: "WEAR IT YOUR WAY.",
    titleAccent: "",
    subtitle: "WOMEN • MEN • KIDS",
    description:
      "Explore all 96 architectural pieces across Women, Men, and Kids. Contemporary proportion, verified construction, and deliberate craftsmanship.",
    tagline: "DISCOVER THE ATELIER",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Full Capsule Collection",
    garmentFabric: "Sample Twill • Suiting Blend • Poplin",
    garmentPriceCents: 68000,
    slug: "shop",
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

  // Preload all high-res campaign images immediately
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
    if (latest < 0.26) setActiveStage(0);
    else if (latest < 0.52) setActiveStage(1);
    else if (latest < 0.78) setActiveStage(2);
    else setActiveStage(3);
  });

  // 4-Stage smooth bounded crossfade
  const stage1Opacity = useTransform(scrollYProgress, [0, 0.22, 0.28], [1, 1, 0]);
  const stage1Scale = useTransform(scrollYProgress, [0, 0.28], [1, 1.02]);

  const stage2Opacity = useTransform(scrollYProgress, [0.22, 0.28, 0.48, 0.54], [0, 1, 1, 0]);
  const stage2Scale = useTransform(scrollYProgress, [0.22, 0.54], [0.99, 1.02]);

  const stage3Opacity = useTransform(scrollYProgress, [0.48, 0.54, 0.74, 0.80], [0, 1, 1, 0]);
  const stage3Scale = useTransform(scrollYProgress, [0.48, 0.80], [0.99, 1.02]);

  const stage4Opacity = useTransform(scrollYProgress, [0.74, 0.80, 1], [0, 1, 1]);
  const stage4Scale = useTransform(scrollYProgress, [0.74, 1], [0.99, 1.01]);

  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  const scrollToStage = (stageIdx: number) => {
    setActiveStage(stageIdx);
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const containerTop = rect.top + scrollTop;
    const containerHeight = containerRef.current.offsetHeight;
    const viewportHeight = window.innerHeight;
    const scrollableDistance = Math.max(0, containerHeight - viewportHeight);
    
    // Stage offsets: 0%, 35%, 65%, 92%
    const progressTargets = [0, 0.35, 0.65, 0.92];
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
      <section className="relative w-full bg-white text-brand-black min-h-[80vh] flex flex-col justify-between border-b border-brand-border" id="cinematic-fashion-hero">
        <div className="w-full px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between border-b border-brand-border bg-white/95">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-pink uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
              <span>ATELIER RUNWAY</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {CAMPAIGN_STAGES.map((s, idx) => (
              <button
                key={s.act}
                onClick={() => setActiveStage(idx)}
                className={`px-3 py-1 text-xs font-bold tracking-widest border ${
                  activeStage === idx ? "bg-brand-black text-white border-brand-black" : "bg-white text-brand-black border-brand-border"
                }`}
                aria-label={`Jump to ${s.act}: ${s.department}`}
              >
                {s.tabLabel}
              </button>
            ))}
          </div>
          <button
            onClick={skipHero}
            className="px-3 py-1 bg-brand-lemon text-brand-black text-xs font-bold uppercase tracking-widest hover:bg-brand-pink hover:text-white transition-colors"
          >
            SKIP TO STORE ↓
          </button>
        </div>

        <div className="relative flex-1 w-full min-h-[60vh] flex items-center bg-[#FAFAFA]">
          <img
            src={current.image}
            alt={current.department}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-12">
            <span className={`inline-block px-3 py-1 ${current.badgeBg} ${current.badgeText} text-xs font-bold tracking-widest uppercase mb-4 shadow-subtle`}>
              {current.department}
            </span>
            <h1 className="font-serif text-3xl sm:text-6xl font-extrabold max-w-2xl mb-4 leading-tight text-brand-black">
              {current.title} <span className="text-brand-pink italic font-normal">{current.titleAccent}</span>
            </h1>
            <p className="text-sm text-brand-muted max-w-lg mb-6 leading-relaxed">
              {current.description}
            </p>
            <Link
              href={current.slug === "shop" ? "/shop" : `/products/${current.slug}`}
              className="inline-block px-6 py-3 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest hover:bg-brand-black transition-colors shadow-subtle"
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
      className="relative w-full h-[140vh] sm:h-[145vh] lg:h-[150vh] bg-white text-brand-black"
      id="cinematic-fashion-hero"
    >
      {/* 
        Option D Sticky Viewport Stage:
        Pins at `top-16 sm:top-20` (directly below the 64px/80px header)
        Height is precisely `calc(100vh - 4rem)` on mobile, `calc(100vh - 5rem)` on desktop.
        Vibrant Pink & Lemon identity on pure white and soft neutral canvas. Zero black voids!
      */}
      <div className="sticky top-16 sm:top-20 h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)] w-full overflow-hidden flex flex-col justify-between bg-white border-b border-brand-border">
        
        {/* Top Floating Control Bar */}
        <div className="relative z-30 w-full px-2 sm:px-8 pt-3 pb-2.5 flex items-center justify-between border-b border-brand-border bg-white/95 backdrop-blur-md overflow-x-auto no-scrollbar">
          {/* Active Campaign Act Indicator */}
          <div className="hidden md:flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="text-[10px] sm:text-xs font-bold text-brand-pink uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
              <span>ATELIER RUNWAY</span>
            </span>
            <span className="text-neutral-300 hidden sm:inline">•</span>
            <span className="text-[10px] sm:text-xs text-brand-muted font-mono tracking-wider hidden sm:inline">
              SPRING / SUMMER 2026
            </span>
          </div>

          {/* Interactive Act Navigator Pills (Dual-Drive Clickable Tabs) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {CAMPAIGN_STAGES.map((s, idx) => (
              <button
                key={s.act}
                onClick={() => scrollToStage(idx)}
                className={`px-2 sm:px-3 py-1 text-[10px] sm:text-[11px] font-bold tracking-widest transition-all rounded-none border ${
                  activeStage === idx
                    ? "bg-brand-black text-white border-brand-black shadow-subtle scale-105"
                    : "bg-white text-brand-black border-brand-border hover:border-brand-pink hover:text-brand-pink"
                }`}
                aria-label={`Jump to ${s.act}: ${s.department}`}
              >
                <span>{s.tabLabel}</span>
              </button>
            ))}
          </div>

          {/* Skip Directly to Shopping Action */}
          <button
            onClick={skipHero}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-lemon hover:border-brand-pink transition-all hit-slop shadow-subtle shrink-0"
            aria-label="Skip cinematic hero directly to collection catalogue"
          >
            <span>SKIP TO STORE</span>
            <ArrowDown size={12} />
          </button>
        </div>

        {/* 4 Layered Editorial Acts */}
        <div className="relative flex-1 w-full overflow-hidden bg-[#FAFAFA]">
          
          {/* ===================== ACT I: WOMEN'S HAUTE COUTURE ===================== */}
          <motion.div
            style={{ opacity: stage1Opacity, scale: stage1Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 0 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            {/* Background Watermark Behind Model */}
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-pink/[0.05] leading-none uppercase">
                {CAMPAIGN_STAGES[0].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 md:via-white/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[0].image}
              alt="Women's Belted Trench Coat"
              className="w-full h-full object-cover object-center lg:object-right"
              loading="eager"
            />

            {/* Editorial Content Overlay */}
            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[0].badgeBg} ${CAMPAIGN_STAGES[0].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}>
                  {CAMPAIGN_STAGES[0].department}
                </span>

                <h1 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance text-brand-black">
                  {CAMPAIGN_STAGES[0].title}<span className="text-brand-pink italic font-normal">{CAMPAIGN_STAGES[0].titleAccent}</span>
                </h1>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  {CAMPAIGN_STAGES[0].description}
                </p>

                {/* Garment Tech Card with Live Localized Price */}
                <div className="p-3 bg-white/95 border border-brand-border shadow-subtle backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-brand-black block">{CAMPAIGN_STAGES[0].garmentName}</span>
                    <span className="text-brand-muted text-[11px] block">{CAMPAIGN_STAGES[0].garmentFabric}</span>
                    <span className="text-brand-pink font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[0].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[0].slug}`}
                    className="px-3 py-2 bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest hover:bg-brand-black transition-colors shrink-0 shadow-subtle"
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
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-lemon/[0.15] leading-none uppercase">
                {CAMPAIGN_STAGES[1].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 md:via-white/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[1].image}
              alt="Men's Relaxed Wool-Style Blazer"
              className="w-full h-full object-cover object-center lg:object-right"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[1].badgeBg} ${CAMPAIGN_STAGES[1].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}>
                  {CAMPAIGN_STAGES[1].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance text-brand-black">
                  {CAMPAIGN_STAGES[1].title}<span className="text-brand-black italic font-normal underline decoration-brand-lemon decoration-4">{CAMPAIGN_STAGES[1].titleAccent}</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  {CAMPAIGN_STAGES[1].description}
                </p>

                <div className="p-3 bg-white/95 border border-brand-border shadow-subtle backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-brand-black block">{CAMPAIGN_STAGES[1].garmentName}</span>
                    <span className="text-brand-muted text-[11px] block">{CAMPAIGN_STAGES[1].garmentFabric}</span>
                    <span className="text-brand-black font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[1].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[1].slug}`}
                    className="px-3 py-2 bg-brand-lemon text-brand-black text-[10px] font-bold uppercase tracking-widest hover:bg-brand-black hover:text-white transition-colors shrink-0 shadow-subtle"
                  >
                    View Piece →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ===================== ACT III: KIDS' ATELIER ===================== */}
          <motion.div
            style={{ opacity: stage3Opacity, scale: stage3Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 2 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-pink/[0.06] leading-none uppercase">
                {CAMPAIGN_STAGES[2].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 md:via-white/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[2].image}
              alt="Kids' Lightweight Jacket"
              className="w-full h-full object-cover object-center lg:object-right"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-3 sm:space-y-4">
                <span className={`inline-block px-3 py-1 ${CAMPAIGN_STAGES[2].badgeBg} ${CAMPAIGN_STAGES[2].badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}>
                  {CAMPAIGN_STAGES[2].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance text-brand-black">
                  {CAMPAIGN_STAGES[2].title}<span className="text-brand-pink italic font-normal">{CAMPAIGN_STAGES[2].titleAccent}</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  {CAMPAIGN_STAGES[2].description}
                </p>

                <div className="p-3 bg-white/95 border border-brand-border shadow-subtle backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-brand-black block">{CAMPAIGN_STAGES[2].garmentName}</span>
                    <span className="text-brand-muted text-[11px] block">{CAMPAIGN_STAGES[2].garmentFabric}</span>
                    <span className="text-brand-pink font-bold tabular-nums mt-0.5 block">
                      {CommerceService.formatPrice(CAMPAIGN_STAGES[2].garmentPriceCents, currentRegion)}
                    </span>
                  </div>
                  <Link
                    href={`/products/${CAMPAIGN_STAGES[2].slug}`}
                    className="px-3 py-2 bg-brand-pink text-white text-[10px] font-bold uppercase tracking-widest hover:bg-brand-black transition-colors shrink-0 shadow-subtle"
                  >
                    View Piece →
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          {/* ===================== ACT IV: GRAND RUNWAY ARCHIVE FINALE ===================== */}
          <motion.div
            style={{ opacity: stage4Opacity, scale: stage4Scale }}
            className={`absolute inset-0 w-full h-full transition-all duration-300 ${
              activeStage === 3 ? "pointer-events-auto z-20" : "pointer-events-none z-10"
            }`}
          >
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none z-0">
              <span className="font-serif text-[18vw] font-black tracking-tighter text-brand-lemon/[0.2] leading-none uppercase">
                {CAMPAIGN_STAGES[3].watermark}
              </span>
            </div>

            <div className="absolute inset-0 bg-white/85 backdrop-blur-[1px] z-10" />
            <img
              src={CAMPAIGN_STAGES[3].image}
              alt="Spring Summer 2026 Grand Runway Collection"
              className="w-full h-full object-cover object-center filter grayscale-[15%]"
              loading="eager"
            />

            <div className="absolute inset-0 z-20 max-w-4xl mx-auto px-4 sm:px-8 flex flex-col items-center justify-center text-center">
              <span className="text-xs sm:text-sm font-bold tracking-widest text-brand-pink uppercase mb-2 sm:mb-3">
                SPRING / SUMMER 2026 RUNWAY ARCHIVE
              </span>

              <h2 className="font-serif text-3xl sm:text-6xl lg:text-8xl font-black tracking-tight leading-[1] mb-4 sm:mb-6 text-brand-black">
                WEAR IT YOUR WAY.
              </h2>

              <p className="text-xs sm:text-base text-brand-muted max-w-xl mx-auto leading-relaxed mb-6 sm:mb-8 font-normal">
                All 96 architectural pieces available across Women, Men, and Kids.
                Contemporary proportion, verified construction, and deliberate craftsmanship.
              </p>

              {/* Department Portals Action Grid */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 w-full">
                <Link
                  href="/women"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-brand-pink text-white text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-black transition-all shadow-subtle flex items-center gap-2 group"
                >
                  <span>SHOP WOMEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/men"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-brand-lemon text-brand-black text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-black hover:text-white transition-all shadow-subtle flex items-center gap-2 group"
                >
                  <span>SHOP MEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/kids"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-brand-softPink border border-brand-pink text-brand-black text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-pink hover:text-white transition-all shadow-subtle flex items-center gap-2 group"
                >
                  <span>SHOP KIDS (24)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/shop"
                  className="px-5 sm:px-8 py-3 sm:py-3.5 bg-white border border-brand-border text-brand-black text-[11px] sm:text-xs font-bold uppercase tracking-widest hover:bg-brand-black hover:text-white transition-all flex items-center gap-2 shadow-subtle"
                >
                  <span>VIEW FULL ARCHIVE (96)</span>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Scroll Progress Bar & Cue */}
        <div className="relative z-30 w-full px-4 sm:px-8 py-2.5 sm:py-3 bg-white/95 backdrop-blur-md border-t border-brand-border flex items-center justify-between">
          <div className="flex items-center gap-3 text-[11px] text-brand-muted">
            <span className="font-bold text-brand-black tracking-widest uppercase">
              {CAMPAIGN_STAGES[activeStage].act}: {CAMPAIGN_STAGES[activeStage].department}
            </span>
          </div>

          {/* Timeline Progress Bar */}
          <div className="hidden sm:block flex-1 max-w-xs mx-6 h-1 bg-neutral-200 overflow-hidden rounded-full">
            <motion.div
              style={{ width: progressWidth }}
              className="h-full bg-brand-pink transition-all"
            />
          </div>

          <div className="flex items-center gap-2 text-[10px] text-brand-muted tracking-wider">
            <span>SCROLL TO ADVANCE RUNWAY</span>
            <ArrowDown size={11} className="animate-bounce text-brand-pink" />
          </div>
        </div>

      </div>
    </div>
  );
}
