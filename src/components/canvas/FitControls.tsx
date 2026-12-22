"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import {
  DEFAULT_DESIGN,
  DENSITY_OPTIONS,
  SAFE_FIT_LIMITS,
  TYPOGRAPHY_LIMITS,
  formatMultiplier,
  formatPercent,
  formatPx,
  textMetrics,
} from "@/lib/design";
import { DETENTS } from "@/lib/motion/motion-tokens";
import { clamp, cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { Density } from "@/types/resume";

const TAP = DETENTS.press;
const LIFT = DETENTS.hoverSubtle;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Manual fit controls for the canvas toolbar. The visitor sets text size, line
 * spacing and density by hand and watches the live page count, instead of using
 * the automatic "Fit to 1 page" / "Fit to 2 pages" buttons. Changes go through
 * the same design store, so the sheet morphs with the regular typography
 * transitions and the result prints and exports like any other style change.
 */
export function FitControls({
  pageCount,
  open,
  onToggle,
  onClose,
  onManualEdit,
}: {
  pageCount: number;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** Called before a manual change so the canvas stops any running auto-fit and drops its pill. */
  onManualEdit: () => void;
}) {
  const design = useResumeStore((state) => state.design);
  const setDesign = useResumeStore((state) => state.setDesign);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Height cap for the popover so it never runs off the bottom of short viewports (landscape phones).
  const [panelMaxHeight, setPanelMaxHeight] = useState<number | undefined>(undefined);

  const limits = TYPOGRAPHY_LIMITS;
  const metrics = textMetrics(design);
  const atDefault =
    design.density === DEFAULT_DESIGN.density &&
    Math.abs(design.textScale - 1) < 0.005 &&
    Math.abs(design.lineSpacing - 1) < 0.005;
  // Manual fit is allowed past the safe window the automatic fit buttons stay inside.
  const pastSafe =
    metrics.textScale < SAFE_FIT_LIMITS.textScale.min - 0.001 ||
    metrics.textScale > SAFE_FIT_LIMITS.textScale.max + 0.001 ||
    metrics.lineSpacing < SAFE_FIT_LIMITS.lineSpacing.min - 0.001 ||
    metrics.lineSpacing > SAFE_FIT_LIMITS.lineSpacing.max + 0.001;

  // Close on Escape (returning focus to the button) or on a press outside the control.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  // Re-measure the room below the button while the panel is open; the box scrolls inside that room.
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const panel = panelRef.current;
      if (!panel) return;
      const room = window.innerHeight - panel.getBoundingClientRect().top - 10;
      setPanelMaxHeight(Math.max(96, Math.floor(room)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);

  const handleToggle = () => {
    if (!open) {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect) {
        const room = window.innerHeight - (rect.bottom + 12) - 10;
        setPanelMaxHeight(Math.max(96, Math.floor(room)));
      }
    }
    onToggle();
  };

  // Move focus to the first slider when the panel opens so keyboard users can adjust right away.
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>("input[type='range']")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const change = (patch: Partial<Pick<typeof design, "textScale" | "lineSpacing" | "density">>) => {
    onManualEdit();
    setDesign(patch);
  };

  const reset = () => {
    onManualEdit();
    setDesign({
      density: DEFAULT_DESIGN.density,
      textScale: DEFAULT_DESIGN.textScale,
      lineSpacing: DEFAULT_DESIGN.lineSpacing,
    });
  };

  const pagesNote =
    pageCount <= 1
      ? "Loosen spacing or size if there is room to spare."
      : pageCount === 2
        ? "Shrink text or tighten spacing to fit on 1 page."
        : "Shrink text or tighten spacing to remove pages.";

  return (
    <div className="fit-manual" ref={rootRef}>
      <motion.button
        ref={buttonRef}
        type="button"
        className={cn("zoom-fit-btn fit-manual-btn", open && "is-open")}
        onClick={handleToggle}
        aria-expanded={open}
        aria-controls="fit-manual-panel"
        aria-label="Manual fit controls"
        title="Manual fit: set text size, line spacing and density yourself"
        whileHover={LIFT}
        whileTap={TAP}
        transition={DETENTS.transition}
      >
        <SlidersHorizontal size={13} aria-hidden="true" />
        <span>Manual</span>
      </motion.button>

      {open ? (
        <div
          ref={panelRef}
          id="fit-manual-panel"
          className="fit-manual-panel"
          role="group"
          aria-label="Manual fit controls"
          style={panelMaxHeight !== undefined ? { maxHeight: panelMaxHeight } : undefined}
        >
          <div className="fit-manual-head">
            <div>
              <div className="fit-manual-title">Manual fit</div>
              <p className="fit-manual-sub">
                Adjust the type yourself and watch the page count. You can go past the automatic fit limits.
              </p>
            </div>
            <button
              type="button"
              className="icon-btn fit-manual-close"
              aria-label="Close manual fit controls"
              title="Close"
              onClick={onClose}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="fit-manual-rows">
            <div className="type-control">
              <div className="type-control-head">
                <label className="type-control-label" htmlFor="fit-manual-text-scale">
                  Text size
                </label>
                <output className="type-control-value" htmlFor="fit-manual-text-scale">
                  {formatPercent(metrics.textScale)} · body {formatPx(metrics.basePx)}
                </output>
              </div>
              <div className="type-control-row">
                <input
                  id="fit-manual-text-scale"
                  className="type-range"
                  type="range"
                  min={limits.textScale.min}
                  max={limits.textScale.max}
                  step={0.01}
                  value={metrics.textScale}
                  aria-valuetext={`${formatPercent(metrics.textScale)}, body ${formatPx(metrics.basePx)}`}
                  onChange={(event) =>
                    change({
                      textScale: clamp(round2(Number(event.target.value)), limits.textScale.min, limits.textScale.max),
                    })
                  }
                />
              </div>
            </div>

            <div className="type-control">
              <div className="type-control-head">
                <label className="type-control-label" htmlFor="fit-manual-line-spacing">
                  Line spacing
                </label>
                <output className="type-control-value" htmlFor="fit-manual-line-spacing">
                  {formatMultiplier(metrics.lineSpacing)} · leading {metrics.lineHeight.toFixed(2)}
                </output>
              </div>
              <div className="type-control-row">
                <input
                  id="fit-manual-line-spacing"
                  className="type-range"
                  type="range"
                  min={limits.lineSpacing.min}
                  max={limits.lineSpacing.max}
                  step={0.01}
                  value={metrics.lineSpacing}
                  aria-valuetext={`${formatMultiplier(metrics.lineSpacing)}, leading ${metrics.lineHeight.toFixed(2)}`}
                  onChange={(event) =>
                    change({
                      lineSpacing: clamp(
                        round2(Number(event.target.value)),
                        limits.lineSpacing.min,
                        limits.lineSpacing.max,
                      ),
                    })
                  }
                />
              </div>
            </div>

            <div className="fit-manual-density">
              <span className="fit-manual-density-label" id="fit-manual-density-label">
                Density
              </span>
              <div className="segmented seg-3" role="group" aria-labelledby="fit-manual-density-label">
                {DENSITY_OPTIONS.map((option) => {
                  const active = design.density === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={cn("segmented-btn", active && "is-active")}
                      aria-pressed={active}
                      onClick={() => change({ density: option.id as Density })}
                    >
                      {active ? <span className="segmented-pill" aria-hidden="true" /> : null}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {pastSafe ? (
            <p className="fit-manual-override" role="status">
              Manual override · past the automatic fit limits ({formatPercent(SAFE_FIT_LIMITS.textScale.min)} text,{" "}
              {formatMultiplier(SAFE_FIT_LIMITS.lineSpacing.min)} spacing).
            </p>
          ) : null}

          <div className="fit-manual-foot">
            <p className="fit-manual-pages" role="status" aria-live="polite">
              <b>{pageCount === 1 ? "1 page" : `${pageCount} pages`}</b> · {pagesNote}
            </p>
            <button
              type="button"
              className="btn btn-outline btn-sm fit-manual-reset"
              onClick={reset}
              disabled={atDefault}
              title="Reset text size, line spacing and density to the Balanced defaults"
            >
              <RotateCcw size={12} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
