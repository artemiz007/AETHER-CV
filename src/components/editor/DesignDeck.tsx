"use client";

import { motion } from "framer-motion";
import { RotateCcw } from "lucide-react";
import { TiltCard3D } from "@/components/motion/TiltCard3D";
import {
  ACCENT_OPTIONS,
  DENSITY_OPTIONS,
  PAPER_OPTIONS,
  PAPER_IDS,
  THEME_OPTIONS,
  VIEW_OPTIONS,
} from "@/lib/design";
import { DETENTS, SPRINGS, TILT } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { ViewMode } from "@/types/resume";
import { Switch } from "@/components/ui/FormControls";

const SPRING = SPRINGS.studio;
const TAP = DETENTS.press;
const LIFT = DETENTS.hoverSubtle;

function ViewThumb({ view }: { view: ViewMode }) {
  if (view === "editorial") {
    return (
      <span className="view-thumb view-thumb-editorial" aria-hidden="true">
        <i className="vt-heading" />
        <i className="vt-line vt-w80" />
        <i className="vt-line vt-w64" />
        <i className="vt-rule" />
        <i className="vt-line vt-w72" />
        <i className="vt-line vt-w58" />
      </span>
    );
  }
  if (view === "chronicle") {
    return (
      <span className="view-thumb view-thumb-chronicle" aria-hidden="true">
        <i className="vt-rail" />
        <i className="vt-node vt-n1" />
        <i className="vt-node vt-n2" />
        <i className="vt-node vt-n3" />
        <i className="vt-line vt-c1" />
        <i className="vt-line vt-c2" />
        <i className="vt-line vt-c3" />
      </span>
    );
  }
  return (
    <span className="view-thumb view-thumb-matrix" aria-hidden="true">
      <i className="vt-cell vt-a" />
      <i className="vt-cell vt-b" />
      <i className="vt-cell vt-c" />
      <i className="vt-cell vt-d" />
      <i className="vt-cell vt-e" />
    </span>
  );
}

export function DesignDeck() {
  const design = useResumeStore((state) => state.design);
  const setDesign = useResumeStore((state) => state.setDesign);
  const resetDesign = useResumeStore((state) => state.resetDesign);

  return (
    <section className="design-deck" aria-labelledby="design-deck-title">
      <div className="deck-head">
        <div>
          <h2 id="design-deck-title" className="deck-title">
            Layout &amp; theme
          </h2>
          <p className="deck-sub">Changes apply to the live canvas instantly.</p>
        </div>
        <motion.button
          type="button"
          className="deck-reset"
          onClick={resetDesign}
          title="Reset layout settings to the Editorial / Crisp defaults"
          whileHover={LIFT}
          whileTap={TAP}
          transition={DETENTS.transition}
        >
          <RotateCcw size={12} aria-hidden="true" />
          Reset style
        </motion.button>
      </div>

      <div className="view-grid" role="group" aria-label="Resume view mode">
        {VIEW_OPTIONS.map((option) => {
          const active = design.template === option.id;
          return (
            <TiltCard3D key={option.id} className="tilt-card-view" glare>
              <button
                type="button"
                className={cn("view-card", active && "is-active")}
                aria-pressed={active}
                aria-label={`${option.label}: ${option.hint}`}
                onClick={() => setDesign({ template: option.id })}
              >
                {active ? (
                  <motion.span
                    layoutId="active-view-pill"
                    className="view-card-active"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="view-card-index">{option.index}</span>
                <ViewThumb view={option.id} />
                <span className="view-card-copy">
                  <span className="view-card-name">{option.shortLabel}</span>
                  <span className="view-card-hint">{option.hint}</span>
                </span>
              </button>
            </TiltCard3D>
          );
        })}
      </div>

      <div className="deck-block">
        <span className="group-label" id="theme-label">
          Paper theme
        </span>
        <div className="theme-row" role="group" aria-labelledby="theme-label">
          {THEME_OPTIONS.map((theme) => {
            const active = design.theme === theme.id;
            return (
              <TiltCard3D key={theme.id} className="tilt-card-theme" maxTilt={TILT.themeTiltDeg} lift={1}>
                <button
                  type="button"
                  className={cn("theme-choice", active && "is-active")}
                  aria-pressed={active}
                  aria-label={`${theme.label} theme: ${theme.hint}`}
                  title={theme.hint}
                  onClick={() => setDesign({ theme: theme.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-theme-pill"
                      className="theme-choice-active"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="theme-swatch" aria-hidden="true">
                    {theme.swatches.map((swatch, index) => (
                      <i key={index} style={{ backgroundColor: swatch }} />
                    ))}
                  </span>
                  <span className="theme-name">{theme.label}</span>
                </button>
              </TiltCard3D>
            );
          })}
        </div>
      </div>

      <div className="deck-split">
        <div className="deck-block">
          <span className="group-label" id="accent-label">
            Accent
          </span>
          <div className="accent-row" role="group" aria-labelledby="accent-label">
            {ACCENT_OPTIONS.map((accent) => {
              const active = design.accent === accent.id;
              return (
                <motion.button
                  key={accent.id}
                  type="button"
                  className={cn("accent-choice", active && "is-active")}
                  aria-pressed={active}
                  aria-label={`${accent.label} accent`}
                  title={`${accent.label} accent`}
                  onClick={() => setDesign({ accent: accent.id })}
                  whileHover={LIFT}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  <span className="accent-dot" style={{ backgroundColor: accent.screenHex }} aria-hidden="true" />
                  <span className="accent-name">{accent.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="deck-split deck-split-2">
        <div className="deck-block">
          <span className="group-label" id="density-label">
            Density
          </span>
          <div className="segmented seg-3" role="group" aria-labelledby="density-label">
            {DENSITY_OPTIONS.map((option) => {
              const active = design.density === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  onClick={() => setDesign({ density: option.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-density-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="deck-block">
          <span className="group-label" id="paper-label">
            Paper
          </span>
          <div className="segmented seg-2" role="group" aria-labelledby="paper-label">
            {PAPER_IDS.map((paper) => {
              const active = design.paperSize === paper;
              return (
                <button
                  key={paper}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  onClick={() => setDesign({ paperSize: paper })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-paper-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{PAPER_OPTIONS[paper].label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="deck-toggles">
        <div className="toggle-row">
          <div>
            <span className="toggle-title" id="guides-label">
              Page-break guides
            </span>
            <span className="toggle-hint">Show dashed page boundaries on canvas</span>
          </div>
          <Switch
            checked={design.showGuides}
            onChange={(checked) => setDesign({ showGuides: checked })}
            label="Show page-break guides"
          />
        </div>
        <div className="toggle-row">
          <div>
            <span className="toggle-title">Impact metric band</span>
            <span className="toggle-hint">Keep the headline numbers above experience</span>
          </div>
          <Switch
            checked={design.showMetrics}
            onChange={(checked) => setDesign({ showMetrics: checked })}
            label="Show impact metrics section"
          />
        </div>
      </div>
    </section>
  );
}
