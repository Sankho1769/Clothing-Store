"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles, Star, Cloud } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";

function resolveCampaignFallbackSrc(primarySrc: string, fallbackExt: "png" | "jpg"): string {
  return primarySrc.endsWith(".webp")
    ? `${primarySrc.slice(0, -5)}.${fallbackExt}`
    : primarySrc;
}

interface ResilientHeroImageProps {
  primarySrc: string;
  fallbackSrc: string;
  alt: string;
  className: string;
  loading?: "eager" | "lazy";
  decoding?: "sync" | "async" | "auto";
  fetchPriority?: "high" | "low" | "auto";
  role?: "presentation";
  stageId: string;
  assetKind: "model" | "environment";
  onBrokenChange?: (isBroken: boolean) => void;
}

type AssetLoadPhase = "primary" | "retry" | "fallback" | "broken";

function ResilientHeroImage({
  primarySrc,
  fallbackSrc,
  alt,
  className,
  loading = "eager",
  decoding = "async",
  fetchPriority = "auto",
  role,
  stageId,
  assetKind,
  onBrokenChange,
}: ResilientHeroImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const handledFailedSrcsRef = useRef<Set<string>>(new Set());
  const [loadState, setLoadState] = useState<{ phase: AssetLoadPhase; retryCount: number }>({
    phase: "primary",
    retryCount: 0,
  });

  const activeSrc =
    loadState.phase === "primary"
      ? primarySrc
      : loadState.phase === "retry"
      ? `${primarySrc}?retry=${loadState.retryCount}`
      : fallbackSrc;

  const advanceRecovery = useCallback(
    (failedSrc: string) => {
      if (!failedSrc || handledFailedSrcsRef.current.has(failedSrc)) {
        return;
      }
      handledFailedSrcsRef.current.add(failedSrc);

      setLoadState((prev) => {
        if (prev.phase === "primary") {
          console.warn(
            `[zequee-hero] Transient error loading ${assetKind} "${primarySrc}" (${stageId}); retrying.`
          );
          return { phase: "retry", retryCount: prev.retryCount + 1 };
        }
        if (prev.phase === "retry" && fallbackSrc && fallbackSrc !== primarySrc) {
          console.warn(
            `[zequee-hero] Switching ${assetKind} "${stageId}" to fallback "${fallbackSrc}".`
          );
          return { phase: "fallback", retryCount: prev.retryCount };
        }
        console.error(
          `[zequee-hero] Unrecoverable ${assetKind} load failure for stage "${stageId}": primary="${primarySrc}", fallback="${fallbackSrc}".`
        );
        return { phase: "broken", retryCount: prev.retryCount };
      });
    },
    [assetKind, fallbackSrc, primarySrc, stageId]
  );

  useEffect(() => {
    onBrokenChange?.(loadState.phase === "broken");
    if (loadState.phase === "broken") {
      const handleOnline = () => {
        handledFailedSrcsRef.current.clear();
        setLoadState((prev) => ({ phase: "primary", retryCount: prev.retryCount + 1 }));
      };
      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }

    // Recover from SSR pre-hydration image errors whose native error event fired before React attached onError
    const el = imgRef.current;
    if (
      el &&
      el.complete &&
      el.naturalWidth === 0 &&
      el.getAttribute("src") === activeSrc &&
      !handledFailedSrcsRef.current.has(activeSrc)
    ) {
      const t = window.setTimeout(() => advanceRecovery(activeSrc), 0);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState.phase, loadState.retryCount, activeSrc, advanceRecovery]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
      onBrokenChange?.(false);
    } else {
      advanceRecovery(activeSrc);
    }
  };

  if (loadState.phase === "broken") {
    return null;
  }

  return (
    <img
      ref={imgRef}
      src={activeSrc}
      alt={alt}
      role={role}
      className={className}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      data-hero-stage={stageId}
      data-hero-kind={assetKind}
      onLoad={handleLoad}
      onError={(e) => advanceRecovery(e.currentTarget.getAttribute("src") || activeSrc)}
    />
  );
}

