import type { BezierDefinition, Transition, Variants } from "framer-motion";

/**
 * AETHER // CV — motion tokens.
 *
 * Every spring, easing curve, duration, stagger and 3D limit used by the studio
 * lives here so the feel of the whole app can be tuned from one file.
 *
 * The 3D system ("Depth Deck") is token-driven too: DEPTH holds every
 * perspective and Z offset, TILT the pointer-tracking limits, and DETENTS the
 * tactile hover/press transforms that every button and key shares. Change the
 * feel of the whole studio here, not in components.
 *
 * Rules of the house:
 * - Animate transform / opacity only; never layout properties.
 * - `will-change` is applied by the motion primitives only while a gesture is
 *   active and cleared when it ends.
 * - 3D transforms settle to their flat state at rest so text stays crisp, and
 *   `MotionConfig reducedMotion="user"` strips them for visitors who ask for
 *   less motion (the scale/press fall back to plain opacity/scale fades).
 * - Form fields are never rotated while they hold focus, the resume sheet is
 *   only ever transformed mid view-flip (flat again on the next frame), and
 *   fixed overlays (toast region, modal backdrop) keep their own layer.
 * - Print output is flattened by `resume.css` / the print safety net.
 */

export type SpringName = "snappy" | "studio" | "gentle" | "detent" | "reveal" | "depth";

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
  /** 3D surfaces settling back to rest: pointer tilt, lift and fold (ratio ≈ 0.85). */
  depth: { type: "spring", stiffness: 210, damping: 19, mass: 0.7 },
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
 * 3D depth system. Every perspective and Z offset used by the shell lives
 * here so the whole studio shares one vanishing point.
 */
export const DEPTH = {
  /** Perspective (px) per surface type. Smaller = more dramatic foreshortening. */
  perspective: {
    /** Workspace stage backdrop and room layers. */
    stage: 1400,
    /** Pointer-tracking cards. */
    card: 1100,
    /** Modals, intro and other full-size overlays. */
    overlay: 1500,
    /** Small keys, buttons and switches (matches DETENTS). */
    key: 640,
    /** Boot curtain assembly. */
    boot: 1200,
  },
  /** TranslateZ lifts (px) used when a surface comes forward under the pointer. */
  z: {
    key: 8,
    pill: 10,
    card: 20,
    sheet: 36,
    /** Depth planes behind the content (negative Z, px). */
    mid: 70,
    far: 180,
    back: 320,
  },
} as const;

/**
 * 3D tilt limits. `maxTiltDeg` is a hard ceiling: TiltCard3D clamps any
 * per-card request to it, so no card can ever rotate further than ±10°.
 * Small control cards pass a smaller request (`themeTiltDeg`, `cardTiltDeg`);
 * the ceiling only exists so a bad call site cannot tip a surface over.
 */
export const TILT = {
  maxTiltDeg: 10,
  /** Transform perspective for the resume view flip (px). */
  perspective: 1400,
  /** Per-card requests below this are honoured; anything above is clamped. */
  themeTiltDeg: 6,
  /** Score / hero cards: a little deeper than control cards, below the ceiling. */
  heroTiltDeg: 8.5,
  /** Closed accordion headers: restrained so rows never feel loose. */
  cardTiltDeg: 5,
  /** Spring that follows the pointer while hovering a card. */
  spring: { stiffness: 240, damping: 20, mass: 0.6 },
  /** Softer spring for the specular glare opacity. */
  glareSpring: { stiffness: 180, damping: 26, mass: 0.6 },
  /** Spring for the Z lift / press depth. */
  liftSpring: { stiffness: 300, damping: 24, mass: 0.6 },
  /** Scale + Z detents applied by the tilt wrapper. */
  hoverScale: 1.024,
  tapScale: 0.975,
  /** Default translateZ lift on hover (px); cards pass their own smaller value. */
  liftZ: DEPTH.z.card,
} as const;

