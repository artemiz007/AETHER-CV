"use client";

import { motion } from "framer-motion";
import { Feather, Sparkles, type LucideIcon } from "lucide-react";
import {
  APP_MOTION_CHOICES,
  APP_MOTION_META,
  type AppMotionChoice,
} from "@/lib/motion/motionPref";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

const MOTION_ICONS: Record<AppMotionChoice, LucideIcon> = {
  full: Sparkles,
  reduced: Feather,
};

const LOCKED_HINT =
  "Your system asks for reduced motion — change it in your OS settings to restore full motion";

/**
 * MotionSwitch — a compact glass capsule that picks how much the interface
 * moves: Full (all 3D depth, springs and transitions) or Reduced (opacity
 * fades only — no pointer tilt, drifting shards, page turns or spring folds).
 *
 * Same pattern as ThemeSwitch: plain sibling `motion.button` keys and a shared
 * `layoutId="motion-switch-pill"` pill for the active key. The choice writes
 * `motionPref` ("full" | "reduced") to the store; ResumeStudio mirrors it to
 * `data-motion` on <html> and to <MotionConfig reducedMotion>. When the OS
 * asks for reduced motion, Full is shown but locked (the OS setting wins).
 */
export function MotionSwitch({
  reduced,
  locked,
  onChange,
}: {
  /** Effective reduced-motion state (already includes OS + hardware detection). */
  reduced: boolean;
  /** True when the OS prefers reduced motion, so Full cannot be selected. */
  locked: boolean;
  onChange: (reduced: boolean) => void;
}) {
  return (
    <div className="motion-switch-wrap">
      <span className="motion-switch-label" aria-hidden="true">
        Motion
      </span>
      <div className="motion-switch" role="group" aria-label="Motion effects: Full or Reduced">
        {APP_MOTION_CHOICES.map((id) => {
          const meta = APP_MOTION_META[id];
          const Icon = MOTION_ICONS[id];
          const active = (id === "reduced") === reduced;
          const disabled = id === "full" && locked;
          return (
            <motion.button
              key={id}
              type="button"
              className={cn("motion-key", `motion-key-${id}`, active && "is-active")}
              aria-pressed={active}
              disabled={disabled}
              aria-label={
                disabled
                  ? `${meta.label} motion unavailable — your system asks for reduced motion`
                  : `${meta.label} motion — ${meta.hint}`
              }
              title={disabled ? LOCKED_HINT : `${meta.label}: ${meta.hint}`}
              onClick={() => {
                if (!active) onChange(id === "reduced");
              }}
              whileHover={disabled ? undefined : DETENTS.hoverSubtle}
              whileTap={disabled ? undefined : DETENTS.press}
              transition={SPRINGS.detent}
            >
              {active ? (
                <motion.span
                  layoutId="motion-switch-pill"
                  className="motion-key-pill"
                  transition={SPRINGS.studio}
                  aria-hidden="true"
                />
              ) : null}
              <Icon size={13} aria-hidden="true" className="motion-key-icon" />
              <span className="motion-key-text">{meta.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
