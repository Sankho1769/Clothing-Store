/**
 * Centralized Motion Design System Tokens & Animation Principles
 * Pink & Lemon Luxury Fashion Platform
 *
 * Implements the 10 approved motion design principles across a Multi-Garment Runway:
 * 01. Squash & Stretch — Controlled deformation preserving physical garment volume & micro-interaction tactile feedback
 * 02. Anticipation / Wind-up — Brief preparation movement prior to major sweeps & camera zooms
 * 03. Staging the Focus — Intentional composition, clear visual zones, 35-45% desktop viewport garment scale
 * 04. Pose to Pose — Deterministic keyframe definitions across all multi-garment stages
 * 05. Follow Through — Restrained inertia and settling damping on garment orientation and secondary panels
 * 06. Slow In, Slow Out — Cubic bezier curves and framerate-independent lerp damping
 * 07. Moving in Arcs — Parametric sinusoidal/spline trajectories for garment translation and camera paths
 * 08. Secondary Action — Coordinated typography reveals, background washes, soft contact shadow drift
 * 09. Snappy Timing — Immediate interaction feedback (80-150ms UI microinteractions, 250ms drawers)
 * 10. Exaggerated Feedback — Recognizable confirmation on bag, wishlist, and color selection actions
 */

// Principle 09: Snappy Timing Tokens (in milliseconds)
export const MOTION_DURATIONS = {
  instant: 80,       // Micro-interactions (press down, active touch)
  snappy: 150,       // Hover transitions, colorway swatches, pill switches
  standard: 250,     // Tooltips, dropdown menus, subtle cards
  drawer: 320,       // Slide-over bag, filter drawer, modals
  editorial: 550,    // Hero background washes, typography crossfades
} as const;

// Principle 06: Slow In, Slow Out Easing Tokens
export const MOTION_EASINGS = {
  slowInSlowOut: [0.4, 0.0, 0.2, 1.0] as const,
  anticipate: [0.36, 0.0, 0.66, -0.56] as const,
  snappyDecel: [0.0, 0.0, 0.2, 1.0] as const,
  settle: [0.25, 1.0, 0.5, 1.0] as const,
};

// Principle 01: Squash & Stretch Microinteraction Presets
export const SQUASH_STRETCH = {
  buttonPress: { scale: 0.97, transition: { duration: 0.1 } },
  wishlistHeart: { scale: 1.18, transition: { duration: 0.18, ease: "easeOut" } },
  quickAddBounce: { scale: 1.04, transition: { duration: 0.15 } },
};

/**
 * Multi-Garment Stage Configuration Interface
 * Configurable garment collection supporting future seasonal updates
 */
export interface GarmentStageConfig {
  id: string;
  stageIndex: number;
  stageNumber: string;
  categoryTag: string;
  headline: string;
  italicWord: string;
  subheadline: string;
  description: string;
  department: "women" | "men" | "kids" | "all";
  ctaText: string;
  ctaHref: string;
  modelFile: string;
  baseScale: number;
  baseColorHex: string;
  bgWash: string;
  accentBadge: string;
  material: {
    roughness: number;
    metalness: number;
    envMapIntensity: number;
  };
  dynamics: {
    swayFrequency: number;
    swayIntensity: number;
    squashFactor: number;
    rotationSpeed: number;
  };
}

/**
 * 5 Approved Multi-Garment Runway Stages
 */
