"use client";

import React, { useRef, useState, useEffect } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { ArrowDown, ArrowRight, Sparkles, Star, Cloud } from "lucide-react";
import { useMarketStore } from "@/lib/store/useMarketStore";

export interface CinematicCampaign {
  id: string;
  stageNumber: string; // "01" ... "07"
  categoryLabel: string;
  tabLabel: string;
  name: string;
  headline: string;
  italicWord: string;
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
  watermark: string;
}

export const SEVEN_CAMPAIGNS: CinematicCampaign[] = [
  {
    id: "partywear",
    stageNumber: "01",
    categoryLabel: "WOMEN'S PARTYWEAR",
    tabLabel: "Partywear",
    name: "The Evening Atelier",
    headline: "Own the Night.",
    italicWord: "Midnight Glamour.",
    supportingStatement: "Sculptural draping and opulent luster designed for unforgettable evenings.",
    description: "Crafted in fluid mulberry wine crepe with cascading asymmetric ruffles, pleated bodice, and hand-set crystal brooch embellishment.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-01-partywear.webp",
    imageAlt: "Women's Partywear Mulberry Silk Evening Gown",
    envImage: "/campaigns/environments/env-01-partywear.webp",
    envOverlay: "bg-gradient-to-t from-[#14020a]/95 via-[#220613]/70 to-[#0c0106]/85 backdrop-blur-[0.5px]",
    ctaText: "Shop Partywear",
    ctaHref: "/shop?category=dresses&department=women",
    theme: "Disco and evening theme",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
    watermark: "EVENING",
  },
  {
    id: "mens-formal",
    stageNumber: "02",
    categoryLabel: "MEN'S FORMALWEAR",
    tabLabel: "Formalwear",
    name: "The Sartorial Lounge",
    headline: "Dress to Impress.",
    italicWord: "Tailored Distinction.",
    supportingStatement: "Three-piece formal suiting engineered with bespoke precision.",
    description: "Rich burgundy tuxedo with contrasting black satin shawl lapels, double-breasted vest, tailored slim trousers, and gold pocket watch chain.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-02-formalwear.webp",
    imageAlt: "Men's Formalwear Burgundy Three-Piece Tuxedo",
    envImage: "/campaigns/environments/env-02-formalwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060b14]/95 via-[#0c1322]/75 to-[#02050e]/90 backdrop-blur-[0.5px]",
    ctaText: "Shop Formalwear",
    ctaHref: "/shop?category=tailoring&department=men",
    theme: "Sophisticated evening lounge",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
    watermark: "SARTORIAL",
  },
  {
    id: "activewear",
    stageNumber: "03",
    categoryLabel: "WOMEN'S ACTIVEWEAR",
    tabLabel: "Activewear",
    name: "The Movement Studio",
    headline: "Move Your Way.",
    italicWord: "Power in Motion.",
    supportingStatement: "Engineered compression activewear with ergonomic motion-flex seams.",
    description: "Performance zip-track jacket paired with high-rise contoured leggings featuring signature neon pink and lemon aerodynamic piping.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-03-activewear.webp",
    imageAlt: "Women's Activewear Athletic Set Model",
    envImage: "/campaigns/environments/env-03-activewear.webp",
    envOverlay: "bg-gradient-to-t from-[#0a101f]/90 via-[#131d31]/60 to-[#070b16]/85 backdrop-blur-[0.5px]",
    ctaText: "Shop Activewear",
    ctaHref: "/shop?category=outerwear&department=women",
    theme: "Modern fitness studio",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
    watermark: "MOVEMENT",
  },
  {
    id: "streetwear",
    stageNumber: "04",
    categoryLabel: "MEN'S STREETWEAR",
    tabLabel: "Streetwear",
    name: "Urban Contemporary",
    headline: "Style Without Rules.",
    italicWord: "Street Sophistication.",
    supportingStatement: "Relaxed urban silhouettes infused with minimalist utilitarian details.",
    description: "Matte black overshirt with contrast lemon collar insert, relaxed cargo trousers with bellows pockets, and clean court sneakers.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-04-streetwear.webp",
    imageAlt: "Men's Streetwear Cargo Outfit Model",
    envImage: "/campaigns/environments/env-04-streetwear.webp",
    envOverlay: "bg-gradient-to-t from-[#08080a]/95 via-[#121215]/75 to-[#050506]/90 backdrop-blur-[0.5px]",
    ctaText: "Shop Streetwear",
    ctaHref: "/shop?category=outerwear&department=men",
    theme: "Contemporary urban street",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
    watermark: "URBAN",
  },
  {
    id: "womens-formal",
    stageNumber: "05",
    categoryLabel: "WOMEN'S FORMALWEAR",
    tabLabel: "Blazers",
    name: "The Executive Suite",
    headline: "Confidence in Style.",
    italicWord: "Modern Authority.",
    supportingStatement: "Sharp tailoring and commanding proportions for the modern atelier wardrobe.",
    description: "Rich plum tailored pantsuit with gilded emblem buttons, belted high-waist trousers, ivory silk shirt, and structured cream leather tote.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-05-womens-formal.webp",
    imageAlt: "Women's Formalwear Plum Blazer Pantsuit Model",
    envImage: "/campaigns/environments/env-05-womens-formal.webp",
    envOverlay: "bg-gradient-to-t from-[#0d0517]/95 via-[#1a0a2e]/75 to-[#07020d]/90 backdrop-blur-[0.5px]",
    ctaText: "Shop Tailoring",
    ctaHref: "/shop?category=tailoring&department=women",
    theme: "Refined architectural executive office",
    accentColor: "#F43F91",
    badgeBg: "bg-brand-pink",
    badgeText: "text-white",
    watermark: "ATELIER",
  },
  {
    id: "winterwear",
    stageNumber: "06",
    categoryLabel: "WINTERWEAR",
    tabLabel: "Winterwear",
    name: "The Alpine Edit",
    headline: "Embrace the Season.",
    italicWord: "Winter Warmth.",
    supportingStatement: "Technical cold-weather protection with sumptuous tactile textures.",
    description: "Deep burgundy hooded expedition parka with plush faux-fur trim, cable-knit turtleneck, plaid wool scarf, and rugged shearling-lined boots.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-06-winterwear.webp",
    imageAlt: "Winterwear Hooded Parka Model",
    envImage: "/campaigns/environments/env-06-winterwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060e1d]/90 via-[#0e1c33]/65 to-[#040812]/85 backdrop-blur-[0.5px]",
    ctaText: "Shop Winterwear",
    ctaHref: "/shop?category=outerwear",
    theme: "Atmospheric alpine winter landscape",
    accentColor: "#38BDF8",
    badgeBg: "bg-sky-500",
    badgeText: "text-white",
    watermark: "EXPEDITION",
  },
  {
    id: "kids-fashion",
    stageNumber: "07",
    categoryLabel: "THE KIDS EDIT",
    tabLabel: "Kids",
    name: "The Kids Edit",
    headline: "Little Explorers.",
    italicWord: "Big Style.",
    supportingStatement: "Big adventures begin with little moments.",
    description: "Coordinated winter puffer jackets, playful knit beanies, wool-blend skirts, and durable playwear engineered for warm, joyous freedom.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-07-kids.webp",
    imageAlt: "The Kids Edit Coordinated Navy and Yellow Winter Outfits",
    envImage: "/campaigns/environments/env-07-kids.webp",
    envOverlay: "bg-gradient-to-t from-[#fef9c3]/92 via-[#fffbeb]/82 to-[#fdf2f8]/88 backdrop-blur-[0.5px]",
    ctaText: "Shop Kids",
    ctaHref: "/kids",
    theme: "Modern playful adventure playground",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
    watermark: "EXPLORERS",
  },
];

