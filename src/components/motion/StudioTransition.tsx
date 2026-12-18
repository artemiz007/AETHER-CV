"use client";

import type { AriaRole, ReactNode, Ref } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { DEPTH, DURATIONS, EASINGS, SPRINGS } from "@/lib/motion/motion-tokens";

export type StudioTransitionVariant =
  /** Mode "wait": the old panel leaves, then the new one enters. */
  | "wait"
  /** Mode "popLayout": the leaving item is popped out of the layout flow. */
  | "popLayout"
  /** Mode "sync": both panels animate at once. */
  | "sync"
  /** Opacity-only crossfade (wait) — safe where transforms would affect fixed children. */
  | "crossfade";

const MODE: Record<StudioTransitionVariant, "wait" | "popLayout" | "sync"> = {
  wait: "wait",
  popLayout: "popLayout",
  sync: "sync",
  crossfade: "wait",
};

/**
 * StudioTransition — the house <AnimatePresence>.
 *
 * `popLayout` lets lists add, remove and reorder without the surrounding
 * items snapping: the removed item pops out of the flow (absolutely
 * positioned at its measured spot) while its siblings glide to their new
 * slots via `layout="position"`. `wait` is for swapping whole panels.
 */
export function StudioTransition({
  children,
  variant = "wait",
  initial = false,
  custom,
}: {
  children: ReactNode;
  variant?: StudioTransitionVariant;
  /** Skip the first-mount animation (default true-style behaviour is off). */
  initial?: boolean;
  custom?: unknown;
}) {
  return (
    <AnimatePresence mode={MODE[variant]} initial={initial} custom={custom}>
      {children}
    </AnimatePresence>
  );
}

/**
 * Panels fold down onto the deck: a few degrees of rotateX from the top edge
 * plus a small scale, settling flat on the `reveal` spring. At rest every
 * transform is back to its default, so the panel (and any fields inside it)
 * stays flat and crisp; reduced motion keeps only the opacity fade.
 */
const PANEL_VARIANTS: Variants = {
  initial: {
    opacity: 0,
    y: 14,
    rotateX: 7,
    scale: 0.985,
    transformPerspective: DEPTH.perspective.card,
  },
  // The fold settles on the soft `reveal` spring (tokens) while opacity fades on the house ease-out,
  // so tab panels and editor views land gently instead of stopping at the end of a tween.
  animate: {
    opacity: 1,
    y: 0,
    rotateX: 0,
    scale: 1,
    transformPerspective: DEPTH.perspective.card,
    transition: {
      ...SPRINGS.reveal,
      rotateX: SPRINGS.reveal,
      opacity: { duration: DURATIONS.quick + 0.04, ease: EASINGS.out },
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    rotateX: -5,
    scale: 0.99,
    transformPerspective: DEPTH.perspective.card,
    transition: { duration: DURATIONS.quick, ease: EASINGS.in },
  },
};

const FADE_VARIANTS: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATIONS.slow, ease: EASINGS.out } },
  exit: { opacity: 0, transition: { duration: DURATIONS.exit, ease: EASINGS.in } },
};

/**
 * StudioPanel — the motion element that pairs with <StudioTransition>.
 * Carries the ids, roles and class names of the panel it swaps in.
 *
 * `ref` is forwarded to the DOM node on purpose: AnimatePresence's popLayout
 * clones its children with a ref so it can measure the leaving panel and pin
 * it in place while its siblings close the gap.
 */
export function StudioPanel({
  children,
  className,
  id,
  role,
  labelledBy,
  variant = "panel",
  ref,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  role?: AriaRole;
  labelledBy?: string;
  /** "panel" slides a few pixels; "fade" is opacity-only. */
  variant?: "panel" | "fade";
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <motion.div
      ref={ref}
      id={id}
      role={role}
      aria-labelledby={labelledBy}
      className={className}
      variants={variant === "fade" ? FADE_VARIANTS : PANEL_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      style={variant === "fade" ? undefined : { transformOrigin: "50% 0%" }}
    >
      {children}
    </motion.div>
  );
}