export const GARMENT_STAGES: GarmentStageConfig[] = [
  // Stage 1: Everyday Elegance (Contemporary Blazer / Sculptural Jacket)
  {
    id: "everyday-elegance",
    stageIndex: 0,
    stageNumber: "01",
    categoryTag: "WOMEN'S ATELIER • CONTEMPORARY TAILORING",
    headline: "Everyday",
    italicWord: "Elegance.",
    subheadline: "Contemporary Tailored Blazer & Sculptural Jacket",
    description:
      "Designed for seamless day-to-evening dressing with architectural shoulder definition, subtle waist tapering, and signature matte woven twill.",
    department: "women",
    ctaText: "SHOP BLAZERS",
    ctaHref: "/shop?category=tailoring&department=women",
    modelFile: "/models/clothing_jacket.glb",
    baseScale: 1.50,
    baseColorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    accentBadge: "bg-brand-pink text-white",
    material: {
      roughness: 0.82,
      metalness: 0.03,
      envMapIntensity: 0.35,
    },
    dynamics: {
      swayFrequency: 1.2,
      swayIntensity: 0.015,
      squashFactor: 1.025,
      rotationSpeed: 1.0,
    },
  },
  // Stage 2: Dress to Impress (Complete Men's Formal Suit & Trousers)
  {
    id: "dress-to-impress",
    stageIndex: 1,
    stageNumber: "02",
    categoryTag: "MEN'S SARTORIAL • COMPLETE FORMAL SUITING",
    headline: "Dress to",
    italicWord: "Impress.",
    subheadline: "Complete Men's Formal Suit & Tailored Trousers",
    description:
      "Two-piece virgin wool suiting with sharp peak lapels and tailored pressed trousers cut for commanding poise, immaculate drape, and timeless formal refinement.",
    department: "men",
    ctaText: "SHOP FORMAL SUITS",
    ctaHref: "/shop?category=tailoring&department=men",
    modelFile: "/models/clothing_formal_suit.glb",
    baseScale: 1.05,
    baseColorHex: "#1E242B",
    bgWash: "bg-[#F1F5F9]",
    accentBadge: "bg-slate-900 text-white",
    material: {
      roughness: 0.74,
      metalness: 0.02,
      envMapIntensity: 0.30,
    },
    dynamics: {
      swayFrequency: 0.8,
      swayIntensity: 0.005,
      squashFactor: 1.01,
      rotationSpeed: 0.8,
    },
  },
  // Stage 3: Made for the Occasion (Silk Evening Gown & Party Dress)
  {
    id: "made-for-occasion",
    stageIndex: 2,
    stageNumber: "03",
    categoryTag: "EVENINGWEAR • COUTURE SILHOUETTES",
    headline: "Made for the",
    italicWord: "Occasion.",
    subheadline: "Silk Party Dresses & Column Evening Gowns",
    description:
      "Fluid bias-cut silk and delicate pleating designed to float with every movement, catching radiant ambient light with effortless poise.",
    department: "women",
    ctaText: "SHOP PARTY DRESSES",
    ctaHref: "/shop?category=dresses&department=women",
    modelFile: "/models/clothing_dress.glb",
    baseScale: 1.20,
    baseColorHex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
    accentBadge: "bg-brand-lemon text-brand-black",
    material: {
      roughness: 0.50,
      metalness: 0.06,
      envMapIntensity: 0.65,
    },
    dynamics: {
      swayFrequency: 1.8,
      swayIntensity: 0.045,
      squashFactor: 1.02,
      rotationSpeed: 1.1,
    },
  },
  // Stage 4: Style Without Rules (Coordinated Streetwear Hoodie & Denim)
  {
    id: "style-without-rules",
    stageIndex: 3,
    stageNumber: "04",
    categoryTag: "CONTEMPORARY STREETWEAR • RELAXED FIT",
    headline: "Style Without",
    italicWord: "Rules.",
    subheadline: "Coordinated Boxy Hoodie & Relaxed Denim",
    description:
      "Engineered 480gsm organic cotton loopback with drop-shoulder ease paired with relaxed straight-leg denim for uncompromising urban posture.",
    department: "all",
    ctaText: "SHOP STREETWEAR",
    ctaHref: "/shop?category=outerwear",
    modelFile: "/models/clothing_streetwear_outfit.glb",
    baseScale: 1.05,
    baseColorHex: "#475569",
    bgWash: "bg-[#FAF5FF]",
    accentBadge: "bg-purple-900 text-white",
    material: {
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.25,
    },
    dynamics: {
      swayFrequency: 2.2,
      swayIntensity: 0.02,
      squashFactor: 1.03,
      rotationSpeed: 1.3,
    },
  },
  // Stage 5: Style for Everyone (Junior Coordinated Tee & Shorts)
  {
    id: "style-for-everyone",
    stageIndex: 4,
    stageNumber: "05",
    categoryTag: "JUNIOR ATELIER • FAMILY LUXURY",
    headline: "Style for",
    italicWord: "Everyone.",
    subheadline: "Junior Coordinated Tee & Playwear Shorts",
    description:
      "Breathable organic cotton essentials and weather-ready playwear tailored for active comfort, resilience, and uninhibited everyday joy.",
    department: "kids",
    ctaText: "SHOP KIDS",
    ctaHref: "/shop?department=kids",
    modelFile: "/models/clothing_kids_outfit.glb",
    baseScale: 1.30,
    baseColorHex: "#F43F91",
    bgWash: "bg-[#FFFBEB]",
    accentBadge: "bg-amber-500 text-white",
    material: {
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.30,
    },
    dynamics: {
      swayFrequency: 1.5,
      swayIntensity: 0.025,
      squashFactor: 1.025,
      rotationSpeed: 1.0,
    },
  },
];

