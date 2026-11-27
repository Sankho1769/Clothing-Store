"use client";

import React, { useRef, useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, ArrowDown, Sparkles, Check } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

// Lazy-load the 3D Canvas with immediate photographic fallback
const StyleInMotionCanvas = dynamic(
  () =>
    import("@/components/3d/StyleInMotionCanvas").then((mod) => mod.StyleInMotionCanvas),
  {
    ssr: false,
    loading: () => null,
  }
);

interface ColorOption {
  id: string;
  name: string;
  hex: string;
  bgWash: string;
}

const COLORWAYS: ColorOption[] = [
  {
    id: "pink",
    name: "Signature Pink",
    hex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
  },
  {
    id: "lemon",
    name: "Lemon Yellow",
    hex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
  },
  {
    id: "white",
    name: "Pure Chalk",
    hex: "#FFFFFF",
    bgWash: "bg-white",
  },
  {
    id: "black",
    name: "Ink Black",
    hex: "#1A1A1A",
    bgWash: "bg-[#F5F5F5]",
  },
];

export function Signature3DFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { currentRegion } = useMarketStore();

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeColorIdx, setActiveColorIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);

  // Check WebGL availability & reduced motion preference
  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(motionQuery.matches);
    const motionHandler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    motionQuery.addEventListener("change", motionHandler);

    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setWebglSupported(Boolean(gl));
    } catch {
      setWebglSupported(false);
    }

    const handleResize = () => {
      const w = window.innerWidth;
      setIsMobile(w < 640);
      setIsTablet(w >= 640 && w < 1024);
    };
    handleResize();
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      motionQuery.removeEventListener("change", motionHandler);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Synchronized scroll tracking
  useEffect(() => {
    if (prefersReducedMotion) return;

    let rafId: number;

    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const containerHeight = containerRef.current.offsetHeight;
      const windowHeight = window.innerHeight;
      const totalScrollable = containerHeight - windowHeight;

      if (totalScrollable <= 0) return;

      const currentScroll = -rect.top;
      const rawProgress = currentScroll / totalScrollable;
      const clamped = Math.min(Math.max(rawProgress, 0), 1);

      setScrollProgress(clamped);

      // Automatic colorway progression with scroll
      if (clamped < 0.38) {
        setActiveColorIdx(0); // Signature Pink
      } else if (clamped < 0.68) {
        setActiveColorIdx(1); // Lemon Yellow
      } else if (clamped < 0.88) {
        setActiveColorIdx(2); // Pure Chalk
      } else {
        setActiveColorIdx(0); // Signature Pink for finale
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(handleScroll);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  const activeColor = COLORWAYS[activeColorIdx];

  // Determine active stage index for content presentation (0-4)
  const currentStage = useMemo(() => {
    if (scrollProgress < 0.22) return 0; // Stage 1: Style in Motion
    if (scrollProgress < 0.46) return 1; // Stage 2: Made to Move
    if (scrollProgress < 0.72) return 2; // Stage 3: Your Colour, Your Style
    if (scrollProgress < 0.88) return 3; // Stage 4: A Closer Look
    return 4; // Stage 5: Discover the Collection
  }, [scrollProgress]);

  // Skip animation handler: jumps directly to the storefront content below the hero track
  const skipToStorefront = useCallback(() => {
    const el = document.getElementById("storefront-content") || document.getElementById("shop-by-department");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const targetY = window.scrollY + rect.bottom - 70;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  }, []);

  const priceFormatted = CommerceService.formatPrice(54000, currentRegion);

  // REDUCED MOTION OR NON-WEBGL ACCESSIBLE FALLBACK
  if (prefersReducedMotion || !webglSupported) {
    return (
      <section
        aria-label="Spring / Summer 2026 Main Fashion Campaign: Style in Motion"
        className="relative w-full bg-white border-b border-brand-border overflow-hidden"
      >
        <div className="relative w-full min-h-[580px] sm:min-h-[640px] flex items-stretch">
          <div className="absolute inset-0 z-0">
            <img
              src="https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=2000&q=85"
              alt="Pink & Lemon Spring / Summer 2026 Campaign"
              className="w-full h-full object-cover object-center"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-transparent lg:w-3/5 z-10" />
            <div className="absolute inset-0 bg-white/45 lg:hidden z-10" />
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 flex flex-col justify-between w-full relative z-20">
            <div className="max-w-xl space-y-4 pt-4 sm:pt-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                <Sparkles size={12} />
                <span>SPRING / SUMMER 2026 COLLECTION</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                Style in{" "}
                <span className="text-brand-pink block italic font-normal">Motion.</span>
              </h1>

              <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-lg">
                Thoughtfully tailored coats, relaxed blazers, and clean daily essentials with signature lemon interior accents. Made for comfort, durability, and effortless dressing.
              </p>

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
                  onClick={skipToStorefront}
                  className="p-3.5 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white transition-colors border border-brand-lemon hover:border-brand-pink shadow-subtle"
                  aria-label="Scroll directly down to new arrivals"
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </div>

            <div className="mt-8 max-w-sm p-3.5 bg-white/95 backdrop-blur-md border border-brand-border shadow-elevated flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-brand-pink uppercase tracking-widest block">
                  FEATURED PIECE
                </span>
                <h3 className="font-bold text-xs text-brand-black truncate">
                  Belted Trench Coat
                </h3>
                <span className="text-xs font-semibold text-brand-muted">
                  Sculptural Woven Field Jacket
                </span>
              </div>
              <span className="text-xs font-bold text-brand-black tabular-nums shrink-0">
                {priceFormatted}
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // STANDARD 3D SCROLL-CONTROLLED FASHION HERO
  return (
    <section
      ref={containerRef}
      aria-label="Spring / Summer 2026 Main Fashion Campaign: Style in Motion"
      className="relative w-full h-[200vh] sm:h-[220vh] bg-white border-b border-brand-border"
    >
      {/* Sticky Fullscreen Stage Beneath Header */}
      <div
        className={`sticky top-0 h-screen w-full overflow-hidden transition-colors duration-700 ease-out flex flex-col justify-between ${activeColor.bgWash}`}
      >
        {/* Subtle Background Architectural Typography Watermark */}
        <div className="absolute inset-0 flex items-center justify-center select-none pointer-events-none overflow-hidden z-0">
          <span className="font-serif text-[13vw] font-black tracking-tighter text-neutral-900/[0.03] uppercase whitespace-nowrap">
            SPRING / SUMMER 2026
          </span>
        </div>

        {/* Top Control Bar: Stage Indicators & Skip to Shopping Action */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-6 w-full flex items-center justify-between gap-3">
          {/* Stage Progress Indicators */}
          <div className="flex items-center gap-1 sm:gap-2">
            {[
              { id: 0, label: "01 MOTION" },
              { id: 1, label: "02 ANGLE" },
              { id: 2, label: "03 COLOUR" },
              { id: 3, label: "04 DETAILS" },
              { id: 4, label: "05 FINALE" },
            ].map((st) => (
              <span
                key={st.id}
                className={`text-[9px] sm:text-[10px] font-bold tracking-widest px-2 sm:px-2.5 py-1 uppercase transition-all border ${
                  currentStage === st.id
                    ? "bg-brand-black text-white border-brand-black shadow-subtle"
                    : "hidden sm:inline-block bg-white/80 backdrop-blur-sm text-brand-muted border-brand-border"
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>

          {/* Direct Shopping Shortcut Button */}
          <button
            onClick={skipToStorefront}
            className="flex items-center gap-1.5 px-3 py-1 bg-white/90 hover:bg-brand-black hover:text-white text-brand-black text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-border hover:border-brand-black transition-all shadow-subtle hit-slop"
            aria-label="Skip Style in Motion animation directly to catalogue"
          >
            <span>SKIP TO SHOPPING</span>
            <ArrowDown size={12} />
          </button>
        </div>

        {/* Center: Persistent 3D WebGL Canvas Layer with Immediate Photographic Poster */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          {/* Photographic Fallback Poster (Fades gracefully once WebGL canvas initializes) */}
          <div
            className={`absolute inset-0 flex items-center justify-center transition-opacity duration-700 pointer-events-none ${
              canvasReady ? "opacity-0" : "opacity-100"
            }`}
          >
            <img
              src="https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85"
              alt="Sculptural Woven Field Jacket"
              className="max-h-[60vh] max-w-[45vw] object-contain drop-shadow-subtle"
            />
          </div>

          <StyleInMotionCanvas
            progress={scrollProgress}
            activeColorHex={activeColor.hex}
            isMobile={isMobile}
            isTablet={isTablet}
            onLoaded={() => setCanvasReady(true)}
          />
        </div>

        {/* Foreground Editorial Typography & Commercial Content (Synchronized with 5 stages) */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 w-full pointer-events-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[420px]">
            {/* STAGE 1: Garment on Left, Campaign Headline & Actions on Right */}
            {currentStage === 0 && (
              <div className="lg:col-span-6 lg:col-start-7 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                  <Sparkles size={12} />
                  <span>SPRING / SUMMER 2026 COLLECTION</span>
                </div>

                <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  Style in{" "}
                  <span className="text-brand-pink block italic font-normal">Motion.</span>
                </h1>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Tailored outerwear sculpted for kinetic ease, pure form, and fluid everyday movement. Scroll down to experience this piece in continuous 3D space.
                </p>

                {/* Direct Shopping CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/shop"
                    className="px-6 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
                  >
                    <span>SHOP THE COLLECTION</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </Link>

                  <Link
                    href="/women"
                    className="px-4 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
                  >
                    <span>WOMEN</span>
                  </Link>

                  <Link
                    href="/men"
                    className="px-4 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
                  >
                    <span>MEN</span>
                  </Link>

                  <button
                    onClick={skipToStorefront}
                    className="p-3.5 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white transition-colors border border-brand-lemon hover:border-brand-pink shadow-subtle"
                    aria-label="Scroll directly down to new arrivals"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>

                {/* Floating Featured Garment Card */}
                <div className="pt-2 max-w-sm">
                  <div className="p-3 bg-white/90 backdrop-blur-sm border border-brand-border shadow-subtle flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-brand-pink uppercase tracking-widest block">
                        FEATURED PIECE
                      </span>
                      <h3 className="font-bold text-xs text-brand-black truncate">
                        Belted Trench Coat
                      </h3>
                      <span className="text-[11px] text-brand-muted block truncate">
                        Sculptural Woven Field Jacket
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-brand-black tabular-nums border-l border-brand-border pl-3">
                      {priceFormatted}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* STAGE 2: Garment on Right, Kinetic Tailoring on Left */}
            {currentStage === 1 && (
              <div className="lg:col-span-6 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-left-4 duration-500">
                <span className="inline-block px-3 py-1 bg-brand-lemon text-brand-black text-[10px] sm:text-xs font-bold tracking-widest uppercase border border-brand-lemon shadow-subtle">
                  STAGE 02 • KINETIC TAILORING
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  Made to{" "}
                  <span className="text-brand-black block italic font-normal">Move.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Rotating in 360-degree space to reveal clean rear drape, articulated raglan sleeves, and natural shoulder contouring engineered for everyday comfort.
                </p>

                <div className="pt-2">
                  <Link
                    href="/products/architectural-wool-blazer"
                    className="inline-flex items-center gap-2 text-xs font-bold text-brand-black hover:text-brand-pink uppercase tracking-widest group"
                  >
                    <span>EXPLORE GARMENT PROFILE →</span>
                  </Link>
                </div>
              </div>
            )}

            {/* STAGE 3: Garment in Lemon Yellow on Right, Colour Architecture on Left */}
            {currentStage === 2 && (
              <div className="lg:col-span-6 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-left-4 duration-500 bg-white/80 lg:bg-transparent backdrop-blur-sm lg:backdrop-blur-none p-4 lg:p-0 rounded-sm">
                <span className="inline-block px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                  STAGE 03 • COLOUR ARCHITECTURE
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  Your Colour,{" "}
                  <span className="text-brand-pink block italic font-normal">Your Style.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Seamlessly shifting through Pink &amp; Lemon brand colorways. Click below or keep scrolling to preview each tint with coordinated background washes.
                </p>

                {/* Color Selector Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {COLORWAYS.map((c, idx) => (
                    <button
                      key={c.id}
                      onClick={() => setActiveColorIdx(idx)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] sm:text-xs font-bold tracking-wider uppercase transition-all border ${
                        activeColorIdx === idx
                          ? "bg-brand-black text-white border-brand-black shadow-subtle scale-105"
                          : "bg-white text-brand-black border-brand-border hover:border-brand-pink"
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* STAGE 4: Macro Inspection of Hardware & Craft */}
            {currentStage === 3 && (
              <div className="lg:col-span-6 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-left-4 duration-500 bg-white/80 lg:bg-transparent backdrop-blur-sm lg:backdrop-blur-none p-4 lg:p-0 rounded-sm">
                <span className="inline-block px-3 py-1 bg-brand-lemon text-brand-black text-[10px] sm:text-xs font-bold tracking-widest uppercase border border-brand-lemon shadow-subtle">
                  STAGE 04 • MACRO INSPECTION
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  A Closer{" "}
                  <span className="text-brand-black block italic font-normal">Look.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Moving closer to examine the heavy-gauge zipper glide, reinforced collar clasps, and precise seam finishes designed to endure continuous wear.
                </p>

                <div className="space-y-2 pt-2 max-w-sm">
                  {[
                    "Heavy-gauge metal zipper glide & snap clasps",
                    "Articulated raglan sleeve construction",
                    "Signature interior contrast seam binding",
                  ].map((detail, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 p-2 bg-white border border-brand-border text-xs text-brand-black shadow-subtle"
                    >
                      <Check size={13} className="text-brand-pink shrink-0" />
                      <span>{detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STAGE 5: Final Editorial Composition & Release */}
            {currentStage === 4 && (
              <div className="lg:col-span-8 lg:col-start-3 text-center space-y-5 pointer-events-auto animate-in fade-in zoom-in-95 duration-500">
                <span className="inline-block px-3 py-1 bg-brand-black text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                  STAGE 05 • DISCOVER THE COLLECTION
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight">
                  Ready to Wear,{" "}
                  <span className="text-brand-pink italic font-normal">Every Day.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-lg mx-auto">
                  Experience the full Spring / Summer 2026 collection online. Filter by department, explore size availability, or add directly to your bag.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                  <Link
                    href="/shop"
                    className="px-7 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
                  >
                    <span>SHOP THE COLLECTION</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </Link>

                  <Link
                    href="/shop"
                    className="px-7 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
                  >
                    <span>EXPLORE ALL 96 PIECES</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Banner: Garment Identifier & Velocity Notice */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 sm:pb-6 w-full flex flex-col sm:flex-row items-center justify-between text-[11px] text-brand-muted border-t border-brand-border/60 pt-3 gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-brand-black">SCULPTURAL WOVEN FIELD JACKET</span>
            <span>•</span>
            <span className="tabular-nums font-semibold text-brand-black">{priceFormatted}</span>
          </div>

          <div className="flex items-center gap-4 text-[10px] uppercase font-semibold tracking-wider">
            <span>Scroll controls 3D rotation &amp; perspective</span>
            <span>•</span>
            <span className="text-brand-pink font-bold">100% Natural Browser Velocity</span>
          </div>
        </div>
      </div>
    </section>
  );
}