/** Ambient multi-layer parallax behind the workspace. */
export const SPATIAL = {
  /** Stage depth perspective (px). Keep inside 1200–1600. */
  perspective: 1400,
  /** Pointer-follow spring for the backdrop layers. */
  spring: { stiffness: 60, damping: 20, mass: 0.9 },
  /** Layer travel in px at the viewport edge; higher = closer to the viewer. */
  depth: { aura: 6, beams: 12, grid: 20, shards: 30 },
  /** How far the layers extend past the stage so travel never reveals an edge. */
  bleed: 56,
  /** The whole backdrop room leans a few degrees with the pointer (never the content). */
  rotor: { x: 3.2, y: 4.4 },
  /** Layer depth in Z (px, negative = further away). */
  layerZ: { aura: -DEPTH.z.back, beams: -DEPTH.z.far, grid: -DEPTH.z.mid, shards: 36 },
} as const;

/**
 * Spring-backed hover/press presets for buttons and controls: a quick scale
 * dip + 1px drop on press, a small scale lift on hover.
 *
 * Deliberately 2D (scale + y only). Every value here is animated by Framer on
 * each pointer enter/leave, so it must never contain `transformPerspective`,
 * `rotateX` or `z`: a spring on the perspective makes it swing from 0 up to
 * 640 and back to a fraction of a pixel while translateZ is still non-zero,
 * which makes compact controls (especially icon-only buttons) visibly zoom
 * and re-rasterize as the pointer sweeps across them. Depth stays on the
 * cards, sheets, panels and overlays, where it belongs.
 */
export const DETENTS = {
  press: { scale: 0.955, y: 1 },
  hover: { scale: 1.025, y: -1 },
  /** Very subtle lift for wide controls such as segmented buttons and switch keys. */
  hoverSubtle: { scale: 1.012, y: -0.5 },
  transition: SPRINGS.detent,
} as const;

/** Depth entrances for overlay-scale surfaces (modals, intro card, toast). */
export const OVERLAY_3D = {
  modal: {
    initial: { opacity: 0, y: 30, scale: 0.94, rotateX: 10 },
    animate: { opacity: 1, y: 0, scale: 1, rotateX: 0 },
    exit: { opacity: 0, y: 14, scale: 0.97, rotateX: -6 },
  },
  toast: {
    initial: { opacity: 0, y: 24, scale: 0.94, rotateX: -14 },
    animate: { opacity: 1, y: 0, scale: 1, rotateX: 0 },
    exit: { opacity: 0, y: 12, scale: 0.96, rotateX: 8 },
  },
} as const;

/** Enter/exit for single content blocks (tab panels, toast, frame swaps). */
export const REVEAL = {
  initial: { opacity: 0, y: 10, rotateX: 6 },
  animate: { opacity: 1, y: 0, rotateX: 0 },
  exit: { opacity: 0, y: -6, rotateX: -5 },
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
  initial: { opacity: 0, y: -10, scale: 0.985, rotateX: 14, z: -24, transformPerspective: DEPTH.perspective.card },
  // transformPerspective is repeated here so it stays constant through the entrance; leaving it
  // out would let Framer spring the perspective itself from 1100 down to 0 while z and rotateX
  // are still moving (an animated lens, not a pose).
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotateX: 0,
    z: 0,
    transformPerspective: DEPTH.perspective.card,
    transition: { ...SPRINGS.studio, opacity: { duration: DURATIONS.quick, ease: EASINGS.out } },
  },
  exit: {
    opacity: 0,
    x: 20,
    scale: 0.97,
    rotateX: -10,
    transition: { duration: DURATIONS.quick - 0.04, ease: EASINGS.in },
  },
};

/** Slightly smaller variant for dense rows (bullets, skills). */
export const LIST_ROW: Variants = {
  initial: { opacity: 0, y: -8, scale: 0.985, rotateX: 10, transformPerspective: DEPTH.perspective.card },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotateX: 0,
    transformPerspective: DEPTH.perspective.card,
    transition: { ...SPRINGS.studio, opacity: { duration: DURATIONS.quick, ease: EASINGS.out } },
  },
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
  initial: { opacity: 0, y: 12, rotateX: 8 },
  animate: { opacity: 1, y: 0, rotateX: 0, transition: { duration: DURATIONS.base, ease: EASINGS.out } },
  exit: { opacity: 0, y: -8, transition: { duration: DURATIONS.quick, ease: EASINGS.in } },
};
