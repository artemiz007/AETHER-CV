"use client";

import { motion } from "framer-motion";
import { PanelLeft, PanelRight, type LucideIcon } from "lucide-react";
import { TiltCard3D } from "@/components/motion/TiltCard3D";
import type { EditorSide } from "@/lib/layoutPrefs";
import { DETENTS, SPRINGS, TILT } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";

/** The two keys of the switch, left to right. Each key shows a pane icon on the side it moves the editor to. */
const HAND_OPTIONS: {
  id: EditorSide;
  label: string;
  title: string;
  aria: string;
  Icon: LucideIcon;
}[] = [
  {
    id: "left",
    label: "Left",
    title: "Left-handed — editor on the left, preview on the right",
    aria: "Left-handed layout: editor on the left",
    Icon: PanelLeft,
  },
  {
    id: "right",
    label: "Right",
    title: "Right-handed — editor on the right, preview on the left",
    aria: "Right-handed layout: editor on the right",
    Icon: PanelRight,
  },
];

/**
 * HandSwitch — a two-key, pointer-tilted switch that mirrors the workspace for
 * left- and right-handed use. "Left" keeps the editor on the left of the
 * preview (the default); "Right" moves the editor to the right, so the live
 * preview sits under the hand that is not typing.
 *
 * Desktop / wide view only: below 1024px the workspace is single-pane, so
 * `globals.css` hides `.hand-switch-wrap` and resets the mirrored grid. The
 * choice saved here simply takes effect again when both panes are visible,
 * and the mobile Editor / Live preview tabs always keep their default order.
 *
 * The choice is stored in localStorage (src/lib/layoutPrefs.ts) and owned by
 * ResumeStudio, which also sets `data-editor-side` on `.app-shell` for the CSS
 * that mirrors the grid. Buttons only, so TiltCard3D never wraps an input.
 */
export function HandSwitch({
  side,
  onChange,
}: {
  side: EditorSide;
  onChange: (side: EditorSide) => void;
}) {
  return (
    <div className="hand-switch-wrap">
      <span className="hand-switch-label" aria-hidden="true">
        Hand
      </span>
      <div className="hand-switch" role="group" aria-label="Handedness: which side the editor sits on">
        {HAND_OPTIONS.map(({ id, label, title, aria, Icon }) => {
          const active = side === id;
          return (
            <TiltCard3D key={id} className="tilt-card-hand" maxTilt={TILT.themeTiltDeg} lift={1}>
              <motion.button
                type="button"
                className={cn("hand-key", active && "is-active")}
                aria-pressed={active}
                aria-label={aria}
                title={title}
                onClick={() => {
                  if (!active) onChange(id);
                }}
                whileTap={DETENTS.press}
                transition={SPRINGS.detent}
              >
                <Icon size={13} aria-hidden="true" />
                <span className="hand-key-text">{label}</span>
              </motion.button>
            </TiltCard3D>
          );
        })}
      </div>
    </div>
  );
}
