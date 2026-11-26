"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles, Eye, ShieldCheck, Check } from "lucide-react";

interface CampaignStage {
  act: string;
  department: string;
  title: string;
  subtitle: string;
  description: string;
  tagline: string;
  image: string;
  garmentName: string;
  garmentFabric: string;
  garmentPriceUSD: number;
  slug: string;
  accentColor: string;
  bgGradient: string;
  textColor: string;
}

const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    act: "ACT I",
    department: "WOMEN'S HAUTE COUTURE",
    title: "Architectural Drapery & Pure Mulberry Silk",
    subtitle: "SPRING / SUMMER 2026 ATELIER",
    description:
      "Engineered from 100% heavy Mulberry silk with hand-piped Lemon Yellow interior seam bindings. A fluid Parisian silhouette with structural trench lapels.",
    tagline: "SCULPTURAL TAILORING",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Sculptural Silk Trench Coat",
    garmentFabric: "100% Mulberry Silk • 22 Momme",
    garmentPriceUSD: 680,
    slug: "sculptural-silk-trench-coat",
    accentColor: "#F43F91",
    bgGradient: "from-neutral-950 via-neutral-900 to-black",
    textColor: "text-white",
  },
  {
    act: "ACT II",
    department: "MEN'S SARTORIAL ATELIER",
    title: "Double-Faced Tasmanian Virgin Wool",
    subtitle: "THE UNSTRUCTURED BLAZER",
    description:
      "Crafted in Biella, Italy from 280g double-faced Tasmanian virgin wool. Horn buttons and interior lemon cupro lining for weightless ease.",
    tagline: "MODERN SARTORIAL DISCIPLINE",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Architectural Wool Blazer",
    garmentFabric: "100% Tasmanian Virgin Wool • Super 150s",
    garmentPriceUSD: 540,
    slug: "architectural-wool-blazer",
    accentColor: "#FFE51A",
    bgGradient: "from-zinc-950 via-neutral-900 to-black",
    textColor: "text-white",
  },
  {
    act: "ACT III",
    department: "JUNIOR COUTURE & ATELIER",
    title: "Organic Purity & Heritage Craftsmanship",
    subtitle: "GENERATIONAL CLOTHING",
    description:
      "Weatherproof organic cotton mini trench paired with breathable French linen essentials. Pure, uncompromised materials scaled for youth.",
    tagline: "JUNIOR ATELIER",
    image: "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Junior Weatherproof Trench",
    garmentFabric: "GOTS Organic Cotton Gabardine",
    garmentPriceUSD: 240,
    slug: "kids-outerwear-95",
    accentColor: "#F43F91",
    bgGradient: "from-neutral-950 via-zinc-900 to-black",
    textColor: "text-white",
  },
  {
    act: "ACT IV",
    department: "SPRING / SUMMER 2026 ARCHIVE",
    title: "The Complete 96-Piece Runway Archive",
    subtitle: "WOMEN • MEN • KIDS",
    description:
      "Explore the convergence of architectural draping, precision tailoring, and organic junior wear across 8 international currency markets.",
    tagline: "DISCOVER THE ATELIER",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85",
    garmentName: "Complete Capsule Collection",
    garmentFabric: "Mulberry Silk • Tasmanian Wool • Egyptian Poplin",
    garmentPriceUSD: 680,
    slug: "catalog",
    accentColor: "#FFE51A",
    bgGradient: "from-black via-neutral-950 to-neutral-900",
    textColor: "text-white",
  },
];

