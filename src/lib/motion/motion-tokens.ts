import type { BezierDefinition, Transition, Variants } from "framer-motion";

/**
 * AETHER // CV — motion tokens.
 *
 * Every spring, easing curve, duration, stagger and 3D limit used by the studio
 * lives here so the feel of the whole app can be tuned from one file.
 *
 * Rules of the house:
 * - Animate transform / opacity (and clip-path) only; never layout properties.
 * - `will-change` is applied by the motion primitives only while a gesture is
 *   active and cleared when it ends.
 * - The resume sheet, form fields and print output stay flat and crisp: tilt
 *   and parallax are applied to wrappers around cards, never to the sheet.
 */

export type SpringName = "snappy" | "studio" | "gentle" | "detent" | "reveal";

export interface SpringPreset {
  type: "spring";
  stiffness: number;
  damping: number;
  mass: number;
}

export const SPRINGS: Record<SpringName, SpringPreset> = {
  /** Small UI movement: pills, chevrons, indicators. */
  snappy: { type: "spring", stiffness: 520, damping: 34, mass: 0.65 },
  /** Default shared-layout spring (cards, list items, accordion reorder). */
  studio: { type: "spring", stiffness: 380, damping: 32, mass: 0.8 },
  /** Large, calm movement: stage entrances and ambient drift. */
  gentle: { type: "spring", stiffness: 170, damping: 24, mass: 1 },
  /** Button and control detents: fast press, quick settle. */
  detent: { type: "spring", stiffness: 700, damping: 30, mass: 0.55 },
  /**
   * Folding surfaces that change size (accordion bodies). Nearly critically damped
   * (ratio ≈ 0.91): it settles with a whisper of overshoot instead of stopping dead.
   */
  reveal: { type: "spring", stiffness: 340, damping: 32, mass: 0.9 },
};

const bezier = (a: number, b: number, c: number, d: number): BezierDefinition => [a, b, c, d];

/** Cubic-bezier curves. `out` is the house ease for entrances. */
export const EASINGS = {
  out: bezier(0.22, 1, 0.36, 1),
  in: bezier(0.4, 0, 1, 1),
  inOut: bezier(0.65, 0, 0.35, 1),
  linear: bezier(0, 0, 1, 1),
} as const;

/** Durations in seconds. */
export const DURATIONS = {
  instant: 0.12,
  quick: 0.2,
  /** Default entrance / crossfade. */
  base: 0.32,
  /** Panels and view changes. */
  slow: 0.46,
  /** Boot exit and other curtain fades. */
  exit: 0.24,
} as const;

/** Stagger timings in seconds. */
export const STAGGER = {
  /** Tight list cascades (bullets, skills). */
  micro: 0.025,
  /** Card grids and option rows. */
  tight: 0.045,
  /** Boot steps and larger sequences. */
  base: 0.085,
} as const;

/**
 * 3D tilt limits. `maxTiltDeg` is a hard ceiling: TiltCard3D clamps any
 * per-card request to it, so no card can ever rotate further than ±5°.
 */
export const TILT = {
  maxTiltDeg: 5,
  /** Transform perspective for cards (px). */
  perspective: 1400,
  /** Per-card requests below this are honoured; anything above is clamped. */
  themeTiltDeg: 3.5,
  /** Spring that follows the pointer while hovering a card. */
  spring: { stiffness: 260, damping: 22, mass: 0.55 },
  /** Softer spring for the specular glare opacity. */
  glareSpring: { stiffness: 180, damping: 26, mass: 0.6 },
  /** Scale detents applied by the tilt wrapper. */
  hoverScale: 1.018,
  tapScale: 0.985,
} as const;

/** Ambient multi-layer parallax behind the workspace. */
export const SPATIAL = {
  /** Stage depth perspective (px). Keep inside 1200–1600. */
  perspective: 1400,
  /** Pointer-follow spring for the backdrop layers. */
  spring: { stiffness: 60, damping: 20, mass: 0.9 },
  /** Layer travel in px at the viewport edge; higher = closer to the viewer. */
  depth: { aura: 6, beams: 12, grid: 20 },
  /** How far the layers extend past the stage so travel never reveals an edge. */
  bleed: 56,
} as const;

/** Spring-backed press/hover presets for buttons and controls. */
export const DETENTS = {
  press: { scale: 0.96 },
  hover: { scale: 1.025 },
  /** Very subtle lift for wide controls such as segmented buttons. */
  hoverSubtle: { scale: 1.012 },
  transition: SPRINGS.detent,
} as const;

/** Enter/exit for single content blocks (tab panels, toast, frame swaps). */
export const REVEAL = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: (delay = 0): Transition => ({
    duration: DURATIONS.base,
    ease: EASINGS.out,
    delay,
  }),
} as const;

/**
 * List item variants used inside <AnimatePresence mode="popLayout">.
 * Pair with `layout="position"` so siblings glide to their new slots while
 * the removed item pops out of the flow.
 */
export const LIST_ITEM: Variants = {
  initial: { opacity: 0, y: -10, scale: 0.985 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRINGS.studio,
  },
  exit: {
    opacity: 0,
    x: 20,
    scale: 0.97,
    transition: { duration: DURATIONS.quick - 0.04, ease: EASINGS.in },
  },
};

/** Slightly smaller variant for dense rows (bullets, skills). */
export const LIST_ROW: Variants = {
  initial: { opacity: 0, y: -8, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1, transition: SPRINGS.studio },
  exit: {
    opacity: 0,
    x: 18,
    scale: 0.97,
    transition: { duration: DURATIONS.instant + 0.04, ease: EASINGS.in },
  },
};

/** Shared container that cascades its children in. */
export const staggerContainer = (stagger = STAGGER.tight, delay = 0): Variants => ({
  initial: {},
  animate: { transition: { staggerChildren: stagger, delayChildren: delay } },
  exit: { transition: { staggerChildren: stagger * 0.4, staggerDirection: -1 } },
});

/** Child for `staggerContainer`: fades up with the house ease. */
export const staggerChild: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATIONS.base, ease: EASINGS.out } },
  exit: { opacity: 0, y: -8, transition: { duration: DURATIONS.quick, ease: EASINGS.in } },
};