export interface CinematicCampaign {
  id: string;
  stageNumber: string; // "01" ... "07"
  collectionBadge: string; // "THE EVENING EDIT • 01 OF 07", etc.
  categoryLabel: string;
  tabLabel: string;
  name: string;
  headline: string;
  supportingStatement: string;
  description: string;
  modelPosition: "left" | "right";
  imageSrc: string;
  imageAlt: string;
  envImage: string;
  envOverlay: string;
  ctaText: string;
  ctaHref: string;
  theme: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

export const SEVEN_CAMPAIGNS: CinematicCampaign[] = [
  {
    id: "partywear",
    stageNumber: "01",
    collectionBadge: "THE EVENING EDIT • 01 OF 07",
    categoryLabel: "WOMEN'S PARTYWEAR",
    tabLabel: "Partywear",
    name: "The Evening Atelier",
    headline: "Own the Night.",
    supportingStatement: "Sculptural draping and opulent luster designed for unforgettable evenings.",
    description: "Mulberry wine crepe with fluid cascading ruffles, pleated bodice, and hand-set crystal brooch embellishment.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-01-partywear.webp",
    imageAlt: "Women's Partywear Mulberry Silk Evening Gown",
    envImage: "/campaigns/environments/env-01-partywear.webp",
    envOverlay: "bg-gradient-to-t from-[#14020a]/35 via-black/10 to-[#0c0106]/20",
    ctaText: "Shop Partywear",
    ctaHref: "/shop?category=dresses&department=women",
    theme: "Disco and evening theme",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    id: "mens-formal",
    stageNumber: "02",
    collectionBadge: "MEN'S TAILORING • 02 OF 07",
    categoryLabel: "MEN'S FORMALWEAR",
    tabLabel: "Formalwear",
    name: "The Sartorial Lounge",
    headline: "Dress to Impress.",
    supportingStatement: "Three-piece formal suiting crafted with bespoke proportions.",
    description: "Rich burgundy tuxedo with contrasting black satin shawl lapels, double-breasted vest, tailored slim trousers, and gold pocket watch chain.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-02-formalwear.webp",
    imageAlt: "Men's Formalwear Burgundy Three-Piece Tuxedo",
    envImage: "/campaigns/environments/env-02-formalwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060b14]/35 via-black/10 to-[#02050e]/20",
    ctaText: "Shop Formalwear",
    ctaHref: "/shop?category=tailoring&department=men",
    theme: "Sophisticated evening lounge",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
  },
  {
    id: "activewear",
    stageNumber: "03",
    collectionBadge: "THE ACTIVE EDIT • 03 OF 07",
    categoryLabel: "WOMEN'S ACTIVEWEAR",
    tabLabel: "Activewear",
    name: "The Movement Studio",
    headline: "Move Your Way.",
    supportingStatement: "Streamlined activewear silhouettes for dynamic everyday movement.",
    description: "Contoured track jacket and high-rise athletic leggings with signature neon pink and lemon aerodynamic piping.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-03-activewear.webp",
    imageAlt: "Women's Activewear Athletic Set Model",
    envImage: "/campaigns/environments/env-03-activewear.webp",
    envOverlay: "bg-gradient-to-t from-[#0a101f]/30 via-black/10 to-[#070b16]/20",
    ctaText: "Shop Activewear",
    ctaHref: "/shop?category=outerwear&department=women",
    theme: "Modern fitness studio",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    id: "streetwear",
    stageNumber: "04",
    collectionBadge: "THE STREETWEAR EDIT • 04 OF 07",
    categoryLabel: "MEN'S STREETWEAR",
    tabLabel: "Streetwear",
    name: "Urban Contemporary",
    headline: "Style Without Rules.",
    supportingStatement: "Relaxed urban silhouettes infused with minimalist utilitarian details.",
    description: "Matte black overshirt with contrast lemon collar insert, relaxed cargo trousers with bellows pockets, and clean court sneakers.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-04-streetwear.webp",
    imageAlt: "Men's Streetwear Cargo Outfit Model",
    envImage: "/campaigns/environments/env-04-streetwear.webp",
    envOverlay: "bg-gradient-to-t from-[#08080a]/35 via-black/10 to-[#050506]/20",
    ctaText: "Shop Streetwear",
    ctaHref: "/shop?category=outerwear&department=men",
    theme: "Contemporary urban street",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
  },
  {
    id: "womens-formal",
    stageNumber: "05",
    collectionBadge: "WOMEN'S TAILORING • 05 OF 07",
    categoryLabel: "WOMEN'S FORMALWEAR",
    tabLabel: "Blazers",
    name: "The Executive Suite",
    headline: "Confidence in Style.",
    supportingStatement: "Sharp atelier tailoring and commanding proportions for contemporary wardrobes.",
    description: "Rich plum tailored blazer and belted high-waist trousers, paired with an ivory silk shirt and structured tote.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-05-womens-formal.webp",
    imageAlt: "Women's Formalwear Plum Blazer Pantsuit Model",
    envImage: "/campaigns/environments/env-05-womens-formal.webp",
    envOverlay: "bg-gradient-to-t from-[#0d0517]/35 via-black/10 to-[#07020d]/20",
    ctaText: "Shop Tailoring",
    ctaHref: "/shop?category=tailoring&department=women",
    theme: "Refined architectural executive office",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
  },
  {
    id: "winterwear",
    stageNumber: "06",
    collectionBadge: "THE WINTER EDIT • 06 OF 07",
    categoryLabel: "WINTERWEAR",
    tabLabel: "Winterwear",
    name: "The Alpine Edit",
    headline: "Embrace the Season.",
    supportingStatement: "Cold-weather layering with tactile warmth and sumptuous textures.",
    description: "Deep burgundy hooded parka with plush faux-fur trim, cable-knit turtleneck, plaid wool scarf, and rugged boots.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-06-winterwear.webp",
    imageAlt: "Winterwear Hooded Parka Model",
    envImage: "/campaigns/environments/env-06-winterwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060e1d]/30 via-black/10 to-[#040812]/20",
    ctaText: "Shop Winterwear",
    ctaHref: "/shop?category=outerwear",
    theme: "Atmospheric alpine winter landscape",
    accentColor: "#38BDF8",
    badgeBg: "bg-sky-500",
    badgeText: "text-white",
  },
  {
    id: "kids-fashion",
    stageNumber: "07",
    collectionBadge: "THE KIDS EDIT • 07 OF 07",
    categoryLabel: "THE KIDS EDIT",
    tabLabel: "Kids",
    name: "The Kids Edit",
    headline: "Little Explorers. Big Style.",
    supportingStatement: "Big adventures begin with little moments.",
    description: "Coordinated winter puffer jackets, playful knit beanies, and wool-blend skirts for everyday freedom.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-07-kids.webp",
    imageAlt: "The Kids Edit Coordinated Navy and Yellow Winter Outfits",
    envImage: "/campaigns/environments/env-07-kids.webp",
    envOverlay: "bg-gradient-to-t from-[#0b1329]/25 via-transparent to-[#0f172a]/15",
    ctaText: "Shop Kids",
    ctaHref: "/kids",
    theme: "Modern playful adventure playground",
    accentColor: "#FFE51A",
    badgeBg: "bg-[#1E3A8A]",
    badgeText: "text-[#FFE51A]",
  },
];

export function CinematicFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [brokenModels, setBrokenModels] = useState<Record<string, boolean>>({});
  const preloadedUrlsRef = useRef<Set<string>>(new Set());
  const { currentRegion } = useMarketStore();

  const handleModelBrokenChange = useCallback((stageId: string, isBroken: boolean) => {
    setBrokenModels((prev) => {
      if (Boolean(prev[stageId]) === isBroken) return prev;
      return { ...prev, [stageId]: isBroken };
    });
  }, []);