export function CinematicFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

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

  // Stage 1 Opacity & Transforms (0% to 28%)
  const stage1Opacity = useTransform(scrollYProgress, [0, 0.2, 0.28], [1, 1, 0]);
  const stage1Scale = useTransform(scrollYProgress, [0, 0.28], [1, 1.05]);
  const stage1Y = useTransform(scrollYProgress, [0, 0.28], [0, -30]);

  // Stage 2 Opacity & Transforms (24% to 53%)
  const stage2Opacity = useTransform(scrollYProgress, [0.22, 0.3, 0.45, 0.53], [0, 1, 1, 0]);
  const stage2Scale = useTransform(scrollYProgress, [0.24, 0.53], [1, 1.05]);
  const stage2Y = useTransform(scrollYProgress, [0.24, 0.53], [30, -30]);

  // Stage 3 Opacity & Transforms (49% to 78%)
  const stage3Opacity = useTransform(scrollYProgress, [0.47, 0.55, 0.7, 0.78], [0, 1, 1, 0]);
  const stage3Scale = useTransform(scrollYProgress, [0.49, 0.78], [1, 1.05]);
  const stage3Y = useTransform(scrollYProgress, [0.49, 0.78], [30, -30]);

  // Stage 4 Opacity & Transforms (74% to 100%)
  const stage4Opacity = useTransform(scrollYProgress, [0.72, 0.8, 1], [0, 1, 1]);
  const stage4Scale = useTransform(scrollYProgress, [0.74, 1], [1, 1.03]);
  const stage4Y = useTransform(scrollYProgress, [0.74, 1], [30, 0]);

  // Progress Bar Width
  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  const scrollToStage = (stageIdx: number) => {
    if (!containerRef.current) return;
    const top = containerRef.current.offsetTop;
    const height = containerRef.current.offsetHeight - window.innerHeight;
    const targetScroll = top + height * (stageIdx / 3);
    window.scrollTo({ top: targetScroll, behavior: "smooth" });
  };

  const skipHero = () => {
    const content = document.getElementById("storefront-content");
    if (content) {
      content.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[320vh] bg-black text-white"
      id="cinematic-fashion-hero"
    >
      {/* Sticky Full-Viewport Stage */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between">
        
        {/* Top Floating Control Bar */}
        <div className="relative z-30 w-full px-4 sm:px-8 pt-4 pb-2 flex items-center justify-between border-b border-white/10 bg-black/40 backdrop-blur-md">
          {/* Active Campaign Act Indicator */}
          <div className="flex items-center gap-2 sm:gap-4">
            <span className="text-[10px] sm:text-xs font-bold text-brand-lemon uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
              <span>ATELIER CINEMATIC RUNWAY</span>
            </span>
            <span className="text-white/30 hidden sm:inline">•</span>
            <span className="text-[10px] sm:text-xs text-neutral-300 font-mono tracking-wider hidden sm:inline">
              SCROLL CONTROLLED
            </span>
          </div>

          {/* Interactive Act Navigator Pills */}
          <div className="flex items-center gap-1.5 sm:gap-2">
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

        {/* 4 Multi-Layered Editorial Acts */}
        <div className="relative flex-1 w-full overflow-hidden">
          
          {/* ===================== ACT I: WOMEN'S HAUTE COUTURE ===================== */}
          <motion.div
            style={prefersReducedMotion ? {} : { opacity: stage1Opacity, scale: stage1Scale, y: stage1Y }}
            className={`absolute inset-0 w-full h-full ${activeStage === 0 ? "pointer-events-auto" : "pointer-events-none"}`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[0].image}
              alt="Women's Mulberry Silk Haute Couture Trench"
              className="w-full h-full object-cover object-center"
              loading="eager"
            />

            {/* Editorial Content Overlay */}
            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-4">
                <span className="inline-block px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase">
                  {CAMPAIGN_STAGES[0].department}
                </span>

                <h1 className="font-serif text-3xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  Architectural Drapery &amp; <span className="text-brand-pink italic font-normal">Pure Silk.</span>
                </h1>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[0].description}
                </p>

                {/* Garment Tech Card */}
                <div className="p-3 bg-black/70 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[0].garmentName}</span>
                    <span className="text-neutral-400 text-[11px]">{CAMPAIGN_STAGES[0].garmentFabric}</span>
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
            style={prefersReducedMotion ? {} : { opacity: stage2Opacity, scale: stage2Scale, y: stage2Y }}
            className={`absolute inset-0 w-full h-full ${activeStage === 1 ? "pointer-events-auto" : "pointer-events-none"}`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[1].image}
              alt="Men's Architectural Tasmanian Wool Tailoring"
              className="w-full h-full object-cover object-center"
              loading="lazy"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-4">
                <span className="inline-block px-3 py-1 bg-brand-lemon text-brand-black text-[10px] sm:text-xs font-bold tracking-widest uppercase">
                  {CAMPAIGN_STAGES[1].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  Sartorial Discipline &amp; <span className="text-brand-lemon italic font-normal">Tasmanian Wool.</span>
                </h2>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[1].description}
                </p>

                <div className="p-3 bg-black/70 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[1].garmentName}</span>
                    <span className="text-neutral-400 text-[11px]">{CAMPAIGN_STAGES[1].garmentFabric}</span>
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
            style={prefersReducedMotion ? {} : { opacity: stage3Opacity, scale: stage3Scale, y: stage3Y }}
            className={`absolute inset-0 w-full h-full ${activeStage === 2 ? "pointer-events-auto" : "pointer-events-none"}`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/50 to-transparent z-10" />
            <img
              src={CAMPAIGN_STAGES[2].image}
              alt="Kids' Organic Atelier Collection"
              className="w-full h-full object-cover object-center"
              loading="lazy"
            />

            <div className="absolute inset-0 z-20 max-w-7xl mx-auto px-4 sm:px-8 flex flex-col justify-center">
              <div className="max-w-xl space-y-4">
                <span className="inline-block px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase">
                  {CAMPAIGN_STAGES[2].department}
                </span>

                <h2 className="font-serif text-3xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance">
                  Generational Luxury &amp; <span className="text-brand-softLemon italic font-normal">Organic Purity.</span>
                </h2>

                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed font-light max-w-md">
                  {CAMPAIGN_STAGES[2].description}
                </p>

                <div className="p-3 bg-black/70 border border-white/20 backdrop-blur-md max-w-sm flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{CAMPAIGN_STAGES[2].garmentName}</span>
                    <span className="text-neutral-400 text-[11px]">{CAMPAIGN_STAGES[2].garmentFabric}</span>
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
            style={prefersReducedMotion ? {} : { opacity: stage4Opacity, scale: stage4Scale, y: stage4Y }}
            className={`absolute inset-0 w-full h-full ${activeStage === 3 ? "pointer-events-auto" : "pointer-events-none"}`}
          >
            <div className="absolute inset-0 bg-black/70 z-10" />
            <img
              src={CAMPAIGN_STAGES[3].image}
              alt="Spring Summer 2026 Grand Runway Collection"
              className="w-full h-full object-cover object-center filter grayscale-[30%]"
              loading="lazy"
            />

            <div className="absolute inset-0 z-20 max-w-4xl mx-auto px-4 sm:px-8 flex flex-col items-center justify-center text-center">
              <span className="text-xs sm:text-sm font-bold tracking-widest text-brand-lemon uppercase mb-3">
                SPRING / SUMMER 2026 RUNWAY ARCHIVE
              </span>

              <h2 className="font-serif text-4xl sm:text-7xl lg:text-8xl font-black tracking-tight leading-[1] mb-6">
                WEAR IT YOUR WAY.
              </h2>

              <p className="text-xs sm:text-base text-neutral-300 max-w-xl mx-auto leading-relaxed mb-8 font-light">
                All 96 architectural pieces available across Women, Men, and Kids.
                Zero compromise on materials, proportion, or finishing.
              </p>

              {/* Department Portals Action Grid */}
              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 w-full">
                <Link
                  href="/women"
                  className="px-6 sm:px-8 py-3.5 bg-brand-pink text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP WOMEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/men"
                  className="px-6 sm:px-8 py-3.5 bg-brand-lemon text-black text-xs font-bold uppercase tracking-widest hover:bg-white transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP MEN (36)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/kids"
                  className="px-6 sm:px-8 py-3.5 bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-brand-pink hover:text-white transition-all shadow-elevated flex items-center gap-2 group"
                >
                  <span>SHOP KIDS (24)</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                <Link
                  href="/catalog"
                  className="px-6 sm:px-8 py-3.5 bg-transparent border border-white/60 text-white text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all flex items-center gap-2"
                >
                  <span>VIEW FULL ARCHIVE (96)</span>
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Scroll Progress Bar & Cue */}
        <div className="relative z-30 w-full px-4 sm:px-8 py-3 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center justify-between">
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
