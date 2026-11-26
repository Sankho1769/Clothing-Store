/**
 * Pink & Lemon Centralized Motion Tokens
 * Follows Section 6 of Master Engineering Specification
 */

export const MOTION_DURATIONS = {
  instant: 0.1,    // 100ms - micro interactions, button clicks
  hover: 0.2,      // 200ms - hover transitions, border glows
  standard: 0.3,   // 300ms - drawers, modals, accordion reveals
  editorial: 0.6,  // 600ms - editorial campaign image crossfades
  cinematic: 1.2,  // 1200ms - hero garment reveals
} as const;

export const MOTION_EASINGS = {
  // Apple / Luxury editorial cubic bezier
  editorial: [0.16, 1, 0.3, 1] as const,
  // Snappy interface transition
  snappy: [0.25, 0.1, 0.25, 1] as const,
  // Smooth exit
  accelerate: [0.4, 0, 1, 1] as const,
} as const;

export const SPRING_PRESETS = {
  // Bounceless tactile spring for drawers and bottom sheets
  tactile: {
    type: "spring" as const,
    stiffness: 350,
    damping: 35,
    mass: 0.8,
  },
  // Fluid subtle spring for interactive cards
  fluid: {
    type: "spring" as const,
    stiffness: 200,
    damping: 24,
  },
} as const;

// Reusable Framer Motion Variants with Reduced-Motion Fallback
export const fadeInVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: MOTION_DURATIONS.standard, ease: MOTION_EASINGS.editorial },
  },
};

export const drawerVariants = {
  closed: {
    x: "100%",
    transition: SPRING_PRESETS.tactile,
  },
  open: {
    x: 0,
    transition: SPRING_PRESETS.tactile,
  },
};

export const modalVariants = {
  closed: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: MOTION_DURATIONS.instant },
  },
  open: {
    opacity: 1,
    scale: 1,
    transition: { duration: MOTION_DURATIONS.standard, ease: MOTION_EASINGS.editorial },
  },
};
