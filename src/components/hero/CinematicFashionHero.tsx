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
    categoryLabel: "WOMEN'S PARTYWEAR",
    tabLabel: "Partywear",
    name: "The Evening Atelier",
    headline: "Own the Night.",
    supportingStatement: "Midnight Glamour. Sculptural draping and opulent luster designed for unforgettable evenings.",
    description: "Crafted in fluid mulberry wine crepe with cascading asymmetric ruffles, pleated bodice, and hand-set crystal brooch embellishment.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-01-partywear.webp",
    imageAlt: "Women's Partywear Mulberry Silk Evening Gown",
    envImage: "/campaigns/environments/env-01-partywear.webp",
    envOverlay: "bg-gradient-to-t from-[#14020a]/35 via-black/10 to-[#0c0106]/20 backdrop-blur-[0.5px]",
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
    categoryLabel: "MEN'S FORMALWEAR",
    tabLabel: "Formalwear",
    name: "The Sartorial Lounge",
    headline: "Dress to Impress.",
    supportingStatement: "Three-piece formal suiting engineered with bespoke precision.",
    description: "Rich burgundy tuxedo with contrasting black satin shawl lapels, double-breasted vest, tailored slim trousers, and gold pocket watch chain.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-02-formalwear.webp",
    imageAlt: "Men's Formalwear Burgundy Three-Piece Tuxedo",
    envImage: "/campaigns/environments/env-02-formalwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060b14]/35 via-black/10 to-[#02050e]/20 backdrop-blur-[0.5px]",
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
    categoryLabel: "WOMEN'S ACTIVEWEAR",
    tabLabel: "Activewear",
    name: "The Movement Studio",
    headline: "Move Your Way.",
    supportingStatement: "Engineered compression activewear with ergonomic motion-flex seams.",
    description: "Performance zip-track jacket paired with high-rise contoured leggings featuring signature neon pink and lemon aerodynamic piping.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-03-activewear.webp",
    imageAlt: "Women's Activewear Athletic Set Model",
    envImage: "/campaigns/environments/env-03-activewear.webp",
    envOverlay: "bg-gradient-to-t from-[#0a101f]/30 via-black/10 to-[#070b16]/20 backdrop-blur-[0.5px]",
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
    envOverlay: "bg-gradient-to-t from-[#08080a]/35 via-black/10 to-[#050506]/20 backdrop-blur-[0.5px]",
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
    categoryLabel: "WOMEN'S FORMALWEAR",
    tabLabel: "Blazers",
    name: "The Executive Suite",
    headline: "Confidence in Style.",
    supportingStatement: "Sharp tailoring and commanding proportions for the modern atelier wardrobe.",
    description: "Rich plum tailored pantsuit with gilded emblem buttons, belted high-waist trousers, ivory silk shirt, and structured cream leather tote.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-05-womens-formal.webp",
    imageAlt: "Women's Formalwear Plum Blazer Pantsuit Model",
    envImage: "/campaigns/environments/env-05-womens-formal.webp",
    envOverlay: "bg-gradient-to-t from-[#0d0517]/35 via-black/10 to-[#07020d]/20 backdrop-blur-[0.5px]",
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
    categoryLabel: "WINTERWEAR",
    tabLabel: "Winterwear",
    name: "The Alpine Edit",
    headline: "Embrace the Season.",
    supportingStatement: "Technical cold-weather protection with sumptuous tactile textures.",
    description: "Deep burgundy hooded expedition parka with plush faux-fur trim, cable-knit turtleneck, plaid wool scarf, and rugged shearling-lined boots.",
    modelPosition: "right",
    imageSrc: "/campaigns/campaign-06-winterwear.webp",
    imageAlt: "Winterwear Hooded Parka Model",
    envImage: "/campaigns/environments/env-06-winterwear.webp",
    envOverlay: "bg-gradient-to-t from-[#060e1d]/30 via-black/10 to-[#040812]/20 backdrop-blur-[0.5px]",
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
    categoryLabel: "THE KIDS EDIT",
    tabLabel: "Kids",
    name: "The Kids Edit",
    headline: "Little Explorers. Big Style.",
    supportingStatement: "Big adventures begin with little moments.",
    description: "Coordinated winter puffer jackets, playful knit beanies, wool-blend skirts, and durable playwear engineered for warm, joyous freedom.",
    modelPosition: "left",
    imageSrc: "/campaigns/campaign-07-kids.webp",
    imageAlt: "The Kids Edit Coordinated Navy and Yellow Winter Outfits",
    envImage: "/campaigns/environments/env-07-kids.webp",
    envOverlay: "bg-gradient-to-t from-[#0b1329]/25 via-transparent to-[#0f172a]/15 backdrop-blur-[0.5px]",
    ctaText: "Shop Kids",
    ctaHref: "/kids",
    theme: "Modern playful adventure playground",
    accentColor: "#FFE51A",
    badgeBg: "bg-brand-lemon",
    badgeText: "text-brand-black",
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
    else if (p < 0.285) setActiveStageIndex(1);
    else if (p < 0.445) setActiveStageIndex(2);
    else if (p < 0.605) setActiveStageIndex(3);
    else if (p < 0.765) setActiveStageIndex(4);
    else if (p < 0.925) setActiveStageIndex(5);
    else setActiveStageIndex(6);
  });

  // =========================================================================
  // STRICT 7-PHASE CHOREOGRAPHY ENGINE (PHASES A THROUGH G)
  // =========================================================================
  // Transition Intervals (W = 0.1100 per transition):
  // T0 (0 -> 1): [0.0700, 0.1800], mid = 0.1250 (Left -> Right)
  // T1 (1 -> 2): [0.2300, 0.3400], mid = 0.2850 (Right -> Left)
  // T2 (2 -> 3): [0.3900, 0.5000], mid = 0.4450 (Left -> Right)
  // T3 (3 -> 4): [0.5500, 0.6600], mid = 0.6050 (Right -> Left)
  // T4 (4 -> 5): [0.7100, 0.8200], mid = 0.7650 (Left -> Right)
  // T5 (5 -> 6): [0.8700, 0.9800], mid = 0.9250 (Right -> Left)
  // =========================================================================

  // 1. FOREGROUND CONTENT OPACITIES & TRANSLATIONS (Strict Content Exit Phase A & Reveal Phase G)
  const textOp0 = useTransform(scrollYProgress, [0.00, 0.0700, 0.0865], [1, 1, 0]);
  const textOp1 = useTransform(scrollYProgress, [0.1690, 0.1800, 0.2300, 0.2465], [0, 1, 1, 0]);
  const textOp2 = useTransform(scrollYProgress, [0.3290, 0.3400, 0.3900, 0.4065], [0, 1, 1, 0]);
  const textOp3 = useTransform(scrollYProgress, [0.4890, 0.5000, 0.5500, 0.5665], [0, 1, 1, 0]);
  const textOp4 = useTransform(scrollYProgress, [0.6490, 0.6600, 0.7100, 0.7265], [0, 1, 1, 0]);
  const textOp5 = useTransform(scrollYProgress, [0.8090, 0.8200, 0.8700, 0.8865], [0, 1, 1, 0]);
  const textOp6 = useTransform(scrollYProgress, [0.9690, 0.9800, 1.00], [0, 1, 1]);
  const textOpacities = [textOp0, textOp1, textOp2, textOp3, textOp4, textOp5, textOp6];

  const textY0 = useTransform(scrollYProgress, [0.00, 0.0700, 0.0865], [0, 0, -20]);
  const textY1 = useTransform(scrollYProgress, [0.1690, 0.1800, 0.2300, 0.2465], [20, 0, 0, -20]);
  const textY2 = useTransform(scrollYProgress, [0.3290, 0.3400, 0.3900, 0.4065], [20, 0, 0, -20]);
  const textY3 = useTransform(scrollYProgress, [0.4890, 0.5000, 0.5500, 0.5665], [20, 0, 0, -20]);
  const textY4 = useTransform(scrollYProgress, [0.6490, 0.6600, 0.7100, 0.7265], [20, 0, 0, -20]);
  const textY5 = useTransform(scrollYProgress, [0.8090, 0.8200, 0.8700, 0.8865], [20, 0, 0, -20]);
  const textY6 = useTransform(scrollYProgress, [0.9690, 0.9800, 1.00], [20, 0, 0]);
  const textYTransforms = [textY0, textY1, textY2, textY3, textY4, textY5, textY6];

  // 2. MODEL OPACITIES (Central Transition Hand-off at u = 0.50 with Smooth Matched Crossfade)
  const mOp0 = useTransform(scrollYProgress, [0.00, 0.1180, 0.1320], [1, 1, 0]);
  const mOp1 = useTransform(scrollYProgress, [0.1180, 0.1320, 0.2780, 0.2920], [0, 1, 1, 0]);
  const mOp2 = useTransform(scrollYProgress, [0.2780, 0.2920, 0.4380, 0.4520], [0, 1, 1, 0]);
  const mOp3 = useTransform(scrollYProgress, [0.4380, 0.4520, 0.5980, 0.6120], [0, 1, 1, 0]);
  const mOp4 = useTransform(scrollYProgress, [0.5980, 0.6120, 0.7580, 0.7720], [0, 1, 1, 0]);
  const mOp5 = useTransform(scrollYProgress, [0.7580, 0.7720, 0.9180, 0.9320], [0, 1, 1, 0]);
  const mOp6 = useTransform(scrollYProgress, [0.9180, 0.9320, 1.00], [0, 1, 1]);
  const modelOpacities = [mOp0, mOp1, mOp2, mOp3, mOp4, mOp5, mOp6];

  // 3. MODEL LATERAL X TRANSLATION (Anticipation -> Move to Centre -> Move to Opposite Flank -> Settle)
  const xL = isMobile ? "0vw" : "-26vw";
  const xLAntic = isMobile ? "0vw" : "-28.5vw";
  const xR = isMobile ? "0vw" : "26vw";
  const xRAntic = isMobile ? "0vw" : "28.5vw";
  const xC = "0vw";

  const mX0 = useTransform(
    scrollYProgress,
    [0.00, 0.0700, 0.0865, 0.1030, 0.1250],
    [xL, xL, xL, xLAntic, xC]
  );
  const mX1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1580, 0.1690, 0.2300, 0.2465, 0.2630, 0.2850],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3180, 0.3290, 0.3900, 0.4065, 0.4230, 0.4450],
    [xC, xL, xL, xL, xL, xLAntic, xC]
  );
  const mX3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4780, 0.4890, 0.5500, 0.5665, 0.5830, 0.6050],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6380, 0.6490, 0.7100, 0.7265, 0.7430, 0.7650],
    [xC, xL, xL, xL, xL, xLAntic, xC]
  );
  const mX5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7980, 0.8090, 0.8700, 0.8865, 0.9030, 0.9250],
    [xC, xR, xR, xR, xR, xRAntic, xC]
  );
  const mX6 = useTransform(
    scrollYProgress,
    [0.9250, 0.9580, 0.9690, 1.00],
    [xC, xL, xL, xL]
  );
  const modelXTransforms = [mX0, mX1, mX2, mX3, mX4, mX5, mX6];

  // 4. MODEL ROTATE-Y PERSPECTIVE SPIN (Dynamic 42deg Spin for Clearly Visible Runway Rotation)
  // Phase B: -6deg anticipation -> Phase C: dynamic turn to -42deg at center hand-off -> Phase E: untwist to 0deg
  const mRot0 = useTransform(
    scrollYProgress,
    [0.00, 0.0700, 0.0865, 0.1030, 0.1250],
    [0, 0, 0, 6, -42]
  );
  const mRot1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1580, 0.1690, 0.2300, 0.2465, 0.2630, 0.2850],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3180, 0.3290, 0.3900, 0.4065, 0.4230, 0.4450],
    [-42, 0, 0, 0, 0, 6, -42]
  );
  const mRot3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4780, 0.4890, 0.5500, 0.5665, 0.5830, 0.6050],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6380, 0.6490, 0.7100, 0.7265, 0.7430, 0.7650],
    [-42, 0, 0, 0, 0, 6, -42]
  );
  const mRot5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7980, 0.8090, 0.8700, 0.8865, 0.9030, 0.9250],
    [42, 0, 0, 0, 0, -6, 42]
  );
  const mRot6 = useTransform(
    scrollYProgress,
    [0.9250, 0.9580, 0.9690, 1.00],
    [-42, 0, 0, 0]
  );
  const modelRotTransforms = [mRot0, mRot1, mRot2, mRot3, mRot4, mRot5, mRot6];

  // 4.5. MODEL ROTATE-Z BANKING (Kinetic 3D Banking into Runway Travel Path)
  const mZ0 = useTransform(scrollYProgress, [0.00, 0.0865, 0.1030, 0.1250], [0, 0, 1.5, -2.8]);
  const mZ1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1580, 0.2465, 0.2630, 0.2850],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3180, 0.4065, 0.4230, 0.4450],
    [-2.8, 0, 0, 1.5, -2.8]
  );
  const mZ3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4780, 0.5665, 0.5830, 0.6050],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6380, 0.7265, 0.7430, 0.7650],
    [-2.8, 0, 0, 1.5, -2.8]
  );
  const mZ5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7980, 0.8865, 0.9030, 0.9250],
    [2.8, 0, 0, -1.5, 2.8]
  );
  const mZ6 = useTransform(scrollYProgress, [0.9250, 0.9580, 1.00], [-2.8, 0, 0]);
  const modelZBankTransforms = [mZ0, mZ1, mZ2, mZ3, mZ4, mZ5, mZ6];

  // 5. MODEL VERTICAL ARC PATH (Kinetic Arc Path during center travel: Y = -28px lift)
  const mY0 = useTransform(
    scrollYProgress,
    [0.00, 0.0700, 0.1030, 0.1140, 0.1250],
    [0, 0, 0, -28, -28]
  );
  const mY1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1415, 0.1580, 0.1690, 0.2300, 0.2630, 0.2740, 0.2850],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3015, 0.3180, 0.3290, 0.3900, 0.4230, 0.4340, 0.4450],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4615, 0.4780, 0.4890, 0.5500, 0.5830, 0.5940, 0.6050],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6215, 0.6380, 0.6490, 0.7100, 0.7430, 0.7540, 0.7650],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7815, 0.7980, 0.8090, 0.8700, 0.9030, 0.9140, 0.9250],
    [-28, -28, 0, 0, 0, 0, -28, -28]
  );
  const mY6 = useTransform(
    scrollYProgress,
    [0.9250, 0.9415, 0.9580, 0.9690, 1.00],
    [-28, -28, 0, 0, 0]
  );
  const modelYArcTransforms = [mY0, mY1, mY2, mY3, mY4, mY5, mY6];

  // 6. MODEL SCALE (True Volume Preservation: 1.0 -> 0.96 at 42deg profile)
  const mScale0 = useTransform(scrollYProgress, [0.00, 0.0700, 0.1030, 0.1250], [1, 1, 0.99, 0.96]);
  const mScale1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1580, 0.2300, 0.2630, 0.2850],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3180, 0.3900, 0.4230, 0.4450],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4780, 0.5500, 0.5830, 0.6050],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6380, 0.7100, 0.7430, 0.7650],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7980, 0.8700, 0.9030, 0.9250],
    [0.96, 1.0, 1.0, 0.99, 0.96]
  );
  const mScale6 = useTransform(scrollYProgress, [0.9250, 0.9580, 1.00], [0.96, 1.0, 1.0]);
  const modelScaleTransforms = [mScale0, mScale1, mScale2, mScale3, mScale4, mScale5, mScale6];

  // 6.5. MOTION BLUR TRANSFORMS (Conceals Asset Replacement at Central Hand-off with Organic Shutter)
  const mBlur0 = useTransform(scrollYProgress, [0.00, 0.1050, 0.1250], ["blur(0px)", "blur(0px)", "blur(3.5px)"]);
  const mBlur1 = useTransform(
    scrollYProgress,
    [0.1250, 0.1450, 0.2650, 0.2850],
    ["blur(3.5px)", "blur(0px)", "blur(0px)", "blur(3.5px)"]
  );
  const mBlur2 = useTransform(
    scrollYProgress,
    [0.2850, 0.3050, 0.4250, 0.4450],
    ["blur(3.5px)", "blur(0px)", "blur(0px)", "blur(3.5px)"]
  );
  const mBlur3 = useTransform(
    scrollYProgress,
    [0.4450, 0.4650, 0.5850, 0.6050],
    ["blur(3.5px)", "blur(0px)", "blur(0px)", "blur(3.5px)"]
  );
  const mBlur4 = useTransform(
    scrollYProgress,
    [0.6050, 0.6250, 0.7450, 0.7650],
    ["blur(3.5px)", "blur(0px)", "blur(0px)", "blur(3.5px)"]
  );
  const mBlur5 = useTransform(
    scrollYProgress,
    [0.7650, 0.7850, 0.9050, 0.9250],
    ["blur(3.5px)", "blur(0px)", "blur(0px)", "blur(3.5px)"]
  );
  const mBlur6 = useTransform(scrollYProgress, [0.9250, 0.9450, 1.00], ["blur(3.5px)", "blur(0px)", "blur(0px)"]);
  const modelBlurTransforms = [mBlur0, mBlur1, mBlur2, mBlur3, mBlur4, mBlur5, mBlur6];

  // 7. BACKGROUND ENVIRONMENT OPACITIES (Smooth Crossfades at Phase D Central Hand-off)
  const envOp0 = useTransform(scrollYProgress, [0.00, 0.1050, 0.1450], [1, 1, 0]);
  const envOp1 = useTransform(scrollYProgress, [0.1050, 0.1450, 0.2650, 0.3050], [0, 1, 1, 0]);
  const envOp2 = useTransform(scrollYProgress, [0.2650, 0.3050, 0.4250, 0.4650], [0, 1, 1, 0]);
  const envOp3 = useTransform(scrollYProgress, [0.4250, 0.4650, 0.5850, 0.6250], [0, 1, 1, 0]);
  const envOp4 = useTransform(scrollYProgress, [0.5850, 0.6250, 0.7450, 0.7850], [0, 1, 1, 0]);
  const envOp5 = useTransform(scrollYProgress, [0.7450, 0.7850, 0.9050, 0.9450], [0, 1, 1, 0]);
  const envOp6 = useTransform(scrollYProgress, [0.9050, 0.9450, 1.00], [0, 1, 1]);
  const envOpacities = [envOp0, envOp1, envOp2, envOp3, envOp4, envOp5, envOp6];

  // Parallax subtle camera drift for background environments
  const envParallax = useTransform(scrollYProgress, [0, 1], ["0%", "-6%"]);

  // Winterwear drifting snow opacity
  const winterSnowOpacity = useTransform(scrollYProgress, [0.72, 0.77, 0.84, 0.88], [0, 1, 1, 0]);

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
  // ACCESSIBLE FALLBACK FOR PREFERS-REDUCED-MOTION (No Redundant Tabs)
  // =========================================================================
  if (prefersReducedMotion) {
    return (
      <section
        aria-label="Spring / Summer 2026 Seven-Stage Cinematic Fashion Runway"
        className="relative w-full bg-neutral-950 border-b border-brand-border overflow-hidden"
      >
        <div className="relative w-full min-h-[680px] flex flex-col justify-between">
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
                  {activeStage.headline}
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
                <div className="pt-2 flex items-center gap-4">
                  <Link
                    href={activeStage.ctaHref}
                    className="min-h-[48px] px-8 py-3.5 bg-brand-pink hover:bg-brand-black text-white text-xs font-bold uppercase tracking-widest transition-all shadow-subtle inline-flex items-center gap-2"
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
                  className="w-full h-full object-cover object-center filter brightness-[0.88] contrast-[1.02]"
                  loading="eager"
                />
              </motion.div>
              <div className={`absolute inset-0 ${stage.envOverlay}`} />

              {/* Stage-Specific Art-Directed Atmospheric Effects */}
              {stage.id === "partywear" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full bg-brand-pink/25 blur-3xl animate-pulse" style={{ animationDuration: '6s' }} />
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
                  <div className="absolute top-1/3 right-1/4 w-[450px] h-[450px] rounded-full bg-amber-500/15 blur-3xl" />
                </div>
              )}

              {stage.id === "activewear" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-10 left-10 w-[550px] h-[550px] rounded-full bg-brand-pink/15 blur-3xl" />
                  <div className="absolute bottom-10 right-10 w-[450px] h-[450px] rounded-full bg-brand-lemon/15 blur-3xl" />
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
                  <div className="absolute top-1/4 right-1/4 w-[450px] h-[450px] rounded-full bg-brand-lemon/10 blur-3xl" />
                  <div className="absolute inset-0 opacity-10 bg-[linear-gradient(45deg,#FFE51A_1px,transparent_1px)] bg-[size:48px_48px]" />
                </div>
              )}

              {stage.id === "womens-formal" && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-0 left-1/4 w-1/2 h-full bg-gradient-to-r from-purple-900/20 via-transparent to-purple-900/20" />
                  <div className="absolute bottom-1/4 left-1/3 w-[500px] h-[500px] rounded-full bg-purple-500/15 blur-3xl" />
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
                  <div className="absolute bottom-10 right-1/4 w-[500px] h-[500px] rounded-full bg-sky-400/15 blur-3xl" />
                </motion.div>
              )}

              {stage.id === "kids-fashion" && (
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
          ))}

          {/* ================================================================= */}
          {/* 2. CHOREOGRAPHED FASHION MODEL TURNTABLE (Safe Frame & Headroom)  */}
          {/* ================================================================= */}
          <div className="absolute inset-x-0 top-20 sm:top-24 bottom-6 sm:bottom-8 flex items-end justify-center pointer-events-none z-20">
            {SEVEN_CAMPAIGNS.map((stage, idx) => {
              const isKids = stage.id === "kids-fashion";
              const isWinter = stage.id === "winterwear";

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
                    filter: modelBlurTransforms[idx],
                    transformStyle: "preserve-3d",
                  }}
                  className="absolute inset-y-0 flex flex-col items-center justify-end select-none"
                >
                  {/* Grounded Floor Contact Shadow */}
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] max-w-[340px] h-6 bg-black/60 blur-md rounded-[100%] pointer-events-none z-0" />
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[46%] max-w-[220px] h-3.5 bg-black/80 blur-[3px] rounded-[100%] pointer-events-none z-0" />

                  {/* High-Resolution Model Image with Garment-Specific Framing & Guaranteed Headroom */}
                  <img
                    src={stage.imageSrc}
                    alt={stage.imageAlt}
                    className={`relative z-10 w-auto object-contain object-bottom drop-shadow-[0_25px_40px_rgba(0,0,0,0.7)] select-none pointer-events-none ${
                      isKids
                        ? "max-h-[82%] max-w-[44vw] lg:max-w-[40vw]"
                        : isWinter
                        ? "max-h-[88%] max-w-[85vw] sm:max-w-[50vw] lg:max-w-[42vw]"
                        : "max-h-[93%] max-w-[85vw] sm:max-w-[50vw] lg:max-w-[42vw]"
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
              const isCurrent = activeStageIndex === idx;

              return (
                <motion.div
                  key={`text-${stage.id}`}
                  style={{
                    opacity: textOpacities[idx],
                    y: textYTransforms[idx],
                  }}
                  aria-hidden={!isCurrent}
                  className={`absolute inset-x-4 sm:inset-x-8 lg:inset-x-auto max-w-md lg:max-w-lg p-6 sm:p-7 rounded-2xl bg-black/45 backdrop-blur-md border border-white/10 shadow-2xl space-y-3.5 ${
                    isCurrent ? "pointer-events-auto" : "pointer-events-none"
                  } ${
                    isLeftModel
                      ? "lg:right-8 xl:right-16 text-left"
                      : "lg:left-8 xl:left-16 text-left"
                  }`}
                >
                  {/* 1. Collection Label Badge */}
                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 ${stage.badgeBg} ${stage.badgeText} text-[10px] sm:text-xs font-bold tracking-widest uppercase shadow-subtle`}
                    >
                      <Sparkles size={12} />
                      <span>
                        SPRING / SUMMER 2026 COLLECTION • {stage.stageNumber} OF 07
                      </span>
                    </div>
                  </div>

                  {/* 2. Main Campaign Headline (Clean & Coherent) */}
                  <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.08] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                    {stage.headline}
                  </h1>

                  {/* 3. Short Supporting Statement */}
                  <p className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]">
                    {stage.supportingStatement}
                  </p>

                  {/* 4. One Primary Shopping CTA Button (48px Touch Target) */}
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

            {/* Immediately accessible Skip to Store Shortcut */}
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
