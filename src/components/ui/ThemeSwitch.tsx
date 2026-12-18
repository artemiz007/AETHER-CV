"use client";

import { motion } from "framer-motion";
import { Circle, Moon, MoonStar, type LucideIcon } from "lucide-react";
import { APP_THEME_META, APP_THEMES, type AppThemeMode } from "@/lib/appTheme";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

const THEME_ICONS: Record<AppThemeMode, LucideIcon> = {
  night: MoonStar,
  dark: Moon,
  black: Circle,
};

/**
 * ThemeSwitch — a compact glass capsule that picks the app appearance:
 * Night (indigo-slate), Dark (neutral slate-charcoal) or Black (true OLED).
 *
 * The three keys are plain siblings inside one capsule, so the active key's
 * `layoutId` pill glides between them (same pattern as the segmented control
 * in the design deck). The modes only change `data-theme` on <html> (see
 * ResumeStudio + the token block in globals.css); resume paper themes and the
 * printed CV are untouched.
 */
export function ThemeSwitch({
  mode,
  onChange,
}: {
  mode: AppThemeMode;
  onChange: (mode: AppThemeMode) => void;
}) {
  return (
    <div className="theme-switch-wrap">
      <span className="theme-switch-label" aria-hidden="true">
        Theme
      </span>
      <div className="theme-switch" role="group" aria-label="App theme: Night, Dark, or Black">
        {APP_THEMES.map((id) => {
          const meta = APP_THEME_META[id];
          const Icon = THEME_ICONS[id];
          const active = mode === id;
          return (
            <motion.button
              key={id}
              type="button"
              className={cn("theme-key", `theme-key-${id}`, active && "is-active")}
              aria-pressed={active}
              aria-label={`${meta.label} theme — ${meta.hint}`}
              title={`${meta.label}: ${meta.hint}`}
              onClick={() => {
                if (!active) onChange(id);
              }}
              whileTap={DETENTS.press}
              transition={SPRINGS.detent}
            >
              {active ? (
                <motion.span
                  layoutId="theme-switch-pill"
                  className="theme-key-pill"
                  transition={SPRINGS.studio}
                  aria-hidden="true"
                />
              ) : null}
              <Icon size={13} aria-hidden="true" className="theme-key-icon" />
              <span className="theme-key-text">{meta.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