export function CinematicFashionHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const { currentRegion } = useMarketStore();

  // Screen width observer for calibrated responsive movement
  useEffect(() => {
    const updateSize = () => setIsMobile(window.innerWidth < 768);
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  // Preload all 7 high-res campaign models and environments immediately
  useEffect(() => {
    SEVEN_CAMPAIGNS.forEach((c) => {
      const imgModel = new Image();
      imgModel.src = c.imageSrc;
      const imgEnv = new Image();
      imgEnv.src = c.envImage;
    });
  }, []);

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
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (p < 0.125) setActiveStageIndex(0);
    else if (p < 0.275) setActiveStageIndex(1);
    else if (p < 0.425) setActiveStageIndex(2);
    else if (p < 0.575) setActiveStageIndex(3);
    else if (p < 0.725) setActiveStageIndex(4);
    else if (p < 0.875) setActiveStageIndex(5);
    else setActiveStageIndex(6);
  });

  // =========================================================================
  // STRICT 7-PHASE CHOREOGRAPHY ENGINE (PHASES A THROUGH G)
  // =========================================================================
  // Transition Intervals:
  // T0 (0 -> 1): [0.0800, 0.1700], mid = 0.1250 (Left -> Right)
  // T1 (1 -> 2): [0.2300, 0.3200], mid = 0.2750 (Right -> Left)
  // T2 (2 -> 3): [0.3800, 0.4700], mid = 0.4250 (Left -> Right)
  // T3 (3 -> 4): [0.5300, 0.6200], mid = 0.5750 (Right -> Left)
  // T4 (4 -> 5): [0.6800, 0.7700], mid = 0.7250 (Left -> Right)
  // T5 (5 -> 6): [0.8300, 0.9200], mid = 0.8750 (Right -> Left)
  // =========================================================================

  // 1. FOREGROUND CONTENT OPACITIES & TRANSLATIONS (Strict Content Exit Phase A & Reveal Phase G)
  // Content drops to 0 at u = 0.15 of exit transition, and rises from 0 at u = 0.90 of entry transition.
  // Between 15% and 90% of every transition, NO text is visible anywhere!
  const textOp0 = useTransform(scrollYProgress, [0.00, 0.0800, 0.0935], [1, 1, 0]);
  const textOp1 = useTransform(scrollYProgress, [0.1610, 0.1700, 0.2300, 0.2435], [0, 1, 1, 0]);
  const textOp2 = useTransform(scrollYProgress, [0.3110, 0.3200, 0.3800, 0.3935], [0, 1, 1, 0]);
  const textOp3 = useTransform(scrollYProgress, [0.4610, 0.4700, 0.5300, 0.5435], [0, 1, 1, 0]);
  const textOp4 = useTransform(scrollYProgress, [0.6110, 0.6200, 0.6800, 0.6935], [0, 1, 1, 0]);
  const textOp5 = useTransform(scrollYProgress, [0.7610, 0.7700, 0.8300, 0.8435], [0, 1, 1, 0]);
  const textOp6 = useTransform(scrollYProgress, [0.9110, 0.9200, 1.00], [0, 1, 1]);
  const textOpacities = [textOp0, textOp1, textOp2, textOp3, textOp4, textOp5, textOp6];

  const textY0 = useTransform(scrollYProgress, [0.00, 0.0800, 0.0935], [0, 0, -20]);
  const textY1 = useTransform(scrollYProgress, [0.1610, 0.1700, 0.2300, 0.2435], [20, 0, 0, -20]);
  const textY2 = useTransform(scrollYProgress, [0.3110, 0.3200, 0.3800, 0.3935], [20, 0, 0, -20]);
  const textY3 = useTransform(scrollYProgress, [0.4610, 0.4700, 0.5300, 0.5435], [20, 0, 0, -20]);
  const textY4 = useTransform(scrollYProgress, [0.6110, 0.6200, 0.6800, 0.6935], [20, 0, 0, -20]);
  const textY5 = useTransform(scrollYProgress, [0.7610, 0.7700, 0.8300, 0.8435], [20, 0, 0, -20]);
  const textY6 = useTransform(scrollYProgress, [0.9110, 0.9200, 1.00], [20, 0, 0]);
  const textYTransforms = [textY0, textY1, textY2, textY3, textY4, textY5, textY6];

  // 2. MODEL OPACITIES (Central Transition Hand-off at u = 0.50 with Smooth Matched Crossfade)
  const mOp0 = useTransform(scrollYProgress, [0.00, 0.1190, 0.1310], [1, 1, 0]);
  const mOp1 = useTransform(scrollYProgress, [0.1190, 0.1310, 0.2690, 0.2810], [0, 1, 1, 0]);
  const mOp2 = useTransform(scrollYProgress, [0.2690, 0.2810, 0.4190, 0.4310], [0, 1, 1, 0]);
  const mOp3 = useTransform(scrollYProgress, [0.4190, 0.4310, 0.5690, 0.5810], [0, 1, 1, 0]);
  const mOp4 = useTransform(scrollYProgress, [0.5690, 0.5810, 0.7190, 0.7310], [0, 1, 1, 0]);
  const mOp5 = useTransform(scrollYProgress, [0.7190, 0.7310, 0.8690, 0.8810], [0, 1, 1, 0]);
  const mOp6 = useTransform(scrollYProgress, [0.8690, 0.8810, 1.00], [0, 1, 1]);
  const modelOpacities = [mOp0, mOp1, mOp2, mOp3, mOp4, mOp5, mOp6];

  // 3. MODEL LATERAL X TRANSLATION (Anticipation -> Move to Centre -> Move to Opposite Flank -> Settle)
  // Left Flank: -24vw, Right Flank: +24vw, Centre: 0vw
  const xOffset = isMobile ? 0 : 24;
  const xAnticipation = isMobile ? 0 : 3;

  const mX0 = useTransform(
    scrollYProgress,
    [0.00, 0.0800, 0.0935, 0.1070, 0.1250],
    [-xOffset, -xOffset, -xOffset, -xOffset - xAnticipation, 0]
  );
  const mX1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1520, 0.1610, 0.2300, 0.2435, 0.2570, 0.2750],
    [0, xOffset, xOffset, xOffset, xOffset, xOffset + xAnticipation, 0]
  );
  const mX2 = useTransform(
    scrollYProgress,
    [0.2750, 0.3020, 0.3110, 0.3800, 0.3935, 0.4070, 0.4250],
    [0, -xOffset, -xOffset, -xOffset, -xOffset, -xOffset - xAnticipation, 0]
  );
  const mX3 = useTransform(
    scrollYProgress,
    [0.4250, 0.4520, 0.4610, 0.5300, 0.5435, 0.5570, 0.5750],
    [0, xOffset, xOffset, xOffset, xOffset, xOffset + xAnticipation, 0]
  );
  const mX4 = useTransform(
    scrollYProgress,
    [0.5750, 0.6020, 0.6110, 0.6800, 0.6935, 0.7070, 0.7250],
    [0, -xOffset, -xOffset, -xOffset, -xOffset, -xOffset - xAnticipation, 0]
  );
  const mX5 = useTransform(
    scrollYProgress,
    [0.7250, 0.7520, 0.7610, 0.8300, 0.8435, 0.8570, 0.8750],
    [0, xOffset, xOffset, xOffset, xOffset, xOffset + xAnticipation, 0]
  );
  const mX6 = useTransform(
    scrollYProgress,
    [0.8750, 0.9020, 0.9110, 1.00],
    [0, -xOffset, -xOffset, -xOffset]
  );
  const modelXTransforms = [mX0, mX1, mX2, mX3, mX4, mX5, mX6];

  // 4. MODEL ROTATE-Y PERSPECTIVE SPIN (0deg -> Anticipation 15deg -> 75deg at Centre -> Complete Spin 0deg)
  const mRot0 = useTransform(
    scrollYProgress,
    [0.00, 0.0800, 0.0935, 0.1070, 0.1250],
    [0, 0, 0, -15, -75]
  );
  const mRot1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1520, 0.1610, 0.2300, 0.2435, 0.2570, 0.2750],
    [75, 0, 0, 0, 0, 15, 75]
  );
  const mRot2 = useTransform(
    scrollYProgress,
    [0.2750, 0.3020, 0.3110, 0.3800, 0.3935, 0.4070, 0.4250],
    [-75, 0, 0, 0, 0, -15, -75]
  );
  const mRot3 = useTransform(
    scrollYProgress,
    [0.4250, 0.4520, 0.4610, 0.5300, 0.5435, 0.5570, 0.5750],
    [75, 0, 0, 0, 0, 15, 75]
  );
  const mRot4 = useTransform(
    scrollYProgress,
    [0.5750, 0.6020, 0.6110, 0.6800, 0.6935, 0.7070, 0.7250],
    [-75, 0, 0, 0, 0, -15, -75]
  );
  const mRot5 = useTransform(
    scrollYProgress,
    [0.7250, 0.7520, 0.7610, 0.8300, 0.8435, 0.8570, 0.8750],
    [75, 0, 0, 0, 0, 15, 75]
  );
  const mRot6 = useTransform(
    scrollYProgress,
    [0.8750, 0.9020, 0.9110, 1.00],
    [-75, 0, 0, 0]
  );
  const modelRotTransforms = [mRot0, mRot1, mRot2, mRot3, mRot4, mRot5, mRot6];

  // 5. MODEL VERTICAL ARC PATH (Kinetic Arc Path during center travel: Y = -32px)
  const mY0 = useTransform(
    scrollYProgress,
    [0.00, 0.0800, 0.1070, 0.1160, 0.1250],
    [0, 0, 0, -32, -32]
  );
  const mY1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1385, 0.1520, 0.1610, 0.2300, 0.2570, 0.2660, 0.2750],
    [-32, -32, 0, 0, 0, 0, -32, -32]
  );
  const mY2 = useTransform(
    scrollYProgress,
    [0.2750, 0.2885, 0.3020, 0.3110, 0.3800, 0.4070, 0.4160, 0.4250],
    [-32, -32, 0, 0, 0, 0, -32, -32]
  );
  const mY3 = useTransform(
    scrollYProgress,
    [0.4250, 0.4385, 0.4520, 0.4610, 0.5300, 0.5570, 0.5660, 0.5750],
    [-32, -32, 0, 0, 0, 0, -32, -32]
  );
  const mY4 = useTransform(
    scrollYProgress,
    [0.5750, 0.5885, 0.6020, 0.6110, 0.6800, 0.7070, 0.7160, 0.7250],
    [-32, -32, 0, 0, 0, 0, -32, -32]
  );
  const mY5 = useTransform(
    scrollYProgress,
    [0.7250, 0.7385, 0.7520, 0.7610, 0.8300, 0.8570, 0.8660, 0.8750],
    [-32, -32, 0, 0, 0, 0, -32, -32]
  );
  const mY6 = useTransform(
    scrollYProgress,
    [0.8750, 0.8885, 0.9020, 0.9110, 1.00],
    [-32, -32, 0, 0, 0]
  );
  const modelYArcTransforms = [mY0, mY1, mY2, mY3, mY4, mY5, mY6];

  // 6. MODEL SCALE (Subtle breath and volume preservation: 1.0 -> 0.94 at edge-on profile)
  const mScale0 = useTransform(scrollYProgress, [0.00, 0.0800, 0.1070, 0.1250], [1, 1, 0.98, 0.94]);
  const mScale1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1520, 0.2300, 0.2570, 0.2750],
    [0.94, 1.0, 1.0, 0.98, 0.94]
  );
  const mScale2 = useTransform(
    scrollYProgress,
    [0.2750, 0.3020, 0.3800, 0.4070, 0.4250],
    [0.94, 1.0, 1.0, 0.98, 0.94]
  );
  const mScale3 = useTransform(
    scrollYProgress,
    [0.4250, 0.4520, 0.5300, 0.5570, 0.5750],
    [0.94, 1.0, 1.0, 0.98, 0.94]
  );
  const mScale4 = useTransform(
    scrollYProgress,
    [0.5750, 0.6020, 0.6800, 0.7070, 0.7250],
    [0.94, 1.0, 1.0, 0.98, 0.94]
  );
  const mScale5 = useTransform(
    scrollYProgress,
    [0.7250, 0.7520, 0.8300, 0.8570, 0.8750],
    [0.94, 1.0, 1.0, 0.98, 0.94]
  );
  const mScale6 = useTransform(scrollYProgress, [0.8750, 0.9020, 1.00], [0.94, 1.0, 1.0]);
  const modelScaleTransforms = [mScale0, mScale1, mScale2, mScale3, mScale4, mScale5, mScale6];

  // 7. BACKGROUND ENVIRONMENT OPACITIES (Smooth Crossfades at Phase D Central Hand-off)
  const envOp0 = useTransform(scrollYProgress, [0.00, 0.1000, 0.1500], [1, 1, 0]);
  const envOp1 = useTransform(scrollYProgress, [0.1000, 0.1500, 0.2500, 0.3000], [0, 1, 1, 0]);
  const envOp2 = useTransform(scrollYProgress, [0.2500, 0.3000, 0.4000, 0.4500], [0, 1, 1, 0]);
  const envOp3 = useTransform(scrollYProgress, [0.4000, 0.4500, 0.5500, 0.6000], [0, 1, 1, 0]);
  const envOp4 = useTransform(scrollYProgress, [0.5500, 0.6000, 0.7000, 0.7500], [0, 1, 1, 0]);
  const envOp5 = useTransform(scrollYProgress, [0.7000, 0.7500, 0.8500, 0.9000], [0, 1, 1, 0]);
  const envOp6 = useTransform(scrollYProgress, [0.8500, 0.9000, 1.00], [0, 1, 1]);
  const envOpacities = [envOp0, envOp1, envOp2, envOp3, envOp4, envOp5, envOp6];

  // Parallax subtle camera drift for background environments
  const envParallax = useTransform(scrollYProgress, [0, 1], ["0%", "-6%"]);

  // Winterwear drifting snow opacity
  const winterSnowOpacity = useTransform(scrollYProgress, [0.72, 0.77, 0.84, 0.88], [0, 1, 1, 0]);

  // Direct Jump To Stage Navigation
  const jumpToStage = (idx: number) => {
    setActiveStageIndex(idx);
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const containerTop = rect.top + scrollTop;
    const containerHeight = containerRef.current.offsetHeight;
    const viewportHeight = window.innerHeight;
    const scrollableDistance = Math.max(0, containerHeight - viewportHeight);

    // Target positions aligned precisely with resting plateaus
    const targetFractions = [0.05, 0.20, 0.35, 0.50, 0.65, 0.80, 0.95];
    const targetY = containerTop + scrollableDistance * targetFractions[idx];
    window.scrollTo({ top: targetY, behavior: "auto" });
  };

  // Direct Skip To Shopping Action
  const skipToStorefront = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const targetY = window.scrollY + rect.bottom + 120;
      window.scrollTo({ top: targetY, behavior: "auto" });
    }
    const target =
      document.getElementById("shop-by-department") ||
      document.getElementById("storefront-content");
    if (target) {
      target.scrollIntoView({ behavior: "auto", block: "start" });
    }
  };

  const activeStage = SEVEN_CAMPAIGNS[activeStageIndex];

  // =========================================================================
  // ACCESSIBLE TABBED FALLBACK FOR PREFERS-REDUCED-MOTION
  // =========================================================================
  if (prefersReducedMotion) {
    return (
      <section
        aria-label="Spring / Summer 2026 Seven-Stage Cinematic Fashion Runway"
        className="relative w-full bg-neutral-950 border-b border-brand-border overflow-hidden"
      >
        <div className="relative w-full min-h-[680px] flex flex-col justify-between">
          {/* Top Bar Navigation */}
          <div className="w-full bg-white/95 border-b border-brand-border px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 z-30">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-widest text-brand-black">
                SPRING / SUMMER 2026 • 7 ATELIER CAMPAIGNS
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              {SEVEN_CAMPAIGNS.map((c, idx) => (
                <button
                  key={c.id}
                  onClick={() => setActiveStageIndex(idx)}
                  className={`min-h-[44px] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border transition-all ${
                    activeStageIndex === idx
                      ? "bg-brand-black text-white border-brand-black"
                      : "bg-white text-neutral-700 hover:text-brand-black border-brand-border"
                  }`}
                  aria-label={c.tabLabel}
                >
                  {c.tabLabel}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/women"
                className="text-xs font-bold uppercase tracking-wider text-brand-black hover:text-brand-pink transition-colors"
              >
                WOMEN
              </Link>
              <Link
                href="/men"
                className="text-xs font-bold uppercase tracking-wider text-brand-black hover:text-brand-pink transition-colors"
              >
                MEN
              </Link>
              <button
                onClick={skipToStorefront}
                className="min-h-[44px] px-4 py-2 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white text-xs font-bold uppercase tracking-widest transition-colors shadow-subtle"
              >
                SKIP TO SHOPPING ↓
              </button>
            </div>
          </div>

          {/* Active Campaign Content with Realistic Environment Backdrop */}
          <div className="relative flex-1 w-full min-h-[600px] flex items-center overflow-hidden">
            <div className="absolute inset-0 z-0">
              <img
                src={activeStage.envImage}
                alt=""
                role="presentation"
                className="w-full h-full object-cover object-center filter brightness-[0.75] contrast-[1.05]"
              />
              <div className={`absolute inset-0 ${activeStage.envOverlay}`} />
            </div>

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div
                className={`lg:col-span-6 flex justify-center items-end h-[75vh] max-h-[620px] ${
                  activeStage.modelPosition === "left"
                    ? "order-1"
                    : "order-2 lg:col-start-7"
                }`}
              >
                <div className="relative flex flex-col items-center justify-end h-full">
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[70%] h-6 bg-black/60 blur-md rounded-[100%] pointer-events-none" />
                  <img
                    src={activeStage.imageSrc}
                    alt={activeStage.imageAlt}
                    className="relative z-10 h-full w-auto max-h-[600px] object-contain object-bottom drop-shadow-[0_20px_35px_rgba(0,0,0,0.6)]"
                    loading="eager"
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
                  <span>
                    SPRING / SUMMER 2026 COLLECTION • {activeStage.stageNumber} OF 07
                  </span>
                </div>
                <h1
                  className={`font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight ${
                    activeStage.id === "kids-fashion"
                      ? "text-brand-black"
                      : "text-white"
                  }`}
                >
                  {activeStage.headline}{" "}
                  <span className="text-brand-pink block italic font-normal">
                    {activeStage.italicWord}
                  </span>
                </h1>
                <p
                  className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                    activeStage.id === "kids-fashion"
                      ? "text-brand-black"
                      : "text-white/90"
                  }`}
                >
                  {activeStage.supportingStatement}
                </p>
                <p
                  className={`text-sm leading-relaxed max-w-lg ${
                    activeStage.id === "kids-fashion"
                      ? "text-neutral-700"
                      : "text-neutral-300"
                  }`}
                >
                  {activeStage.description}
                </p>
                <div className="pt-2">
                  <Link
                    href={activeStage.ctaHref}
                    className="min-h-[48px] px-8 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle inline-flex items-center gap-2"
                  >
                    <span>{activeStage.ctaText}</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // STANDARD CONTINUOUS CINEMATIC FASHION RUNWAY (7 STAGES, ZERO GHOSTING)
  // =========================================================================
  return (
    <section
      ref={containerRef}
      aria-label="Spring / Summer 2026 Seven-Stage Cinematic Fashion Runway"
      className="relative w-full h-[320vh] bg-black border-b border-brand-border overflow-x-clip"
      id="cinematic-fashion-hero"
    >
      {/* Sticky Fullscreen Runway Stage */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between transition-colors duration-700 ease-out select-none">
        
        {/* Dynamic Architectural Background Watermark */}
        <div className="absolute inset-0 flex items-center justify-center select-none pointer-events-none overflow-hidden z-10">
          <span className="font-serif text-[13vw] font-black tracking-tighter text-white/[0.04] uppercase whitespace-nowrap">
            {activeStage.watermark}
          </span>
        </div>

        {/* TOP RUNWAY BAR: Accessible 7-Campaign Controls, Direct Department Links & Skip Bypass */}
        <div className="relative z-40 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 w-full flex items-center justify-between gap-3">
          {/* Consolidated 7-Stage Interactive Runway Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1">
            <span className="hidden xl:inline text-[11px] font-bold text-white uppercase tracking-wider mr-1 shrink-0 drop-shadow-sm">
              CAMPAIGNS:
            </span>
            {SEVEN_CAMPAIGNS.map((look, idx) => (
              <button
                key={look.id}
                onClick={() => jumpToStage(idx)}
                className={`min-h-[44px] text-[11px] sm:text-xs font-bold tracking-wider px-2.5 sm:px-3.5 py-1.5 sm:py-2 uppercase transition-all border shrink-0 flex items-center justify-center focus-visible:ring-2 focus-visible:ring-brand-pink outline-none ${
                  activeStageIndex === idx
                    ? "bg-brand-black text-white border-brand-black shadow-subtle ring-1 ring-white/30"
                    : "bg-white/90 hover:bg-white text-neutral-900 hover:text-brand-black border-brand-border"
                }`}
                title={`Jump to ${look.tabLabel}`}
                aria-label={look.tabLabel}
              >
                <span>{look.tabLabel.toUpperCase()}</span>
              </button>
            ))}
          </div>

          {/* Quick Department Portals & Direct Shopping Shortcut Bypass */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/women"
                className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-white/90 hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors shadow-subtle flex items-center"
              >
                <span>WOMEN</span>
              </Link>
              <Link
                href="/men"
                className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-white/90 hover:bg-brand-black hover:text-white border border-brand-border text-brand-black text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-colors shadow-subtle flex items-center"
              >
                <span>MEN</span>
              </Link>
            </div>

            <button
              onClick={skipToStorefront}
              className="min-h-[44px] flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-brand-lemon hover:bg-brand-pink text-brand-black hover:text-white text-[10px] sm:text-[11px] font-bold tracking-widest uppercase border border-brand-lemon hover:border-brand-pink transition-all shadow-subtle shrink-0 focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
              aria-label="Skip Multi-Garment animation directly to store"
            >
              <span>SKIP TO SHOPPING</span>
              <ArrowDown size={13} />
            </button>
          </div>
        </div>

        {/* CINEMATIC STAGE VIEWPORT: PERSPECTIVE RUNWAY TURNTABLE & ENVIRONMENT */}
        <div
          className="relative flex-1 w-full flex items-center justify-center overflow-hidden"
          style={{ perspective: "1200px" }}
        >
          {/* ================================================================= */}
          {/* 1. LAYERED ARCHITECTURAL ENVIRONMENTS (Continuous Crossfades)    */}
          {/* ================================================================= */}
          {SEVEN_CAMPAIGNS.map((stage, idx) => (
            <motion.div
              key={`env-${stage.id}`}
              style={{ opacity: envOpacities[idx] }}
              className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
            >
              <motion.div
                style={{ y: envParallax }}
                className="absolute -inset-y-[10%] inset-x-0 w-full h-[120%]"
              >
                <img
                  src={stage.envImage}
                  alt=""
                  role="presentation"
                  className="w-full h-full object-cover object-center filter brightness-[0.72] contrast-[1.08]"
                  loading="eager"
                />
              </motion.div>
              <div className={`absolute inset-0 ${stage.envOverlay}`} />

              {/* Stage-Specific Art-Directed Atmospheric Effects */}
              {stage.id === "partywear" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-1/4 left-1/4 w-[450px] h-[450px] rounded-full bg-brand-pink/25 blur-3xl animate-pulse" style={{ animationDuration: '6s' }} />
                  <div className="absolute bottom-1/3 right-1/4 w-96 h-96 rounded-full bg-amber-400/15 blur-2xl" />
                  <span className="absolute top-24 left-1/3 w-2 h-2 rounded-full bg-amber-200/50 animate-ping" />
                  <span className="absolute top-44 right-1/3 w-3 h-3 rounded-full bg-brand-pink/40 animate-pulse" />
                  <span className="absolute bottom-32 left-1/2 w-2.5 h-2.5 rounded-full bg-amber-300/50 animate-pulse" />
                </div>
              )}

              {stage.id === "mens-formal" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-0 right-0 w-2/5 h-full bg-gradient-to-l from-amber-950/30 to-transparent" />
                  <div className="absolute inset-0 opacity-15 bg-[repeating-linear-gradient(90deg,transparent,transparent_48px,#FFE51A_49px,#FFE51A_50px)]" />
                  <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] rounded-full bg-amber-500/15 blur-3xl" />
                </div>
              )}

              {stage.id === "activewear" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-10 left-10 w-[500px] h-[500px] rounded-full bg-brand-pink/15 blur-3xl" />
                  <div className="absolute bottom-10 right-10 w-[400px] h-[400px] rounded-full bg-brand-lemon/15 blur-3xl" />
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

              {stage.id === "streetwear" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute bottom-0 left-0 w-full h-2/3 bg-gradient-to-t from-black/80 via-neutral-900/40 to-transparent" />
                  <div className="absolute top-1/4 right-1/4 w-[420px] h-[420px] rounded-full bg-brand-lemon/10 blur-3xl" />
                  <div className="absolute inset-0 opacity-10 bg-[linear-gradient(45deg,#FFE51A_1px,transparent_1px)] bg-[size:48px_48px]" />
                </div>
              )}

              {stage.id === "womens-formal" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-0 left-1/4 w-1/2 h-full bg-gradient-to-r from-purple-900/20 via-transparent to-purple-900/20" />
                  <div className="absolute bottom-1/4 left-1/3 w-[450px] h-[450px] rounded-full bg-purple-500/15 blur-3xl" />
                  <div className="absolute top-1/2 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-amber-400/30 to-transparent" />
                </div>
              )}

              {stage.id === "winterwear" && (
                <motion.div
                  style={{ opacity: winterSnowOpacity }}
                  className="absolute inset-0 pointer-events-none overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-sky-950/20 to-sky-950/40" />
                  {[8, 20, 34, 48, 62, 76, 88, 96].map((leftPct, snowIdx) => (
                    <span
                      key={snowIdx}
                      className="absolute w-1.5 h-1.5 bg-white/80 rounded-full blur-[0.5px] animate-pulse"
                      style={{
                        left: `${leftPct}%`,
                        top: `${(snowIdx * 12) % 85}%`,
                        animationDuration: `${3 + (snowIdx % 3)}s`,
                      }}
                    />
                  ))}
                  <div className="absolute bottom-10 right-1/4 w-[450px] h-[450px] rounded-full bg-sky-400/15 blur-3xl" />
                </motion.div>
              )}

              {stage.id === "kids-fashion" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-10 left-10 w-[450px] h-[450px] rounded-full bg-brand-lemon/35 blur-3xl" />
                  <div className="absolute bottom-10 right-10 w-[450px] h-[450px] rounded-full bg-brand-softPink/60 blur-3xl" />
                  <svg
                    className="absolute bottom-0 left-0 w-full h-52 opacity-30"
                    viewBox="0 0 1440 240"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M0 240C180 140 320 200 480 160C640 120 760 210 960 170C1160 130 1320 220 1440 180V240H0Z"
                      fill="#FFE51A"
                    />
                    <path
                      d="M0 240C240 180 420 230 680 190C920 150 1180 220 1440 200V240H0Z"
                      fill="#1E3A8A"
                      fillOpacity="0.45"
                    />
                  </svg>
                  <div className="absolute top-16 left-1/4 flex items-center gap-2 text-white/95 drop-shadow-sm animate-pulse" style={{ animationDuration: "4s" }}>
                    <Cloud size={40} className="fill-white text-white/85" />
                  </div>
                  <div className="absolute top-28 right-1/4 flex items-center gap-2 text-white/90 drop-shadow-sm animate-pulse" style={{ animationDuration: "5s" }}>
                    <Cloud size={48} className="fill-white text-white/85" />
                  </div>
                  <div className="absolute top-1/3 left-1/3 w-3 h-3 rounded-full bg-brand-pink/60 animate-bounce" style={{ animationDuration: "2.5s" }} />
                  <div className="absolute bottom-1/3 right-1/3 w-4 h-4 rounded-full bg-brand-lemon border-2 border-white shadow-subtle animate-bounce" style={{ animationDuration: "3s" }} />
                  <div className="absolute top-1/2 right-1/5 text-brand-pink/70">
                    <Sparkles size={22} />
                  </div>
                  <div className="absolute bottom-28 left-1/5 text-amber-400">
                    <Star size={20} className="fill-amber-300" />
                  </div>
                </div>
              )}
            </motion.div>
          ))}

          {/* ================================================================= */}
          {/* 2. CHOREOGRAPHED FASHION MODEL TURNTABLE (80-90% Height, Spin & Arc) */}
          {/* ================================================================= */}
          <div className="absolute inset-0 flex items-end justify-center pointer-events-none z-20 pb-1 sm:pb-3">
            {SEVEN_CAMPAIGNS.map((stage, idx) => {
              const isKids = stage.id === "kids-fashion";

              return (
                <motion.div
                  key={`model-${stage.id}`}
                  style={{
                    opacity: modelOpacities[idx],
                    x: modelXTransforms[idx],
                    y: modelYArcTransforms[idx],
                    rotateY: modelRotTransforms[idx],
                    scale: modelScaleTransforms[idx],
                    transformStyle: "preserve-3d",
                  }}
                  className="absolute bottom-0 flex flex-col items-center justify-end h-[80vh] sm:h-[84vh] lg:h-[88vh] select-none"
                >
                  {/* Realistic Ground Contact Shadow on Architectural Floor Plane */}
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] max-w-[340px] h-6 bg-black/60 blur-md rounded-[100%] pointer-events-none z-0" />
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[46%] max-w-[220px] h-3.5 bg-black/80 blur-[3px] rounded-[100%] pointer-events-none z-0" />

                  {/* High-Resolution Model Image */}
                  <img
                    src={stage.imageSrc}
                    alt={stage.imageAlt}
                    className={`relative z-10 h-full w-auto object-contain object-bottom drop-shadow-[0_20px_35px_rgba(0,0,0,0.65)] select-none pointer-events-none ${
                      isKids
                        ? "max-h-[78vh] lg:max-h-[82vh] max-w-[48vw] xl:max-w-[44vw]"
                        : "max-h-[84vh] lg:max-h-[88vh] max-w-[85vw] sm:max-w-[50vw] lg:max-w-[40vw]"
                    }`}
                    loading="eager"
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
              const isKids = stage.id === "kids-fashion";
              const isCurrent = activeStageIndex === idx;

              return (
                <motion.div
                  key={`text-${stage.id}`}
                  style={{
                    opacity: textOpacities[idx],
                    y: textYTransforms[idx],
                  }}
                  aria-hidden={!isCurrent}
                  className={`absolute inset-x-4 sm:inset-x-8 lg:inset-x-auto max-w-lg space-y-4 ${
                    isCurrent ? "pointer-events-auto" : "pointer-events-none"
                  } ${
                    isLeftModel
                      ? "lg:right-8 xl:right-16 text-left"
                      : "lg:left-8 xl:left-16 text-left"
                  } ${
                    isKids
                      ? "bg-white/85 backdrop-blur-md p-6 sm:p-8 border border-white/80 shadow-subtle rounded-sm"
                      : ""
                  }`}
                >
                  {/* Collection Label Badge */}
                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 ${stage.badgeBg} ${stage.badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}
                    >
                      <Sparkles size={12} />
                      <span>
                        SPRING / SUMMER 2026 COLLECTION • {stage.stageNumber} OF 07
                      </span>
                    </div>
                    {isKids && (
                      <span className="text-[10px] font-bold text-brand-black bg-white/95 border border-brand-border px-2 py-0.5 uppercase tracking-wider">
                        THE KIDS EDIT
                      </span>
                    )}
                  </div>

                  {/* Main Campaign Headline with Italic Accent */}
                  <h1
                    className={`font-serif text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] ${
                      isKids ? "text-brand-black" : "text-white"
                    }`}
                  >
                    {stage.headline}{" "}
                    <span className="text-brand-pink block italic font-normal">
                      {stage.italicWord}
                    </span>
                  </h1>

                  {/* Supporting Statement */}
                  <p
                    className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${
                      isKids ? "text-brand-black" : "text-white/90"
                    }`}
                  >
                    {stage.supportingStatement}
                  </p>

                  {/* Storytelling Description */}
                  <p
                    className={`text-sm sm:text-base leading-relaxed font-normal ${
                      isKids ? "text-neutral-800 font-medium" : "text-neutral-200"
                    }`}
                  >
                    {stage.description}
                  </p>

                  {/* Primary Direct Shopping CTA Button (48px Touch Target, Hick's Law) */}
                  <div className="pt-2 flex items-center gap-3">
                    <Link
                      href={stage.ctaHref}
                      className="min-h-[48px] px-8 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle inline-flex items-center gap-3 group focus-visible:ring-2 focus-visible:ring-brand-pink outline-none"
                    >
                      <span>{stage.ctaText}</span>
                      <ArrowRight
                        size={15}
                        className="group-hover:translate-x-1.5 transition-transform"
                      />
                    </Link>
                  </div>

                  {/* Compact 7-Stage Progress Indicator (Miller's Law) */}
                  <div className="pt-3 flex items-center gap-3">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      {[0, 1, 2, 3, 4, 5, 6].map((stepIdx) => (
                        <button
                          key={stepIdx}
                          onClick={() => jumpToStage(stepIdx)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            stepIdx === activeStageIndex
                              ? "w-8 bg-brand-pink"
                              : isKids
                              ? "w-2 bg-neutral-500 hover:bg-neutral-700"
                              : "w-2 bg-white/40 hover:bg-white"
                          }`}
                          title={`Jump to Campaign 0${stepIdx + 1}`}
                          aria-label={`Jump to Campaign 0${stepIdx + 1}`}
                        />
                      ))}
                    </div>
                    <span
                      className={`text-[11px] font-bold tracking-wider uppercase tabular-nums ${
                        isKids ? "text-brand-black" : "text-white/90"
                      }`}
                    >
                      CAMPAIGN 0{activeStageIndex + 1} / 07
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* BOTTOM TELEMETRY BAR: Natural Scroll Cue, Brand Atelier Tag, & Skip Shortcut */}
        <div className="relative z-40 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 sm:pb-6 w-full flex items-center justify-between text-[11px] border-t border-white/20 pt-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-brand-pink animate-pulse" />
            <span className="font-semibold text-brand-black uppercase tracking-wider text-[10px] sm:text-[11px] bg-white/90 px-2 py-0.5 border border-brand-border">
              {activeStageIndex === 6
                ? "Scroll down to enter full commercial store"
                : "Scroll to explore all 7 signature campaigns in motion"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-brand-black bg-white/90 px-2 py-0.5 border border-brand-border">
              PINK &amp; LEMON ATELIER • 7 CAMPAIGNS
            </span>
            <button
              onClick={skipToStorefront}
              className="text-[10px] font-bold text-brand-lemon hover:text-white uppercase tracking-wider underline underline-offset-2"
            >
              Skip to Store ↓
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// Re-export as Signature3DFashionHero for drop-in compatibility across the entire platform
export { CinematicFashionHero as Signature3DFashionHero };