/**
 * Seamless crossfade opacities for all 5 garments.
 * At all scroll progress values, sum of opacities === 1.0.
 */
export function getGarmentOpacities(progress: number): number[] {
  const p = Math.min(Math.max(progress, 0), 1);
  const boundaries = [
    [0.0, 0.17, 0.23],
    [0.17, 0.37, 0.43],
    [0.37, 0.57, 0.63],
    [0.57, 0.77, 0.83],
    [0.77, 1.0, 1.0],
  ];

  return boundaries.map(([startT, coreEnd, endT], i) => {
    if (i === 0) {
      if (p <= coreEnd) return 1;
      if (p >= endT) return 0;
      const u = (p - coreEnd) / (endT - coreEnd);
      return Math.cos((u * Math.PI) / 2) ** 2;
    }
    if (i === boundaries.length - 1) {
      if (p < startT) return 0;
      const prevEnd = boundaries[i - 1][1];
      const prevEndT = boundaries[i - 1][2];
      if (p <= prevEndT) {
        const u = (p - prevEnd) / (prevEndT - prevEnd);
        return Math.sin((u * Math.PI) / 2) ** 2;
      }
      return 1;
    }
    const prevCoreEnd = boundaries[i - 1][1];
    const prevEndT = boundaries[i - 1][2];
    if (p < prevCoreEnd) return 0;
    if (p < prevEndT) {
      const u = (p - prevCoreEnd) / (prevEndT - prevCoreEnd);
      return Math.sin((u * Math.PI) / 2) ** 2;
    }
    if (p <= coreEnd) return 1;
    if (p < endT) {
      const u = (p - coreEnd) / (endT - coreEnd);
      return Math.cos((u * Math.PI) / 2) ** 2;
    }
    return 0;
  });
}

/**
 * Active stage index resolver for content synchronization
 */
export function getActiveStageIndex(progress: number): number {
  if (progress < 0.20) return 0;
  if (progress < 0.40) return 1;
  if (progress < 0.60) return 2;
  if (progress < 0.80) return 3;
  return 4;
}

// Principle 04: Pose-to-Pose Declarative 3D Hero Keyframes
export interface GarmentPose {
  scrollProgress: number; // 0.0 to 1.0
  stage: number;          // 0 to 4
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  colorHex: string;
  bgWash: string;
  stageLabel: string;
}

