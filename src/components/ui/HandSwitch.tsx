"use client";

import { motion } from "framer-motion";
import { PanelLeft, PanelRight, type LucideIcon } from "lucide-react";
import type { EditorSide } from "@/lib/layoutPrefs";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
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
 * HandSwitch — a two-key switch that mirrors the workspace for left- and
 * right-handed use. "Left" keeps the editor on the left of the preview (the
 * default); "Right" moves the editor to the right, so the live preview sits
 * under the hand that is not typing.
 *
 * The keys are plain siblings inside one glass capsule, so the active key's
 * `layoutId` pill glides between them with the studio spring (the same
 * pattern as ThemeSwitch and the editor tabs) and the active icon leans a
 * pixel toward its side. The workspace mirror flip itself is animated in
 * ResumeStudio (`pane-motion` wrappers), so the two panes glide rather than
 * jump when `data-editor-side` changes.
 *
 * The choice is stored in localStorage (src/lib/layoutPrefs.ts) and owned by
 * ResumeStudio, which also sets `data-editor-side` on `.app-shell`.
 *
 * Desktop / wide view only: below 1024px the workspace is single-pane, so
 * `globals.css` hides `.hand-switch-wrap` and resets the mirrored grid. The
 * choice saved here simply takes effect again when both panes are visible,
 * and the mobile Editor / Live preview tabs always keep their default order.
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
            <motion.button
              key={id}
              type="button"
              className={cn("hand-key", active && "is-active")}
              aria-pressed={active}
              aria-label={aria}
              title={title}
              onClick={() => {
                if (!active) onChange(id);
              }}
              whileHover={DETENTS.hoverSubtle}
              whileTap={DETENTS.press}
              transition={SPRINGS.detent}
            >
              {active ? (
                <motion.span
                  layoutId="hand-switch-pill"
                  className="hand-key-pill"
                  transition={SPRINGS.studio}
                  aria-hidden="true"
                />
              ) : null}
              <motion.span
                className="hand-key-icon"
                animate={{ x: active ? (id === "right" ? 1.5 : -1.5) : 0, scale: active ? 1.06 : 1 }}
                transition={SPRINGS.detent}
                aria-hidden="true"
              >
                <Icon size={13} />
              </motion.span>
              <span className="hand-key-text">{label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
