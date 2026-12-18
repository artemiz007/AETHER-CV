"use client";

import { motion } from "framer-motion";
import { APP_ACCENTS, APP_ACCENT_META, type AppAccentId } from "@/lib/appTheme";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

/**
 * AccentSwitch — a compact glass capsule with five colour keys that pick the
 * app accent (Sky, Violet, Emerald, Amber, Rose). Each key is a plain dot; the
 * active key gets a shared-layout ring (`layoutId="accent-switch-ring"`) that
 * glides between dots on the studio spring, and the ring takes the accent's
 * own colour via `var(--accent)`.
 *
 * The choice only changes `data-accent` on <html> (see ResumeStudio + the
 * accent token block in globals.css); the resume sheet keeps its own accent.
 */
export function AccentSwitch({
  accent,
  onChange,
}: {
  accent: AppAccentId;
  onChange: (accent: AppAccentId) => void;
}) {
  return (
    <div className="accent-switch-wrap">
      <span className="accent-switch-label" aria-hidden="true">
        Accent
      </span>
      <div className="accent-switch" role="group" aria-label="App accent colour">
        {APP_ACCENTS.map((id) => {
          const meta = APP_ACCENT_META[id];
          const active = accent === id;
          return (
            <motion.button
              key={id}
              type="button"
              className={cn("accent-key", active && "is-active")}
              aria-pressed={active}
              aria-label={`${meta.label} accent — ${meta.hint}`}
              title={`${meta.label}: ${meta.hint}`}
              onClick={() => {
                if (!active) onChange(id);
              }}
              whileHover={DETENTS.hoverSubtle}
              whileTap={DETENTS.press}
              transition={SPRINGS.detent}
            >
              {active ? (
                <motion.span
                  layoutId="accent-switch-ring"
                  className="accent-key-ring"
                  transition={SPRINGS.studio}
                  aria-hidden="true"
                />
              ) : null}
              <span
                className="accent-key-dot"
                style={{ backgroundColor: meta.swatch }}
                aria-hidden="true"
              />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
