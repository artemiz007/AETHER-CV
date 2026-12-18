"use client";

import { motion, type Variants } from "framer-motion";
import { Check } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { DURATIONS, EASINGS, SPRINGS } from "@/lib/motion/motion-tokens";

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
 * Boot intro timing. The curtain is held for MIN_BOOT_MS (2500 ms in
 * ResumeStudio), so the brand, subtitle, four steps and bar are paced to fill
 * that hold instead of finishing early. If MIN_BOOT_MS changes, scale these
 * three values with it so the last step and the bar still finish inside the
 * hold with a beat to spare.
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
    scale: 1.012,
    transition: { duration: DURATIONS.exit, ease: EASINGS.in, staggerChildren: 0.015 },
  },
};

const stepVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: SPRINGS.gentle },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

/** Container for the step list: children cascade through STEP_STAGGER. */
const listVariants: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: STEP_STAGGER } },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

const markVariants: Variants = {
  initial: { opacity: 0, y: 12, scale: 0.94 },
  animate: { opacity: 1, y: 0, scale: 1, transition: SPRINGS.studio },
  exit: { opacity: 0, y: -5, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

const barVariants: Variants = {
  initial: { opacity: 0, scaleX: 0.6 },
  // Starts once the fourth step (≈1.58s) has landed; the fill then runs to ≈2.1s.
  animate: { opacity: 1, scaleX: 1, transition: { duration: DURATIONS.slow, ease: EASINGS.out, delay: 0.5 } },
  exit: { opacity: 0, transition: { duration: DURATIONS.instant, ease: EASINGS.in } },
};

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

      <motion.div className="boot-bar" aria-hidden="true" variants={barVariants}>
        <span className="boot-bar-fill" />
      </motion.div>
    </motion.div>
  );
}
