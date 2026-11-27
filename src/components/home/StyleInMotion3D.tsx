"use client";

import React, { useRef, useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, ArrowDown, Sparkles, RotateCcw, Check, Eye } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";

// Lazy-load the 3D Canvas so it does not block the critical initial render path
const StyleInMotionCanvas = dynamic(
  () =>
    import("@/components/3d/StyleInMotionCanvas").then((mod) => mod.StyleInMotionCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-2 border-brand-pink border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] text-brand-muted uppercase tracking-widest font-bold">
            Loading Style in Motion 3D Stage...
          </span>
        </div>
      </div>
    ),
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
    id: "white",
    name: "Pure Chalk",
    hex: "#FFFFFF",
    bgWash: "bg-white",
  },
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
    id: "black",
    name: "Ink Black",
    hex: "#222222",
    bgWash: "bg-[#F5F5F5]",
  },
];

export function StyleInMotion3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { currentRegion } = useMarketStore();

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeColorIdx, setActiveColorIdx] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);

  // Check WebGL availability & reduced motion preference
  useEffect(() => {
    // Check reduced motion
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(motionQuery.matches);
    const motionHandler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    motionQuery.addEventListener("change", motionHandler);

    // Check WebGL support
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setWebglSupported(Boolean(gl));
    } catch {
      setWebglSupported(false);
    }

    // Viewport size check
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

      // Progress from 0.0 (top reached sticky) to 1.0 (bottom reached)
      const currentScroll = -rect.top;
      const rawProgress = currentScroll / totalScrollable;
      const clamped = Math.min(Math.max(rawProgress, 0), 1);

      setScrollProgress(clamped);

      // Stage 3 automatic colorway progression with scroll
      if (clamped >= 0.45 && clamped < 0.72) {
        const colorP = (clamped - 0.45) / 0.27;
        if (colorP < 0.33) {
          setActiveColorIdx(1); // Signature Pink
        } else if (colorP < 0.66) {
          setActiveColorIdx(2); // Lemon Yellow
        } else {
          setActiveColorIdx(3); // Ink Black
        }
      } else if (clamped < 0.45) {
        setActiveColorIdx(0); // Pure White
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

  // Skip animation handler: jumps directly to the bottom of the section
  const skipAnimation = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const targetY = window.scrollY + rect.bottom - window.innerHeight + 50;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }, []);

  const priceFormatted = CommerceService.formatPrice(54000, currentRegion);

  // REDUCED MOTION ALTERNATIVE
  if (prefersReducedMotion || !webglSupported) {
    return (
      <section
        aria-label="Style in Motion: Signature Fashion Presentation"
        className="w-full py-16 sm:py-24 bg-[#FAFAFA] border-y border-brand-border"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold tracking-widest text-brand-pink uppercase block mb-1">
              SIGNATURE PRESENTATION
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-extrabold text-brand-black tracking-tight">
              Style in Motion
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-2">
              Everyday tailored outerwear crafted for ease, movement, and durability.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white border border-brand-border p-6 sm:p-10 shadow-subtle">
            <div className="lg:col-span-7 aspect-[4/3] bg-neutral-100 overflow-hidden relative border border-brand-border">
              <img
                src="https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1200&q=80"
                alt="Sculptural Woven Field Jacket"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 left-4 bg-brand-black text-white text-[10px] font-bold px-3 py-1 uppercase tracking-widest">
                STATIC VIEW
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div>
                <span className="text-xs font-bold text-brand-pink uppercase tracking-widest">
                  FEATURED PIECE
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-brand-black mt-1">
                  Sculptural Woven Field Jacket
                </h3>
                <p className="text-xs sm:text-sm text-brand-muted mt-2 leading-relaxed">
                  Engineered with structured raglan sleeves, storm flap detail, and signature lemon seam piping. Designed for fluid movement and everyday wear.
                </p>
              </div>

              <div className="border-y border-brand-border py-3 flex items-baseline justify-between">
                <div>
                  <span className="text-xl font-extrabold text-brand-black tabular-nums">
                    {priceFormatted}
                  </span>
                  <span className="text-[11px] text-brand-muted block">
                    {currentRegion.taxIncluded ? "Taxes Included" : "Taxes calculated at checkout"}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-brand-black bg-brand-lemon px-2.5 py-0.5 border border-brand-lemon uppercase">
                  In Stock
                </span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Link
                  href="/products/architectural-wool-blazer"
                  className="px-6 py-3 bg-brand-black hover:bg-brand-pink text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle"
                >
                  SHOP THIS PIECE
                </Link>
                <Link
                  href="/shop"
                  className="px-6 py-3 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle"
                >
                  VIEW ALL PIECES
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // STANDARD 3D SCROLL-CONTROLLED EXPERIENCE
  return (
    <section
      ref={containerRef}
      aria-label="Style in Motion: Scroll-Controlled 3D Fashion Storytelling"
      className="relative w-full h-[280vh] sm:h-[320vh] bg-white border-y border-brand-border"
    >
      {/* Sticky Fullscreen Stage */}
      <div
        className={`sticky top-0 h-screen w-full overflow-hidden transition-colors duration-700 ease-out flex flex-col justify-between ${activeColor.bgWash}`}
      >
        {/* Top Control Bar: Stage Indicators & Skip Button */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 w-full flex items-center justify-between gap-3">
          {/* Stage Progress Pills */}
          <div className="flex items-center gap-1.5 sm:gap-2">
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
                    : "bg-white/80 backdrop-blur-sm text-brand-muted border-brand-border"
                }`}
              >
                {st.label}
              </span>
            ))}
          </div>

          {/* Skip Animation Action */}
          <button
            onClick={skipAnimation}
            className="flex items-center gap-1.5 px-3 py-1 bg-white/90 hover:bg-brand-black hover:text-white text-brand-black text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-border hover:border-brand-black transition-all shadow-subtle hit-slop"
            aria-label="Skip Style in Motion animation directly to catalogue"
          >
            <span>SKIP ANIMATION</span>
            <ArrowDown size={12} />
          </button>
        </div>

        {/* Center: Persistent 3D Three.js WebGL Canvas Layer */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          <StyleInMotionCanvas
            progress={scrollProgress}
            activeColorHex={activeColor.hex}
            isMobile={isMobile}
            isTablet={isTablet}
          />
        </div>

        {/* Foreground Editorial Typography & Commercial Content (Synchronized with 5 stages) */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 w-full pointer-events-none">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[420px]">
            {/* STAGE 1: Garment on Left, Text on Right */}
            {currentStage === 0 && (
              <div className="lg:col-span-6 lg:col-start-7 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                  <Sparkles size={12} />
                  <span>SIGNATURE 3D EXPERIENCE</span>
                </div>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  Style in{" "}
                  <span className="text-brand-pink block italic font-normal">Motion.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Scroll down to explore this tailored piece in continuous 3D space. Watch it move, rotate, transition colorways, and reveal its craft details.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/products/architectural-wool-blazer"
                    className="px-6 py-3.5 bg-brand-black hover:bg-brand-pink text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
                  >
                    <span>SHOP THIS PIECE</span>
                    <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </Link>

                  <span className="text-xs font-extrabold text-brand-black tabular-nums border-l border-brand-border pl-3">
                    {priceFormatted}
                  </span>
                </div>
              </div>
            )}

            {/* STAGE 2: Garment on Right, Text on Left */}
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
                  Rotating in full 360-degree space to reveal clean rear drape, articulated raglan sleeves, and natural shoulder contouring engineered for everyday comfort.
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

            {/* STAGE 3: Colorway Transitions */}
            {currentStage === 2 && (
              <div className="lg:col-span-6 lg:col-start-7 space-y-4 pointer-events-auto animate-in fade-in slide-in-from-right-4 duration-500 bg-white/80 lg:bg-transparent backdrop-blur-sm lg:backdrop-blur-none p-4 lg:p-0 rounded-sm">
                <span className="inline-block px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                  STAGE 03 • COLOR ARCHITECTURE
                </span>

                <h2 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                  Your Colour,{" "}
                  <span className="text-brand-pink block italic font-normal">Your Style.</span>
                </h2>

                <p className="text-xs sm:text-sm text-brand-muted leading-relaxed font-normal max-w-md">
                  Seamlessly shifting through Pink &amp; Lemon brand colorways. Click below or keep scrolling to preview each tint with coordinated background washes.
                </p>

                {/* Color Selector Pills */}
                <div className="flex items-center gap-2 pt-2">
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

            {/* STAGE 4: Macro Inspection / A Closer Look */}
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

                {/* Craftsmanship Highlights */}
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
                    href="/products/architectural-wool-blazer"
                    className="px-7 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group"
                  >
                    <span>SHOP THIS PIECE</span>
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

        {/* Bottom Banner & Commercial Guarantee */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4 sm:pb-6 w-full flex flex-col sm:flex-row items-center justify-between text-[11px] text-brand-muted border-t border-brand-border/60 pt-3 gap-2">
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
