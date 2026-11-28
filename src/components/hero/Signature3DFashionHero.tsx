"use client";

import React, { useRef, useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowRight, ArrowDown, Sparkles, Check, ChevronRight } from "lucide-react";
import { CommerceService } from "@/lib/commerce/commerce-service";
import { useMarketStore } from "@/lib/store/useMarketStore";
import {
  GARMENT_STAGES,
  getActiveStageIndex,
  GarmentStageConfig,
} from "@/lib/motion/motion-tokens";

// Lazy-load the 3D Canvas with immediate photographic fallback
const StyleInMotionCanvas = dynamic(
  () =>
    import("@/components/3d/StyleInMotionCanvas").then((mod) => mod.StyleInMotionCanvas),
  {
    ssr: false,
    loading: () => null,
  }
);

class ThreeErrorBoundary extends React.Component<
  { children: React.ReactNode; onError?: () => void; fallback?: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any) {
    console.warn("Three.js Canvas Render Error caught by boundary:", error);
    if (this.props.onError) this.props.onError();
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback || null;
    }
    return this.props.children;
  }
}

// Fallback campaign images matching each stage (100% verified apparel, zero shoes)
const STAGE_FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?auto=format&fit=crop&w=1200&q=85", // Tailored Women's Blazer Outfit
  "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=85", // Bespoke Men's Formal Suiting
  "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=1200&q=85", // Off-The-Shoulder Silk Evening Gown
  "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=1200&q=85", // Coordinated Knit Hoodie & Denim Streetwear
  "https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=1200&q=85", // Junior Polka-Dot Smock Playwear
];