export const HERO_KEYFRAMES: GarmentPose[] = [
  // 0% — Stage 1: Everyday Elegance (Blazer, Left Zone anchor x = -1.35)
  {
    scrollProgress: 0.0,
    stage: 0,
    x: -1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.03,
    rotY: 0.28,
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "01 ELEGANCE",
  },
  // 10% — Principle 02 (Anticipation / Wind-up): subtle reverse nudge
  {
    scrollProgress: 0.10,
    stage: 0,
    x: -1.38,
    y: -0.02,
    z: -0.05,
    rotX: 0.02,
    rotY: 0.22,
    rotZ: 0.01,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "01 ELEGANCE",
  },
  // 20% — Transition to Stage 2 (Dress to Impress: Complete Men's Formal Suit)
  {
    scrollProgress: 0.20,
    stage: 1,
    x: -1.32,
    y: 0.04, // Arc lift
    z: 0.02,
    rotX: -0.02,
    rotY: 1.57, // 90° profile
    rotZ: -0.01,
    scale: 1.65,
    colorHex: "#1E242B",
    bgWash: "bg-[#F1F5F9]",
    stageLabel: "02 FORMAL",
  },
  // 30% — Stage 2: Complete suiting settling in left zone with 180° back drape
  {
    scrollProgress: 0.30,
    stage: 1,
    x: -1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.02,
    rotY: 3.14, // 180° back drape
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#1E242B",
    bgWash: "bg-[#F1F5F9]",
    stageLabel: "02 FORMAL",
  },
  // 40% — Transition to Stage 3 (Made for the Occasion: Silk Party Dress)
  {
    scrollProgress: 0.40,
    stage: 2,
    x: -1.30,
    y: 0.03,
    z: 0.03,
    rotX: 0.03,
    rotY: 4.10,
    rotZ: 0.02,
    scale: 1.70,
    colorHex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
    stageLabel: "03 OCCASION",
  },
  // 50% — Stage 3: Flowing silk gown with radiant Lemon Gold wash in left zone
  {
    scrollProgress: 0.50,
    stage: 2,
    x: -1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.04,
    rotY: 4.85,
    rotZ: 0.01,
    scale: 1.70,
    colorHex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
    stageLabel: "03 OCCASION",
  },
  // 60% — Transition to Stage 4 (Style Without Rules: Coordinated Streetwear)
  {
    scrollProgress: 0.60,
    stage: 3,
    x: -1.38,
    y: 0.04,
    z: 0.04,
    rotX: -0.03,
    rotY: 5.80,
    rotZ: -0.02,
    scale: 1.70,
    colorHex: "#475569",
    bgWash: "bg-[#FAF5FF]",
    stageLabel: "04 STREETWEAR",
  },
  // 70% — Stage 4: Snappy urban streetwear settled in left zone
  {
    scrollProgress: 0.70,
    stage: 3,
    x: -1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.05,
    rotY: 6.45,
    rotZ: 0.0,
    scale: 1.75,
    colorHex: "#475569",
    bgWash: "bg-[#FAF5FF]",
    stageLabel: "04 STREETWEAR",
  },
  // 80% — Transition to Stage 5 (Style for Everyone: Kids' Coordinated Outfit)
  {
    scrollProgress: 0.80,
    stage: 4,
    x: -1.32,
    y: 0.02,
    z: 0.02,
    rotX: 0.02,
    rotY: 7.20,
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFFBEB]",
    stageLabel: "05 EVERYONE",
  },
  // 90% — Stage 5: Junior atelier family luxury preview in left zone
  {
    scrollProgress: 0.90,
    stage: 4,
    x: -1.35,
    y: -0.02,
    z: 0.0,
    rotX: 0.02,
    rotY: 7.85,
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFFBEB]",
    stageLabel: "05 EVERYONE",
  },
  // 100% — Collection Finale release into storefront
  {
    scrollProgress: 1.0,
    stage: 4,
    x: -1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.0,
    rotY: 8.40,
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FAFAFA]",
    stageLabel: "05 EVERYONE",
  },
];

/**
 * Principle 04 & 07: Interpolate between declarative keyframes using smooth hermite/spline curves
 */
export function interpolateHeroKeyframes(
  progress: number,
  isMobile: boolean,
  isTablet: boolean
): GarmentPose {
  const p = Math.min(Math.max(progress, 0), 1);

  // Find surrounding keyframe bracket
  let i = 0;
  while (i < HERO_KEYFRAMES.length - 1 && HERO_KEYFRAMES[i + 1].scrollProgress <= p) {
    i++;
  }

  const k1 = HERO_KEYFRAMES[i];
  const k2 = HERO_KEYFRAMES[Math.min(i + 1, HERO_KEYFRAMES.length - 1)];

  // Local progress between the two keyframes [0, 1]
  const segmentDuration = k2.scrollProgress - k1.scrollProgress;
  const t = segmentDuration > 0 ? (p - k1.scrollProgress) / segmentDuration : 0;

  // Principle 06: Apply smooth S-curve easing (smoothstep: 3t^2 - 2t^3)
  const easedT = t * t * (3 - 2 * t);

  // Linear interpolation helper
  const lerp = (a: number, b: number) => a + (b - a) * easedT;

  let x = lerp(k1.x, k2.x);
  let y = lerp(k1.y, k2.y);
  let z = lerp(k1.z, k2.z);
  let rotX = lerp(k1.rotX, k2.rotX);
  let rotY = lerp(k1.rotY, k2.rotY);
  let rotZ = lerp(k1.rotZ, k2.rotZ);
  let scale = lerp(k1.scale, k2.scale);

  // Responsive device adjustments: strict vertical split on mobile, clear margin on tablet
  if (isMobile) {
    x = 0; // Centered horizontally in top stage
    scale = scale * 0.72;
    y = y * 0.4 + 0.48; // Lifted into top half of viewport
  } else if (isTablet) {
    x = -0.95; // Left flank on tablet
    scale = scale * 0.82;
  }

  return {
    scrollProgress: p,
    stage: k1.stage,
    x,
    y,
    z,
    rotX,
    rotY,
    rotZ,
    scale,
    colorHex: easedT < 0.5 ? k1.colorHex : k2.colorHex,
    bgWash: easedT < 0.5 ? k1.bgWash : k2.bgWash,
    stageLabel: k1.stageLabel,
  };
}

