/**
 * Centralized Motion Design System Tokens & Animation Principles
 * Pink & Lemon Luxury Fashion Platform
 *
 * Implements the 10 approved motion design principles:
 * 01. Squash & Stretch — Controlled deformation preserving garment volume & micro-interaction tactile feedback
 * 02. Anticipation / Wind-up — Brief preparation movement prior to major sweeps & camera zooms
 * 03. Staging the Focus — Intentional composition, clear visual zones, 35-45% desktop viewport garment scale
 * 04. Pose to Pose — Deterministic keyframe definitions across 0%, 10%, 25%, 40%, 50%, 60%, 75%, 90%, 100%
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
  // Standard slow-in, slow-out for smooth commercial transitions
  slowInSlowOut: [0.4, 0.0, 0.2, 1.0] as const,
  // Anticipation curve with slight opposite wind-up
  anticipate: [0.36, 0.0, 0.66, -0.56] as const,
  // Snappy deceleration for immediate customer feedback
  snappyDecel: [0.0, 0.0, 0.2, 1.0] as const,
  // Gentle settling without cartoon bounce
  settle: [0.25, 1.0, 0.5, 1.0] as const,
};

// Principle 01: Squash & Stretch Microinteraction Presets
export const SQUASH_STRETCH = {
  buttonPress: { scale: 0.97, transition: { duration: 0.1 } },
  wishlistHeart: { scale: 1.18, transition: { duration: 0.18, ease: "easeOut" } },
  quickAddBounce: { scale: 1.04, transition: { duration: 0.15 } },
};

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
  // 0% — Stage 1: Style in Motion (Initial Pose, Left 38% screen width)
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
    stageLabel: "01 MOTION",
  },
  // 10% — Principle 02 (Anticipation / Wind-up): subtle reverse nudge preparing for sweep
  {
    scrollProgress: 0.10,
    stage: 0,
    x: -1.38,
    y: -0.02,
    z: -0.05,
    rotX: 0.02,
    rotY: 0.22, // Slight inward wind-up before turn
    rotZ: 0.01,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "01 MOTION",
  },
  // 25% — Stage 2: Made to Move (Principle 07: Moving in Arcs, mid-air apex)
  {
    scrollProgress: 0.25,
    stage: 1,
    x: -0.25,
    y: 0.12, // Arc lift
    z: 0.10, // Parallax forward depth
    rotX: -0.04,
    rotY: 1.65, // 90° profile
    rotZ: -0.02,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "02 ANGLE",
  },
  // 40% — Stage 2: Rear Tailoring settling on the right
  {
    scrollProgress: 0.40,
    stage: 1,
    x: 1.15,
    y: 0.04,
    z: 0.0,
    rotX: 0.02,
    rotY: 3.14, // 180° full back tailoring
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "02 ANGLE",
  },
  // 50% — Stage 3: Your Colour, Your Style (Colour transformation to Lemon Yellow)
  {
    scrollProgress: 0.50,
    stage: 2,
    x: 1.35,
    y: 0.0,
    z: 0.0,
    rotX: 0.04,
    rotY: 3.42,
    rotZ: 0.01,
    scale: 1.70,
    colorHex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
    stageLabel: "03 COLOUR",
  },
  // 60% — Stage 3: Dynamic 3/4 turn showcasing Lemon Yellow contour
  {
    scrollProgress: 0.60,
    stage: 2,
    x: 1.25,
    y: -0.04,
    z: 0.0,
    rotX: 0.05,
    rotY: 4.25,
    rotZ: 0.0,
    scale: 1.70,
    colorHex: "#FFE51A",
    bgWash: "bg-[#FEFCE8]",
    stageLabel: "03 COLOUR",
  },
  // 75% — Stage 4: A Closer Look (Camera moves close, macro fabric & hardware)
  {
    scrollProgress: 0.75,
    stage: 3,
    x: 0.55,
    y: -0.38, // Moves down to focus on chest and collar
    z: 0.15,
    rotX: 0.14,
    rotY: 4.99,
    rotZ: 0.0,
    scale: 2.25, // Zoom
    colorHex: "#FFFFFF",
    bgWash: "bg-white",
    stageLabel: "04 DETAILS",
  },
  // 90% — Stage 4: Heavy-gauge zipper glide and collar clasp detail
  {
    scrollProgress: 0.90,
    stage: 3,
    x: 0.10,
    y: -0.48,
    z: 0.18,
    rotX: 0.16,
    rotY: 5.18,
    rotZ: 0.0,
    scale: 2.45, // Full macro
    colorHex: "#FFFFFF",
    bgWash: "bg-white",
    stageLabel: "04 DETAILS",
  },
  // 100% — Stage 5: Ready to Wear (Collection Finale composition, centered hero)
  {
    scrollProgress: 1.0,
    stage: 4,
    x: 0.0,
    y: 0.0,
    z: 0.0,
    rotX: 0.0,
    rotY: 0.0, // Resets cleanly to front hero orientation
    rotZ: 0.0,
    scale: 1.65,
    colorHex: "#F43F91",
    bgWash: "bg-[#FFF0F6]",
    stageLabel: "05 FINALE",
  },
];

/**
 * Principle 04 & 07: Interpolate between declarative keyframes using smooth hermite/spline curves
 */
export function interpolateHeroKeyframes(progress: number, isMobile: boolean, isTablet: boolean): GarmentPose {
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

  // Basic linear interpolation helper
  const lerp = (a: number, b: number) => a + (b - a) * easedT;

  let x = lerp(k1.x, k2.x);
  let y = lerp(k1.y, k2.y);
  let z = lerp(k1.z, k2.z);
  let rotX = lerp(k1.rotX, k2.rotX);
  let rotY = lerp(k1.rotY, k2.rotY);
  let rotZ = lerp(k1.rotZ, k2.rotZ);
  let scale = lerp(k1.scale, k2.scale);

  // Responsive device adjustments
  if (isMobile) {
    x = 0; // Centered on mobile
    scale = scale * 0.82;
    if (k1.stage < 3) {
      y = 0.25;
    } else if (k1.stage === 3) {
      y = -0.15;
    } else {
      y = 0.20;
    }
  } else if (isTablet) {
    x = x * 0.65;
    scale = scale * 0.88;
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