  // Screen width observer for calibrated responsive movement
  useEffect(() => {
    const updateSize = () => setIsMobile(window.innerWidth < 768);
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Prioritized, deduplicated campaign asset preloading (avoids 28-request mount burst
  // while keeping current +/-2 upcoming and reverse-scroll stages pre-decoded)
  useEffect(() => {
    const preloadAsset = (url: string, priority: "high" | "low") => {
      if (!url || preloadedUrlsRef.current.has(url)) return;
      preloadedUrlsRef.current.add(url);
      const img = new window.Image();
      img.decoding = "async";
      (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = priority;
      img.onerror = () => {
        // Allow retry if preloading failed transiently before the user scrolled here
        preloadedUrlsRef.current.delete(url);
      };
      img.src = url;
      img.decode?.().catch(() => {});
    };

    const nearIndices = [
      activeStageIndex,
      activeStageIndex + 1,
      activeStageIndex - 1,
      activeStageIndex + 2,
    ].filter((i) => i >= 0 && i < SEVEN_CAMPAIGNS.length);

    nearIndices.forEach((i, order) => {
      const c = SEVEN_CAMPAIGNS[i];
      const priority = order === 0 ? "high" : "low";
      preloadAsset(c.imageSrc, priority);
      preloadAsset(c.envImage, priority);
    });

    const idleTimer = window.setTimeout(() => {
      SEVEN_CAMPAIGNS.forEach((c) => {
        preloadAsset(c.imageSrc, "low");
        preloadAsset(c.envImage, "low");
      });
    }, 220);

    return () => window.clearTimeout(idleTimer);
  }, [activeStageIndex]);

  // Listen for reduced motion preference
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Authoritative scroll-controlled progression across 7 campaigns
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  // Active Stage Index updates precisely at transition midpoints (u = 0.50)
  // Guarded to eliminate per-frame state re-renders (only updates when index changes)
  // T0 mid: 0.1130 | T1 mid: 0.2660 | T2 mid: 0.4200 | T3 mid: 0.5730 | T4 mid: 0.7260 | T5 mid: 0.8800
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    let nextIdx = 0;
    if (p < 0.1130) nextIdx = 0;
    else if (p < 0.2660) nextIdx = 1;
    else if (p < 0.4200) nextIdx = 2;
    else if (p < 0.5730) nextIdx = 3;
    else if (p < 0.7260) nextIdx = 4;
    else if (p < 0.8800) nextIdx = 5;
    else nextIdx = 6;
    setActiveStageIndex((prev) => (prev !== nextIdx ? nextIdx : prev));
  });

  // =========================================================================
  // STRICT 7-PHASE CHOREOGRAPHY ENGINE (PHASES A THROUGH G)
  // =========================================================================
  // Transitions (W = 0.0800 per transition):
  // T0: [0.0730, 0.1530], mid = 0.1130 (Partywear L -> Formalwear R)
  // T1: [0.2260, 0.3060], mid = 0.2660 (Formalwear R -> Activewear L)
  // T2: [0.3800, 0.4600], mid = 0.4200 (Activewear L -> Streetwear R)
  // T3: [0.5330, 0.6130], mid = 0.5730 (Streetwear R -> Womens Formal L)
  // T4: [0.6860, 0.7660], mid = 0.7260 (Womens Formal L -> Winterwear R)
  // T5: [0.8400, 0.9200], mid = 0.8800 (Winterwear R -> The Kids Edit L)
  //
  // Generous Resting Plateaus:
  // P0 (Partywear):     [0.0000, 0.0730]
  // P1 (Formalwear):    [0.1530, 0.2260]
  // P2 (Activewear):    [0.3060, 0.3800]
  // P3 (Streetwear):    [0.4600, 0.5330]
  // P4 (Womens Formal): [0.6130, 0.6860]
  // P5 (Winterwear):    [0.7660, 0.8400] -> 7.4% resting plateau, fully visible & interactive!
  // P6 (The Kids Edit): [0.9200, 1.0000] -> 8.0% resting plateau, fully visible & interactive!
  // =========================================================================

  // 1. FOREGROUND CONTENT OPACITIES & TRANSLATIONS (Strict Exit Phase A 0-15% & Reveal Phase G 90-100%)
  const textOp0 = useTransform(scrollYProgress, [0.0000, 0.0730, 0.0850], [1, 1, 0]);
  const textOp1 = useTransform(scrollYProgress, [0.1450, 0.1530, 0.2260, 0.2380], [0, 1, 1, 0]);
  const textOp2 = useTransform(scrollYProgress, [0.2980, 0.3060, 0.3800, 0.3920], [0, 1, 1, 0]);
  const textOp3 = useTransform(scrollYProgress, [0.4520, 0.4600, 0.5330, 0.5450], [0, 1, 1, 0]);
  const textOp4 = useTransform(scrollYProgress, [0.6050, 0.6130, 0.6860, 0.6980], [0, 1, 1, 0]);
  const textOp5 = useTransform(scrollYProgress, [0.7580, 0.7660, 0.8400, 0.8520], [0, 1, 1, 0]);
  const textOp6 = useTransform(scrollYProgress, [0.9120, 0.9200, 1.0000], [0, 1, 1]);
  const textOpacities = [textOp0, textOp1, textOp2, textOp3, textOp4, textOp5, textOp6];

  const textY0 = useTransform(scrollYProgress, [0.0000, 0.0730, 0.0850], [0, 0, -20]);
  const textY1 = useTransform(scrollYProgress, [0.1450, 0.1530, 0.2260, 0.2380], [20, 0, 0, -20]);
  const textY2 = useTransform(scrollYProgress, [0.2980, 0.3060, 0.3800, 0.3920], [20, 0, 0, -20]);
  const textY3 = useTransform(scrollYProgress, [0.4520, 0.4600, 0.5330, 0.5450], [20, 0, 0, -20]);
  const textY4 = useTransform(scrollYProgress, [0.6050, 0.6130, 0.6860, 0.6980], [20, 0, 0, -20]);
  const textY5 = useTransform(scrollYProgress, [0.7580, 0.7660, 0.8400, 0.8520], [20, 0, 0, -20]);
  const textY6 = useTransform(scrollYProgress, [0.9120, 0.9200, 1.0000], [20, 0, 0]);
  const textYTransforms = [textY0, textY1, textY2, textY3, textY4, textY5, textY6];

  // 2. MODEL OPACITIES (Central Transition Hand-off at u = 0.50 with Smooth Matched Crossfade)
  const mOp0 = useTransform(scrollYProgress, [0.0000, 0.1070, 0.1190], [1, 1, 0]);
  const mOp1 = useTransform(scrollYProgress, [0.1070, 0.1190, 0.2600, 0.2720], [0, 1, 1, 0]);
  const mOp2 = useTransform(scrollYProgress, [0.2600, 0.2720, 0.4140, 0.4260], [0, 1, 1, 0]);
  const mOp3 = useTransform(scrollYProgress, [0.4140, 0.4260, 0.5670, 0.5790], [0, 1, 1, 0]);
  const mOp4 = useTransform(scrollYProgress, [0.5670, 0.5790, 0.7200, 0.7320], [0, 1, 1, 0]);
  const mOp5 = useTransform(scrollYProgress, [0.7200, 0.7320, 0.8740, 0.8860], [0, 1, 1, 0]);
  const mOp6 = useTransform(scrollYProgress, [0.8740, 0.8860, 1.0000], [0, 1, 1]);
  const modelOpacities = [mOp0, mOp1, mOp2, mOp3, mOp4, mOp5, mOp6];

  // 3. MODEL LATERAL X TRANSLATION (Anticipation -> Move to Centre -> Move to Opposite Flank -> Settle)
  const xL = isMobile ? "0vw" : "-26vw";
  const xLAntic = isMobile ? "0vw" : "-28.5vw";
  const xR = isMobile ? "0vw" : "26vw";
  const xRAntic = isMobile ? "0vw" : "28.5vw";
  const xC = "0vw";

  const mX0 = useTransform(
    scrollYProgress,
    [0.0000, 0.0730, 0.0850, 0.0970, 0.1130],
    [xL, xL, xL, xLAntic, xC]
  );
  const mX1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1370, 0.1450, 0.2260, 0.2380, 0.2500, 0.2660],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2900, 0.2980, 0.3800, 0.3920, 0.4040, 0.4200],
    [xC, xL, xL, xL, xL, xLAntic, xC]
  );
  const mX3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4440, 0.4520, 0.5330, 0.5450, 0.5570, 0.5730],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5970, 0.6050, 0.6860, 0.6980, 0.7100, 0.7260],
    [xC, xL, xL, xL, xL, xLAntic, xC]
  );
  const mX5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7500, 0.7580, 0.8400, 0.8520, 0.8640, 0.8800],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX6 = useTransform(
    scrollYProgress,
    [0.8800, 0.9040, 0.9120, 1.0000],
    [xC, xL, xL, xL]
  );
  const modelXTransforms = [mX0, mX1, mX2, mX3, mX4, mX5, mX6];

  // 4. MODEL ROTATE-Y PERSPECTIVE SPIN (Dynamic 42deg Spin for Clearly Visible Runway Rotation)
  const mRot0 = useTransform(
    scrollYProgress,
    [0.0000, 0.0730, 0.0850, 0.0970, 0.1130],
    [0, 0, 0, 6, -42]
  );
  const mRot1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1370, 0.1450, 0.2260, 0.2380, 0.2500, 0.2660],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2900, 0.2980, 0.3800, 0.3920, 0.4040, 0.4200],
    [-42, 0, 0, 0, 0, 6, -42]
  );
  const mRot3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4440, 0.4520, 0.5330, 0.5450, 0.5570, 0.5730],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5970, 0.6050, 0.6860, 0.6980, 0.7100, 0.7260],
    [-42, 0, 0, 0, 0, 6, -42]
  );
  const mRot5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7500, 0.7580, 0.8400, 0.8520, 0.8640, 0.8800],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot6 = useTransform(
    scrollYProgress,
    [0.8800, 0.9040, 0.9120, 1.0000],
    [-42, 0, 0, 0]
  );
  const modelRotTransforms = [mRot0, mRot1, mRot2, mRot3, mRot4, mRot5, mRot6];

  // 4.5. MODEL ROTATE-Z BANKING (Kinetic 3D Banking into Runway Travel Path)
  const mZ0 = useTransform(scrollYProgress, [0.0000, 0.0850, 0.0970, 0.1130], [0, 0, 1.5, -2.8]);
  const mZ1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1370, 0.2380, 0.2500, 0.2660],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2900, 0.3920, 0.4040, 0.4200],
    [-2.8, 0, 0, 1.5, -2.8]
  );
  const mZ3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4440, 0.5450, 0.5570, 0.5730],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5970, 0.6980, 0.7100, 0.7260],
    [-2.8, 0, 0, 1.5, -2.8]
  );
  const mZ5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7500, 0.8520, 0.8640, 0.8800],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ6 = useTransform(scrollYProgress, [0.8800, 0.9040, 1.0000], [-2.8, 0, 0]);
  const modelZBankTransforms = [mZ0, mZ1, mZ2, mZ3, mZ4, mZ5, mZ6];

  // 5. MODEL VERTICAL ARC PATH (Kinetic Arc Path during center travel: Y = -28px lift)
  const mY0 = useTransform(
    scrollYProgress,
    [0.0000, 0.0730, 0.0970, 0.1050, 0.1130],
    [0, 0, 0, -28, -28]
  );
  const mY1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1210, 0.1370, 0.1450, 0.2260, 0.2500, 0.2580, 0.2660],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2740, 0.2900, 0.2980, 0.3800, 0.4040, 0.4120, 0.4200],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4280, 0.4440, 0.4520, 0.5330, 0.5570, 0.5650, 0.5730],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5810, 0.5970, 0.6050, 0.6860, 0.7100, 0.7180, 0.7260],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7340, 0.7500, 0.7580, 0.8400, 0.8640, 0.8720, 0.8800],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY6 = useTransform(
    scrollYProgress,
    [0.8800, 0.8880, 0.9040, 0.9120, 1.0000],
    [-28, -28, 0, 0, 0]
  );
  const modelYArcTransforms = [mY0, mY1, mY2, mY3, mY4, mY5, mY6];

  // 6. MODEL SCALE (True Volume Preservation: 1.0 -> 0.96 at 42deg profile)
  const mScale0 = useTransform(scrollYProgress, [0.0000, 0.0730, 0.0970, 0.1130], [1, 1, 0.99, 0.96]);
  const mScale1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1370, 0.2260, 0.2500, 0.2660],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2900, 0.3800, 0.4040, 0.4200],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4440, 0.5330, 0.5570, 0.5730],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5970, 0.6860, 0.7100, 0.7260],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7500, 0.8400, 0.8640, 0.8800],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale6 = useTransform(scrollYProgress, [0.8800, 0.9040, 1.0000], [0.96, 1.0, 1.0]);
  const modelScaleTransforms = [mScale0, mScale1, mScale2, mScale3, mScale4, mScale5, mScale6];

  // 6.5. REFINED SUBTLE TRANSITIONAL SHUTTER (Crisp 1px Shutter - Eliminates Excessive Blur)
  const mBlur0 = useTransform(scrollYProgress, [0.0000, 0.1030, 0.1130], ["blur(0px)", "blur(0px)", "blur(1px)"]);
  const mBlur1 = useTransform(
    scrollYProgress,
    [0.1130, 0.1230, 0.2560, 0.2660],
    ["blur(1px)", "blur(0px)", "blur(0px)", "blur(1px)"]
  );
  const mBlur2 = useTransform(
    scrollYProgress,
    [0.2660, 0.2760, 0.4100, 0.4200],
    ["blur(1px)", "blur(0px)", "blur(0px)", "blur(1px)"]
  );
  const mBlur3 = useTransform(
    scrollYProgress,
    [0.4200, 0.4300, 0.5630, 0.5730],
    ["blur(1px)", "blur(0px)", "blur(0px)", "blur(1px)"]
  );
  const mBlur4 = useTransform(
    scrollYProgress,
    [0.5730, 0.5830, 0.7160, 0.7260],
    ["blur(1px)", "blur(0px)", "blur(0px)", "blur(1px)"]
  );
  const mBlur5 = useTransform(
    scrollYProgress,
    [0.7260, 0.7360, 0.8700, 0.8800],
    ["blur(1px)", "blur(0px)", "blur(0px)", "blur(1px)"]
  );
  const mBlur6 = useTransform(scrollYProgress, [0.8800, 0.8900, 1.0000], ["blur(1px)", "blur(0px)", "blur(0px)"]);
  const modelBlurTransforms = [mBlur0, mBlur1, mBlur2, mBlur3, mBlur4, mBlur5, mBlur6];

  // 7. BACKGROUND ENVIRONMENT OPACITIES (Synchronized Crossfades at Phase D Central Hand-off)
  const envOp0 = useTransform(scrollYProgress, [0.0000, 0.1030, 0.1230], [1, 1, 0]);
  const envOp1 = useTransform(scrollYProgress, [0.1030, 0.1230, 0.2560, 0.2760], [0, 1, 1, 0]);
  const envOp2 = useTransform(scrollYProgress, [0.2560, 0.2760, 0.4100, 0.4300], [0, 1, 1, 0]);
  const envOp3 = useTransform(scrollYProgress, [0.4100, 0.4300, 0.5630, 0.5830], [0, 1, 1, 0]);
  const envOp4 = useTransform(scrollYProgress, [0.5630, 0.5830, 0.7160, 0.7360], [0, 1, 1, 0]);
  const envOp5 = useTransform(scrollYProgress, [0.7160, 0.7360, 0.8700, 0.8900], [0, 1, 1, 0]);
  const envOp6 = useTransform(scrollYProgress, [0.8700, 0.8900, 1.0000], [0, 1, 1]);
  const envOpacities = [envOp0, envOp1, envOp2, envOp3, envOp4, envOp5, envOp6];

  // Parallax subtle camera drift for background environments
  const envParallax = useTransform(scrollYProgress, [0, 1], ["0%", "-6%"]);

  // Winterwear drifting snow opacity
  const winterSnowOpacity = useTransform(scrollYProgress, [0.74, 0.77, 0.83, 0.86], [0, 1, 1, 0]);

  // Consolidate Shopping Bypass Control (Accounts for Sticky Header Height & Lenis Smooth Navigation)
  const skipToStorefront = () => {
    const target =
      document.getElementById("shop-by-department") ||
      document.getElementById("storefront-content");
    if (target) {
      if (typeof window !== "undefined" && (window as any).__lenis) {
        (window as any).__lenis.scrollTo(target, { offset: -80 });
      } else {
        const headerOffset = 80;
        const elementPosition = target.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.scrollY - headerOffset;
        window.scrollTo({
          top: offsetPosition,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }
    }
  };

  const activeStage = SEVEN_CAMPAIGNS[activeStageIndex];

  // =========================================================================
  // ACCESSIBLE FALLBACK FOR PREFERS-REDUCED-MOTION (No Redundant Tabs)
  // =========================================================================
  if (prefersReducedMotion) {
    return (
      <section
        aria-label="Spring / Summer 2026 Seven-Stage Cinematic Fashion Runway"
        className="relative w-full bg-neutral-950 border-b border-brand-border overflow-hidden"
      >
        <div className="relative w-full min-h-[680px] flex flex-col justify-between">
          <div className="relative flex-1 w-full min-h-[600px] flex items-center overflow-hidden">
            <div className="absolute inset-0 z-0">
              <ResilientHeroImage
                key={`rm-env-${activeStage.id}`}
                primarySrc={activeStage.envImage}
                fallbackSrc={resolveCampaignFallbackSrc(activeStage.envImage, "jpg")}
                alt=""
                role="presentation"
                stageId={activeStage.id}
                assetKind="environment"
                className="w-full h-full object-cover object-center filter brightness-[0.78] contrast-[1.03]"
                loading="eager"
                decoding="async"
                fetchPriority="high"
              />
              <div className={`absolute inset-0 ${activeStage.envOverlay}`} />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div
                className={`lg:col-span-6 flex justify-center items-end h-[75vh] max-h-[660px] ${
                  activeStage.modelPosition === "left"
                    ? "order-1"
                    : "order-2 lg:col-start-7"
                }`}
              >
                <div className="relative flex flex-col items-center justify-end h-full">
                  {!brokenModels[activeStage.id] && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-6 bg-black/60 blur-md rounded-[100%] pointer-events-none" />
                  )}
                  <ResilientHeroImage
                    key={`rm-model-${activeStage.id}`}
                    primarySrc={activeStage.imageSrc}
                    fallbackSrc={resolveCampaignFallbackSrc(activeStage.imageSrc, "png")}
                    alt={activeStage.imageAlt}
                    stageId={activeStage.id}
                    assetKind="model"
                    className="relative z-10 h-full w-auto max-h-[640px] object-contain object-bottom drop-shadow-[0_20px_35px_rgba(0,0,0,0.6)]"
                    loading="eager"
                    decoding="sync"
                    fetchPriority="high"
                    onBrokenChange={(isBroken) => handleModelBrokenChange(activeStage.id, isBroken)}
                  />
                </div>
              </div>

              <div
                className={`space-y-4 self-center lg:col-span-6 ${
                  activeStage.modelPosition === "left"
                    ? "order-2 lg:col-start-7"
                    : "order-1"
                }`}
              >
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 ${activeStage.badgeBg} ${activeStage.badgeText} text-xs font-bold tracking-widest uppercase shadow-subtle`}
                >
                  <Sparkles size={12} />
                  <span>{activeStage.collectionBadge}</span>
                </div>
                <h1
                  className={`font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight ${
                    activeStage.id === "kids-fashion"
                      ? "text-slate-950 font-black"
                      : "text-white"
                  }`}
                >
                  {activeStage.headline}
                </h1>
                <p
                  className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                    activeStage.id === "kids-fashion"
                      ? "text-[#1E3A8A]"
                      : "text-white/90"
                  }`}
                >
                  {activeStage.supportingStatement}
                </p>
                <p
                  className={`text-sm leading-relaxed max-w-lg ${
                    activeStage.id === "kids-fashion"
                      ? "text-slate-700 font-medium"
                      : "text-neutral-300"
                  }`}
                >
                  {activeStage.description}
                </p>
                <div className="pt-2 flex items-center gap-4">
                  <Link
                    href={activeStage.ctaHref}
                    className={`min-h-[48px] px-8 py-3.5 ${
                      activeStage.id === "kids-fashion"
                        ? "bg-[#1E3A8A] hover:bg-brand-pink text-white"
                        : "bg-brand-pink hover:bg-brand-black text-white"
                    } text-xs font-bold uppercase tracking-widest transition-all shadow-subtle inline-flex items-center gap-2`}
                  >
                    <span>{activeStage.ctaText}</span>
                    <ArrowRight size={15} />
                  </Link>
                  <button
                    onClick={skipToStorefront}
                    className="text-xs font-bold text-brand-lemon hover:text-white uppercase tracking-wider underline underline-offset-2"
                  >
                    Skip to Store ↓
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // STANDARD CONTINUOUS CINEMATIC FASHION RUNWAY (NO REDUNDANT TABS)
  // =========================================================================
  return (
    <section
      ref={containerRef}
      aria-label="Spring / Summer 2026 Seven-Stage Cinematic Fashion Runway"
      className="relative w-full h-[450vh] bg-black border-b border-brand-border overflow-x-clip"
      id="cinematic-fashion-hero"
    >
      {/* Sticky Fullscreen Runway Stage */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between transition-colors duration-700 ease-out select-none">
        
        {/* CINEMATIC STAGE VIEWPORT: FULL-HEIGHT RUNWAY TURNTABLE & ENVIRONMENT */}
        <div
          className="relative flex-1 w-full h-full flex items-center justify-center overflow-hidden"
          style={{ perspective: "1200px" }}
        >
          {/* ================================================================= */}
          {/* 1. LAYERED ARCHITECTURAL ENVIRONMENTS (Continuous Crossfades)    */}
          {/* ================================================================= */}
          {SEVEN_CAMPAIGNS.map((stage, idx) => {
            const stageDistance = Math.abs(activeStageIndex - idx);
            const isNearActive = stageDistance <= 1;
            const shouldLoadEager = idx === 0 || stageDistance <= 2;
            return (
              <motion.div
                key={`env-${stage.id}`}
                style={{ opacity: envOpacities[idx] }}
                className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
              >
                <motion.div
                  style={{ y: envParallax }}
                  className="absolute -inset-y-[10%] inset-x-0 w-full h-[120%]"
                >
                  <ResilientHeroImage
                    primarySrc={stage.envImage}
                    fallbackSrc={resolveCampaignFallbackSrc(stage.envImage, "jpg")}
                    alt=""
                    role="presentation"
                    stageId={stage.id}
                    assetKind="environment"
                    className="w-full h-full object-cover object-center filter brightness-[0.88] contrast-[1.02]"
                    loading={shouldLoadEager ? "eager" : "lazy"}
                    decoding={idx === 0 ? "sync" : "async"}
                    fetchPriority={idx === 0 ? "high" : isNearActive ? "auto" : "low"}
                  />
                </motion.div>
                <div className={`absolute inset-0 ${stage.envOverlay}`} />

                {/* Stage-Specific Art-Directed Atmospheric Effects (Only rendered when near active campaign) */}
                {isNearActive && stage.id === "partywear" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[radial-gradient(circle,rgba(244,63,145,0.25)_0%,transparent_70%)] animate-pulse" style={{ animationDuration: '6s' }} />
                    <div className="absolute bottom-1/3 right-1/4 w-96 h-96 bg-[radial-gradient(circle,rgba(251,191,36,0.18)_0%,transparent_70%)]" />
                    <span className="absolute top-24 left-1/3 w-2 h-2 rounded-full bg-amber-200/50 animate-ping" />
                    <span className="absolute top-44 right-1/3 w-3 h-3 rounded-full bg-brand-pink/40 animate-pulse" />
                    <span className="absolute bottom-32 left-1/2 w-2.5 h-2.5 rounded-full bg-amber-300/50 animate-pulse" />
                  </div>
                )}

                {isNearActive && stage.id === "mens-formal" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-0 right-0 w-2/5 h-full bg-gradient-to-l from-amber-950/30 to-transparent" />
                    <div className="absolute inset-0 opacity-15 bg-[repeating-linear-gradient(90deg,transparent,transparent_48px,#FFE51A_49px,#FFE51A_50px)]" />
                    <div className="absolute top-1/3 right-1/4 w-[450px] h-[450px] bg-[radial-gradient(circle,rgba(245,158,11,0.18)_0%,transparent_70%)]" />
                  </div>
                )}

                {isNearActive && stage.id === "activewear" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-10 left-10 w-[550px] h-[550px] bg-[radial-gradient(circle,rgba(244,63,145,0.18)_0%,transparent_70%)]" />
                    <div className="absolute bottom-10 right-10 w-[450px] h-[450px] bg-[radial-gradient(circle,rgba(255,229,26,0.18)_0%,transparent_70%)]" />
                    <div
                      className="absolute inset-0 opacity-10 border-r border-b border-white"
                      style={{
                        backgroundSize: "140px 140px",
                        backgroundImage:
                          "linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)",
                      }}
                    />
                  </div>
                )}

                {isNearActive && stage.id === "streetwear" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute bottom-0 left-0 w-full h-2/3 bg-gradient-to-t from-black/80 via-neutral-900/40 to-transparent" />
                    <div className="absolute top-1/4 right-1/4 w-[450px] h-[450px] bg-[radial-gradient(circle,rgba(255,229,26,0.15)_0%,transparent_70%)]" />
                    <div className="absolute inset-0 opacity-10 bg-[linear-gradient(45deg,#FFE51A_1px,transparent_1px)] bg-[size:48px_48px]" />
                  </div>
                )}

                {isNearActive && stage.id === "womens-formal" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-0 left-1/4 w-1/2 h-full bg-gradient-to-r from-purple-900/20 via-transparent to-purple-900/20" />
                    <div className="absolute bottom-1/4 left-1/3 w-[500px] h-[500px] bg-[radial-gradient(circle,rgba(168,85,247,0.18)_0%,transparent_70%)]" />
                    <div className="absolute top-1/2 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
                  </div>
                )}

                {isNearActive && stage.id === "winterwear" && (
                  <motion.div
                    style={{ opacity: winterSnowOpacity }}
                    className="absolute inset-0 pointer-events-none overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-sky-950/20 to-sky-950/40" />
                    {[8, 20, 34, 48, 62, 76, 88, 96].map((leftPct, snowIdx) => (
                      <span
                        key={snowIdx}
                        className="absolute w-1.5 h-1.5 bg-white/80 rounded-full animate-pulse"
                        style={{
                          left: `${leftPct}%`,
                          top: `${(snowIdx * 12) % 85}%`,
                          animationDuration: `${3 + (snowIdx % 3)}s`,
                        }}
                      />
                    ))}
                    <div className="absolute bottom-10 right-1/4 w-[500px] h-[500px] bg-[radial-gradient(circle,rgba(56,189,248,0.18)_0%,transparent_70%)]" />
                  </motion.div>
                )}

                {isNearActive && stage.id === "kids-fashion" && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="absolute top-16 left-1/4 flex items-center gap-2 text-white/95 drop-shadow-sm animate-pulse" style={{ animationDuration: "4s" }}>
                      <Cloud size={44} className="fill-white text-white/85" />
                    </div>
                    <div className="absolute top-28 right-1/4 flex items-center gap-2 text-white/90 drop-shadow-sm animate-pulse" style={{ animationDuration: "5s" }}>
                      <Cloud size={52} className="fill-white text-white/85" />
                    </div>
                    <div className="absolute top-1/3 left-1/3 w-3.5 h-3.5 rounded-full bg-brand-pink/60 animate-bounce" style={{ animationDuration: "2.5s" }} />
                    <div className="absolute bottom-1/3 right-1/3 w-4 h-4 rounded-full bg-brand-lemon border-2 border-white shadow-subtle animate-bounce" style={{ animationDuration: "3s" }} />
                    <div className="absolute top-1/2 right-1/5 text-brand-pink/70">
                      <Sparkles size={24} />
                    </div>
                    <div className="absolute bottom-28 left-1/5 text-amber-400">
                      <Star size={22} className="fill-amber-300" />
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}

          {/* ================================================================= */}
          {/* 2. CHOREOGRAPHED FASHION MODEL TURNTABLE (85-95% Safe Framing)    */}
          {/* ================================================================= */}
          <div className="absolute inset-x-0 top-[82px] bottom-[50px] flex items-end justify-center pointer-events-none z-20">
            {SEVEN_CAMPAIGNS.map((stage, idx) => {
              const isKids = stage.id === "kids-fashion";
              const isWinter = stage.id === "winterwear";
              const stageDistance = Math.abs(activeStageIndex - idx);
              const shouldLoadEager = idx === 0 || stageDistance <= 2;
              const isBroken = Boolean(brokenModels[stage.id]);

              return (
                <motion.div
                  key={`model-${stage.id}`}
                  style={{
                    opacity: modelOpacities[idx],
                    x: modelXTransforms[idx],
                    y: modelYArcTransforms[idx],
                    rotateY: modelRotTransforms[idx],
                    rotateZ: modelZBankTransforms[idx],
                    scale: modelScaleTransforms[idx],
                    transformStyle: "preserve-3d",
                  }}
                  className="absolute inset-y-0 flex flex-col items-center justify-end select-none will-change-transform"
                >
                  {/* Realistic Ground Contact Shadows (Suppressed automatically if asset fails) */}
                  {!isBroken &&
                    (isKids ? (
                      <>
                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[88%] max-w-[560px] h-8 bg-black/70 blur-lg rounded-[100%] pointer-events-none z-0" />
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[70%] max-w-[400px] h-4 bg-black/90 blur-[3px] rounded-[100%] pointer-events-none z-0" />
                      </>
                    ) : (
                      <>
                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[82%] max-w-[440px] h-7 bg-black/65 blur-lg rounded-[100%] pointer-events-none z-0" />
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[58%] max-w-[300px] h-3.5 bg-black/85 blur-[2.5px] rounded-[100%] pointer-events-none z-0" />
                      </>
                    ))}

                  {/* High-Resolution Model Image: 85-95% Content Height Prominence with Safe Headroom */}
                  <ResilientHeroImage
                    primarySrc={stage.imageSrc}
                    fallbackSrc={resolveCampaignFallbackSrc(stage.imageSrc, "png")}
                    alt={stage.imageAlt}
                    stageId={stage.id}
                    assetKind="model"
                    className={`relative z-10 w-auto object-contain object-bottom select-none pointer-events-none ${
                      isKids
                        ? "h-[88%] sm:h-[91%] lg:h-[94%] max-w-[95vw] sm:max-w-[66vw] lg:max-w-[58vw] xl:max-w-[54vw]"
                        : isWinter
                        ? "h-[91%] sm:h-[94%] lg:h-[96%] max-w-[85vw] sm:max-w-[52vw] lg:max-w-[48vw]"
                        : "h-[91%] sm:h-[94%] lg:h-[96%] max-w-[85vw] sm:max-w-[50vw] lg:max-w-[46vw]"
                    }`}
                    loading={shouldLoadEager ? "eager" : "lazy"}
                    decoding={idx === 0 ? "sync" : "async"}
                    fetchPriority={idx === 0 ? "high" : stageDistance <= 1 ? "auto" : "low"}
                    onBrokenChange={(broken) => handleModelBrokenChange(stage.id, broken)}
                  />
                </motion.div>
              );
            })}
          </div>

          {/* ================================================================= */}
          {/* 3. FOREGROUND EDITORIAL CONTENT & DIRECT CTAs (Zero Overlap)      */}
          {/* ================================================================= */}
          <div className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full h-full flex items-center justify-between pointer-events-none">
            {SEVEN_CAMPAIGNS.map((stage, idx) => {
              const isLeftModel = stage.modelPosition === "left";
              const isCurrent = activeStageIndex === idx;
              const isKids = stage.id === "kids-fashion";

              return (
                <motion.div
                  key={`text-${stage.id}`}
                  style={{
                    opacity: textOpacities[idx],
                    y: textYTransforms[idx],
                  }}
                  aria-hidden={!isCurrent}
                  className={`absolute inset-x-4 sm:inset-x-8 lg:inset-x-auto max-w-md lg:max-w-lg p-5 sm:p-6 rounded-xl space-y-3 ${
                    isKids
                      ? "bg-gradient-to-t from-white/90 via-white/70 to-white/40 backdrop-blur-[2px] shadow-lg border border-black/5"
                      : "bg-gradient-to-t from-black/65 via-black/35 to-transparent backdrop-blur-[2px] shadow-lg border border-white/5"
                  } ${
                    isCurrent ? "pointer-events-auto" : "pointer-events-none"
                  } ${
                    isLeftModel
                      ? "lg:right-8 xl:right-16 text-left"
                      : "lg:left-8 xl:left-16 text-left"
                  }`}
                >
                  {/* 1. Collection Label Badge (Specific Collection Names) */}
                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 ${
                        isKids
                          ? "bg-[#1E3A8A] text-[#FFE51A]"
                          : `${stage.badgeBg} ${stage.badgeText}`
                      } text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}
                    >
                      <Sparkles size={12} />
                      <span>{stage.collectionBadge}</span>
                    </div>
                  </div>

                  {/* 2. Main Campaign Headline (Clean & Coherent - High Contrast Navy/Ink Black for Kids) */}
                  <h1
                    className={`font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.08] ${
                      isKids
                        ? "text-slate-950 font-black drop-shadow-none"
                        : "text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]"
                    }`}
                  >
                    {stage.headline}
                  </h1>

                  {/* 3. Short Supporting Statement */}
                  <p
                    className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                      isKids
                        ? "text-[#1E3A8A]"
                        : "text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]"
                    }`}
                  >
                    {stage.supportingStatement}
                  </p>

                  {/* 4. One Primary Shopping CTA Button (48px Touch Target) */}
                  <div className="pt-2 flex items-center gap-3">
                    <Link
                      href={stage.ctaHref}
                      className={`min-h-[48px] px-8 py-3.5 ${
                        isKids
                          ? "bg-[#1E3A8A] hover:bg-brand-pink text-white"
                          : "bg-brand-pink hover:bg-brand-black text-white"
                      } text-xs font-bold uppercase tracking-widest transition-all shadow-subtle inline-flex items-center gap-3 group focus-visible:ring-2 focus-visible:ring-brand-pink outline-none`}
                    >
                      <span>{stage.ctaText}</span>
                      <ArrowRight
                        size={15}
                        className="group-hover:translate-x-1.5 transition-transform"
                      />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* BOTTOM TELEMETRY BAR: Minimal Scroll to Explore, Subtle Campaign Counter, Skip Shortcut */}
        <div className="relative z-40 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 sm:pb-5 w-full flex items-center justify-between text-[11px] border-t border-white/15 pt-3">
          {/* Minimal Scroll to Explore Indicator */}
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
            <span className="font-semibold text-white/90 uppercase tracking-wider text-[10px] sm:text-[11px]">
              {activeStageIndex === 6
                ? "Scroll down to enter full commercial store"
                : "Scroll to explore all 7 campaigns in motion"}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* One subtle campaign counter (e.g. 01 / 07) */}
            <span className="text-[11px] sm:text-xs font-bold tracking-widest uppercase text-white/95 bg-white/10 px-2.5 py-1 border border-white/20 tabular-nums">
              {SEVEN_CAMPAIGNS[activeStageIndex].stageNumber} / 07
            </span>

            {/* Immediately accessible Skip to Store Shortcut (Consolidated Bypass) */}
            <button
              onClick={skipToStorefront}
              className="min-h-[40px] px-3 py-1.5 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase transition-all shadow-subtle flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Skip Multi-Garment animation directly to store"
            >
              <span>SKIP TO STORE</span>
              <ArrowDown size={12} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// Re-export as Signature3DFashionHero for drop-in compatibility across the entire platform
export { CinematicFashionHero as Signature3DFashionHero };