/**
 * 20 Professional Design & Usability Principles
 * Integrated Architecture Matrix
 */

// UX Principle 02: Touch Targets (WCAG 2.2 AA Target Size 2.5.8)
export const TOUCH_TARGETS = {
  minimum: 44,    // Strict minimum 44x44 CSS px for mobile touch targets
  comfortable: 48, // Standard 48x48 CSS px for primary commercial CTAs
  spacing: 8,     // Minimum 8px spacing buffer between adjacent touch targets
} as const;

// UX Principle 02: High-Visibility Focus Ring Indicator
export const FOCUS_INDICATOR =
  "focus-visible:ring-2 focus-visible:ring-brand-pink focus-visible:ring-offset-2 outline-none" as const;

// UX Principle 03: Doherty Threshold Latency Constants (milliseconds)
export const DOHERTY_THRESHOLDS = {
  instant: 80,    // Perceived instant tactile response
  snappy: 150,    // Maximum threshold for microinteractions before perceived lag
  threshold: 400, // Strict Doherty upper limit for system feedback to maintain flow state
} as const;

/**
 * The 20 Principles: Complete Documentation & Governance Structure
 */
export const TWENTY_PRINCIPLES = {
  animation: [
    { id: "A01", name: "Squash & Stretch", description: "Preserves garment volume and provides tactile spring feedback on UI press" },
    { id: "A02", name: "Anticipation", description: "Subtle micro-rotation wind-up before stage translations" },
    { id: "A03", name: "Staging the Focus", description: "Left-zone 3D turntable, right-zone editorial content; 35-45% desktop viewport scale" },
    { id: "A04", name: "Pose to Pose", description: "Deterministic 5-stage runway poses with parametric interpolation" },
    { id: "A05", name: "Follow Through", description: "Restrained physical inertia and settling damping on rotation and drawers" },
    { id: "A06", name: "Slow In / Slow Out", description: "Parametric cubic bezier and smoothstep lerp damping" },
    { id: "A07", name: "Moving in Arcs", description: "Sinusoidal and orbital trajectories for translation and floating dynamics" },
    { id: "A08", name: "Secondary Action", description: "Coordinated typography crossfades, background ambient washes, contact shadows" },
    { id: "A09", name: "Snappy Timing", description: "Sub-150ms microinteractions, 250ms dropdowns, 320ms drawer animations" },
    { id: "A10", name: "Exaggerated Feedback", description: "Clear visual confirmation pulses on bag addition, wishlist toggling, and swatch selection" },
  ],
  uxVisual: [
    { id: "U01", name: "Postel's Law (Robustness)", description: "Liberal inputs (typo tolerance, synonyms, whitespace trim, phone normalization), strict outputs" },
    { id: "U02", name: "Bigger Hit Areas", description: "All interactive elements >= 44x44px touch targets with WCAG 2.2 AA compliant focus indicators" },
    { id: "U03", name: "Doherty Threshold", description: "Immediate feedback < 400ms, skeleton screens, optimistic updates, polite aria-live announcements" },
    { id: "U04", name: "Fitts's Law", description: "Direct Shopping Bypass, mobile sticky bottom purchase bar, large primary action targets" },
    { id: "U05", name: "Frequency of Use", description: "High-frequency actions (Shop, Search, Bag, Wishlist) given top visual prominence" },
    { id: "U06", name: "Hick's Law", description: "Reduced decision fatigue via curated stages, collapsible filters, and single-page checkout" },
    { id: "U07", name: "Jakob's Law", description: "Standard e-commerce mental models for navigation, cart drawer, breadcrumbs, and browser history" },
    { id: "U08", name: "Miller's Law", description: "Chunked information architecture into 5-7 digestible items (accordions, filter sections, stages)" },
    { id: "U09", name: "Solid Drawing in 3D", description: "Physically grounded proportions, PBR materials, rim lighting, contact ground shadows" },
    { id: "U10", name: "Overall Appeal", description: "Signature Pink & Lemon luxury art direction, editorial typography, zero fabricated customer data" },
  ],
} as const;