export function Signature3DFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { currentRegion } = useMarketStore();

  const [scrollProgress, setScrollProgress] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [canvasReady, setCanvasReady] = useState(false);
  const [canvasFailed, setCanvasFailed] = useState(false);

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

  // Synchronized scroll tracking through the bounded multi-garment runway track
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

  // Active stage configuration resolver (0 to 4)
  const currentStageIndex = useMemo(
    () => getActiveStageIndex(scrollProgress),
    [scrollProgress]
  );
  const activeStage = GARMENT_STAGES[currentStageIndex];

  // Jump to specific stage on click
  const jumpToStage = useCallback((stageIdx: number) => {
    const targetProgress = stageIdx * 0.22 + 0.05;
    setScrollProgress(targetProgress);
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const containerHeight = containerRef.current.offsetHeight;
    const windowHeight = window.innerHeight;
    const totalScrollable = containerHeight - windowHeight;
    const targetScrollY = window.scrollY + rect.top + targetProgress * totalScrollable;
    window.scrollTo({ top: targetScrollY, behavior: "auto" });
  }, []);

  // Skip animation handler: jumps directly to the storefront content below the hero track
  const skipToStorefront = useCallback(() => {
    const el =
      document.getElementById("storefront-content") ||
      document.getElementById("shop-by-department");
    if (el) {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    } else if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const targetY = window.scrollY + rect.bottom;
      window.scrollTo({ top: targetY, behavior: "auto" });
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
              src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=2000&q=85"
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
                Thoughtfully tailored coats, relaxed blazers, silk evening gowns, and clean daily essentials. Explore Women, Men, and Kids fashion with immediate shopping access.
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

                <Link
                  href="/kids"
                  className="px-5 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle"
                >
                  <span>KIDS</span>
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
                  FEATURED RUNWAY PIECE
                </span>
                <h3 className="font-bold text-xs text-brand-black truncate">
                  Tailored Atelier Collection
                </h3>
                <span className="text-xs font-semibold text-brand-muted">
                  5 Configurable Runway Styles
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

  // STANDARD MULTI-GARMENT CINEMATIC FASHION HERO
  return (
    <section
      ref={containerRef}
      aria-label="Spring / Summer 2026 Multi-Garment Cinematic Fashion Runway"
      className="relative w-full h-[220vh] sm:h-[240vh] bg-white border-b border-brand-border overflow-x-clip"
    >
      {/* Sticky Fullscreen Runway Stage Beneath Navigation Header */}
      <div
        className={`sticky top-0 h-screen w-full overflow-hidden transition-colors duration-700 ease-out flex flex-col justify-between ${activeStage.bgWash}`}
      >
        {/* Subtle Background Architectural Typography Watermark */}
        <div className="absolute inset-0 flex items-center justify-center select-none pointer-events-none overflow-hidden z-0">
          <span className="font-serif text-[12vw] font-black tracking-tighter text-neutral-900/[0.015] uppercase whitespace-nowrap">
            {activeStage.headline} {activeStage.italicWord}
          </span>
        </div>

        {/* Top Runway Bar: 5 Stage Navigation Pills & Direct Shopping Shortcut */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 w-full flex items-center justify-between gap-3">
          {/* 5-Stage Interactive Runway Pills with 44px Hit Areas */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {GARMENT_STAGES.map((st, idx) => (
              <button
                key={st.id}
                onClick={() => jumpToStage(idx)}
                className={`min-h-[44px] text-xs font-bold tracking-wider px-3.5 py-2 uppercase transition-all border flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  currentStageIndex === idx
                    ? "bg-brand-black text-white border-brand-black shadow-subtle"
                    : "hidden sm:inline-flex bg-white/85 hover:bg-white text-neutral-700 hover:text-brand-black border-brand-border"
                }`}
                title={`Jump to ${st.subheadline}`}
                aria-label={`Jump to ${st.stageNumber} ${st.headline}`}
              >
                <span>{st.stageNumber} {st.headline.toUpperCase()}</span>
              </button>
            ))}
          </div>

          {/* Direct Shopping Shortcut Bypass Button (Path B) with 44px Hit Target */}
          <button
            onClick={skipToStorefront}
            className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 bg-white/90 hover:bg-brand-black hover:text-white text-brand-black text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-border hover:border-brand-black transition-all shadow-subtle focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
            aria-label="Skip Multi-Garment animation directly to store"
          >
            <span>SKIP TO SHOPPING</span>
            <ArrowDown size={14} />
          </button>
        </div>

        {/* Center/Left: Persistent 3D WebGL Canvas Layer with Matched Photographic Fallback */}
        <div className="absolute inset-0 z-10 pointer-events-none">
          {/* Photographic Fallback Poster (Co-located with 3D turntable; always present until 3D frames render) */}
          <div
            className={`absolute inset-0 flex items-center justify-center lg:justify-start lg:pl-[10%] xl:pl-[14%] transition-opacity duration-700 pointer-events-none ${
              canvasReady && !canvasFailed ? "opacity-0" : "opacity-100"
            }`}
          >
            <div className="relative max-h-[62vh] max-w-[85vw] sm:max-w-[50vw] lg:max-w-[40vw] flex items-center justify-center">
              <img
                key={activeStage.id}
                src={STAGE_FALLBACK_IMAGES[currentStageIndex]}
                alt={activeStage.subheadline}
                className="max-h-[58vh] w-auto object-contain drop-shadow-2xl select-none"
                loading="eager"
              />
            </div>
          </div>

          {!canvasFailed && (
            <ThreeErrorBoundary
              onError={() => {
                setCanvasFailed(true);
                setCanvasReady(false);
              }}
            >
              <StyleInMotionCanvas
                progress={scrollProgress}
                activeColorHex={activeStage.baseColorHex}
                isMobile={isMobile}
                isTablet={isTablet}
                onLoaded={() => {
                  setCanvasReady(true);
                  setCanvasFailed(false);
                }}
                onError={() => {
                  setCanvasFailed(true);
                  setCanvasReady(false);
                }}
              />
            </ThreeErrorBoundary>
          )}
        </div>

        {/* Foreground Synchronized Editorial Content & Direct Shopping Actions */}
        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 w-full pointer-events-none flex-1 flex flex-col justify-end lg:justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[380px] sm:min-h-[420px]">
            {/* Right-Hand Spatial Zoning: Garment is on the Left, Editorial is permanently on the Right */}
            <div className="space-y-4 pointer-events-auto animate-in fade-in duration-500 lg:col-span-6 lg:col-start-7 pt-32 sm:pt-0">
              {/* Category / Campaign Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-pink text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle">
                <Sparkles size={12} />
                <span>SPRING / SUMMER 2026 COLLECTION</span>
              </div>

              {/* Synchronized Headline */}
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-black tracking-tight leading-[1.08]">
                {activeStage.headline}{" "}
                <span className="text-brand-pink block italic font-normal">
                  {activeStage.italicWord}
                </span>
              </h1>

              {/* Subheadline and Storytelling Copy */}
              <p className="text-xs sm:text-sm font-bold text-brand-black uppercase tracking-wider">
                {activeStage.subheadline}
              </p>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed font-normal max-w-lg">
                {activeStage.description}
              </p>

              {/* Primary Direct Shopping Actions for Current Garment with 44-48px Targets */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={activeStage.ctaHref}
                  className="min-h-[48px] px-6 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center gap-2 group focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                >
                  <span>{activeStage.ctaText}</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </Link>

                {/* Additional department buttons on Stage 5 (Style for Everyone) */}
                {currentStageIndex === 4 ? (
                  <>
                    <Link
                      href="/women"
                      className="min-h-[48px] px-4 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                    >
                      <span>WOMEN</span>
                    </Link>
                    <Link
                      href="/men"
                      className="min-h-[48px] px-4 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                    >
                      <span>MEN</span>
                    </Link>
                    <Link
                      href="/kids"
                      className="min-h-[48px] px-4 py-3.5 bg-brand-lemon hover:bg-brand-black hover:text-white border border-brand-lemon text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                    >
                      <span>KIDS</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/shop"
                      className="min-h-[48px] px-5 py-3.5 bg-white hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-xs font-bold uppercase tracking-widest transition-all shadow-subtle flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                    >
                      <span>ALL COLLECTIONS</span>
                    </Link>
                  </>
                )}

                <button
                  onClick={skipToStorefront}
                  className="min-h-[48px] min-w-[48px] p-3.5 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white transition-colors border border-brand-lemon hover:border-brand-pink shadow-subtle flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                  aria-label="Scroll directly down to catalogue"
                >
                  <ArrowDown size={15} />
                </button>
              </div>

              {/* Floating Featured Garment Metadata Card */}
              <div className="pt-2 max-w-sm">
                <div className="p-3 bg-white/90 backdrop-blur-sm border border-brand-border shadow-subtle flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-brand-pink uppercase tracking-widest block">
                      STAGE {activeStage.stageNumber} • FEATURED PIECE
                    </span>
                    <h3 className="font-bold text-xs text-brand-black truncate">
                      {activeStage.subheadline}
                    </h3>
                    <span className="text-[11px] text-brand-muted block truncate">
                      Pink &amp; Lemon SS26 Atelier
                    </span>
                  </div>
                  <span className="text-xs font-extrabold text-brand-black tabular-nums border-l border-brand-border pl-3 shrink-0">
                    {priceFormatted}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Interactive Runway Strip: Garment Switcher & Natural Scroll Notice */}
        <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 sm:pb-6 w-full flex flex-col sm:flex-row items-center justify-between text-[11px] text-brand-muted border-t border-brand-border/60 pt-3 gap-2">
          {/* Stage Navigator Quick Switcher with 44px Hit Targets */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span className="text-[10px] font-bold text-brand-black uppercase tracking-wider mr-1">
              RUNWAY LOOKS:
            </span>
            {[
              { idx: 0, label: "Blazers" },
              { idx: 1, label: "Formalwear" },
              { idx: 2, label: "Party Dresses" },
              { idx: 3, label: "Streetwear" },
              { idx: 4, label: "Kids" },
            ].map((look) => (
              <button
                key={look.idx}
                onClick={() => jumpToStage(look.idx)}
                className={`min-h-[44px] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all border flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  currentStageIndex === look.idx
                    ? "bg-brand-pink text-white border-brand-pink font-bold shadow-subtle"
                    : "bg-white/80 hover:bg-white text-brand-muted hover:text-brand-black border-brand-border"
                }`}
                aria-label={`View ${look.label} runway look`}
              >
                {look.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-[10px] uppercase font-semibold tracking-wider">
            <span>Scroll drives multi-garment transformations</span>
            <span>•</span>
            <span className="text-brand-pink font-bold">100% Natural Browser Velocity</span>
          </div>
        </div>
      </div>
    </section>
  );
}
