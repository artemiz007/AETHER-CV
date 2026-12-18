"use client";

import { motion, type Variants } from "framer-motion";
import { Check } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { DEPTH, DURATIONS, EASINGS, SPRINGS } from "@/lib/motion/motion-tokens";
import { BOOT_BAR_DELAY_S, BOOT_BAR_FILL_S } from "@/lib/boot-timing";

/**
 * Boot steps shown while the local workspace rehydrates. They are a status
 * read-out (not a fake progress meter): each line is a real phase of startup
 * that has already been reached by the time the studio settles.
 */
const BOOT_STEPS = [
  { code: "01", label: "Local workspace link", detail: "aether-cv-v1" },
  { code: "02", label: "Validating snapshot", detail: "schema v1" },
  { code: "03", label: "Hydrating editor state", detail: "content · layout" },
  { code: "04", label: "Calibrating live canvas", detail: "five layouts · live" },
];

/**
 * Boot intro pacing. The curtain is held for BOOT_HOLD_MS (src/lib/boot-timing.ts),
 * so the brand, subtitle and four steps are spaced to fill that hold:
 *   brand 0.40s → subtitle 0.66s → steps 0.92 / 1.14 / 1.36 / 1.58s.
 * If the hold changes, scale these three values with it; the loading bar
 * adapts on its own because BOOT_BAR_FILL_S is derived from the hold.
 */
const BOOT_DELAY = 0.4;
const BOOT_STAGGER = 0.26;
/** Each startup step lands 220 ms after the previous one. */
const STEP_STAGGER = 0.22;

const rootVariants: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: BOOT_STAGGER, delayChildren: BOOT_DELAY } },
  exit: {
    opacity: 0,
    scale: 1.03,
    y: -14,
    transition: { duration: DURATIONS.exit, ease: EASINGS.in, staggerChildren: 0.015 },
  },
};

/**
 * Boot 3D: the steps sit on a runway tilted away from the viewer and flip up
 * onto it one by one, while the brand mark drops in from behind the plane.
 * transformPerspective is part of the transform, so no wrapper is needed.
 */
const stepVariants: Variants = {
  initial: {
    opacity: 0,
    y: 16,
    rotateX: 36,
    z: -28,
    transformPerspective: DEPTH.perspective.boot,
    transformOrigin: "50% 100%",
  },
  animate: {
    opacity: 1,
    y: 0,
    rotateX: 0,
    z: 0,
    transformPerspective: DEPTH.perspective.boot,
    transition: { ...SPRINGS.gentle, opacity: { duration: DURATIONS.base, ease: EASINGS.out } },
  },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

/** Container for the step list: children cascade through STEP_STAGGER. */
const listVariants: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: STEP_STAGGER } },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

const markVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
    rotateX: -34,
    scale: 0.9,
    z: -90,
    transformPerspective: DEPTH.perspective.boot,
    transformOrigin: "50% 100%",
  },
  animate: {
    opacity: 1,
    y: 0,
    rotateX: 0,
    scale: 1,
    z: 0,
    transformPerspective: DEPTH.perspective.boot,
    transition: { ...SPRINGS.studio, opacity: { duration: DURATIONS.base, ease: EASINGS.out } },
  },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

/**
 * Loading bar. The track is a plain element so the bar is visible from the
 * first frame; the fill is a determinate meter: scaleX 0 → 1, left to right,
 * at a constant rate from BOOT_BAR_DELAY_S, reaching 100% at BOOT_HOLD_S —
 * the same instant ResumeStudio lifts the curtain. It uses explicit
 * initial/animate props (not variants) so the root's step stagger cannot
 * shift its start time.
 */
const BAR_FILL_TRANSITION = {
  delay: BOOT_BAR_DELAY_S,
  duration: BOOT_BAR_FILL_S,
  ease: "linear",
} as const;

/**
 * BootScreen — atmospheric startup curtain.
 *
 * It is a direct child of <AnimatePresence mode="wait"> in ResumeStudio, so
 * the root uses variant labels ("initial" / "animate" / "exit") and the
 * parent's exit propagates to every step. Framer's MotionConfig
 * (reducedMotion="user") strips the transforms for visitors who ask for less
 * motion; the CSS drift animation is zeroed by the global reduced-motion rule.
 */
export function BootScreen() {
  return (
    <motion.div
      className="boot"
      role="status"
      aria-live="polite"
      aria-busy="true"
      variants={rootVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="boot-atmos" aria-hidden="true">
        <span className="boot-atmos-aura" />
        <span className="boot-atmos-grid" />
      </div>

      <motion.div className="boot-brand" variants={markVariants}>
        <BrandMark size={42} />
        <span className="boot-wordmark">
          AETHER <span className="boot-slashes">//</span> CV
        </span>
      </motion.div>

      <motion.p className="boot-sub" variants={stepVariants}>
        Restoring your local workspace
      </motion.p>

      <motion.ul className="boot-steps" aria-label="Startup sequence" variants={listVariants}>
        {BOOT_STEPS.map((step) => (
          <motion.li key={step.code} className="boot-step" variants={stepVariants}>
            <span className="boot-step-icon" aria-hidden="true">
              <Check size={10} strokeWidth={3} />
            </span>
            <span className="boot-step-code" aria-hidden="true">
              {step.code}
            </span>
            <span className="boot-step-label">{step.label}</span>
            <span className="boot-step-detail" aria-hidden="true">
              {step.detail}
            </span>
          </motion.li>
        ))}
      </motion.ul>

      {/* Decorative: the root role="status" region already announces startup. */}
      <div className="boot-bar" aria-hidden="true">
        <motion.span
          className="boot-bar-fill"
          style={{ transformOrigin: "left center" }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={BAR_FILL_TRANSITION}
        />
      </div>
    </motion.div>
  );
}
