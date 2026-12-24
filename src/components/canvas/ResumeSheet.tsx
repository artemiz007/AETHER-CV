"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { useStudioMotion } from "@/components/motion/MotionProvider";
import { PAPER_OPTIONS, VIEW_OPTIONS, accentCssVars, designCssVars, sectionColorCssVars } from "@/lib/design";
import { DURATIONS, EASINGS, TILT } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";
import type { DesignSettings, ResumeData, SectionId, ViewMode } from "@/types/resume";
import { BrandFoot } from "./BrandFoot";
import { AtelierView } from "./views/AtelierView";
import { ChronicleView } from "./views/ChronicleView";
import { ExecutiveView } from "./views/ExecutiveView";
import { LedgerView } from "./views/LedgerView";
import { MatrixView } from "./views/MatrixView";
import { MeridianView } from "./views/MeridianView";
import { SpotlightView } from "./views/SpotlightView";

/** Reading order of the layouts — decides which way the 3D flip turns. */
const VIEW_ORDER: ViewMode[] = [
  "editorial",
  "chronicle",
  "matrix",
  "spotlight",
  "ledger",
  "meridian",
  "atelier",
];

/** Which element carries the "you are editing this" highlight in each view. */
const ACTIVE_SELECTOR = '[data-active="true"]';

/**
 * Template switch: a page turn in 3D. The outgoing layout swings away around
 * the hinge on one side while the incoming one swings in from the opposite
 * side, starting further back in Z (rotateY + translateZ + scale + opacity),
 * so the sheet reads as a page being flipped over rather than a slide.
 * Framer's reducedMotion="user" strips the 3D transforms and leaves a clean
 * crossfade; at rest the frame carries no transform at all, so the paper stays
 * pixel-crisp.
 */
const FRAME_PERSPECTIVE = TILT.perspective;
const frameVariants: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    rotateY: direction * 38,
    z: -90,
    y: 16,
    scale: 0.93,
    transformPerspective: FRAME_PERSPECTIVE,
    transition: { duration: DURATIONS.slow, ease: EASINGS.out },
  }),
  center: {
    opacity: 1,
    rotateY: 0,
    z: 0,
    y: 0,
    scale: 1,
    transformPerspective: FRAME_PERSPECTIVE,
    transition: { duration: DURATIONS.slow, ease: EASINGS.out },
  },
  exit: (direction: number) => ({
    opacity: 0,
    rotateY: direction * -28,
    z: -70,
    y: -10,
    scale: 0.96,
    transformPerspective: FRAME_PERSPECTIVE,
    transition: { duration: 0.2, ease: EASINGS.in },
  }),
};

export function ResumeSheet({
  data,
  design,
  onPageCountChange,
  onHeightChange,
}: {
  data: ResumeData;
  design: DesignSettings;
  onPageCountChange: (pages: number) => void;
  onHeightChange?: (height: number) => void;
}) {
  const paper = PAPER_OPTIONS[design.paperSize];
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(paper.height);
  const timerRef = useRef<number | null>(null);
  const { activeSection } = useStudioMotion();
  // Page-flow read-out: which sections cross a page boundary on screen, and
  // where the visitor asked for a forced page break or a keep-together.
  const [flow, setFlow] = useState<{
    splits: Array<{ id: SectionId; top: number; boundary: number }>;
    forced: Array<{ id: SectionId; top: number }>;
  }>({ splits: [], forced: [] });

  // Direction of the 3D flip when the layout changes (later layout → +1, earlier → -1).
  const [flipDirection, setFlipDirection] = useState(1);
  // Bumped once the incoming layout has finished swinging in, so the
  // follow-scroll below can re-measure against the new frame.
  const [frameSettled, setFrameSettled] = useState(0);
  const previousTemplateRef = useRef<ViewMode>(design.template);
  useEffect(() => {
    if (previousTemplateRef.current === design.template) return;
    const from = VIEW_ORDER.indexOf(previousTemplateRef.current);
    const to = VIEW_ORDER.indexOf(design.template);
    previousTemplateRef.current = design.template;
    setFlipDirection(to >= from ? 1 : -1);
    // Exit (~0.18s) + enter (~0.46s) of the flip, with a little slack.
    const settleDelay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 40 : 760;
    const timer = window.setTimeout(() => setFrameSettled((tick) => tick + 1), settleDelay);
    return () => window.clearTimeout(timer);
  }, [design.template]);

  // Follow the editor: when the section being worked on changes, bring its
  // block on the sheet into view with the nearest (least disruptive) scroll.
  // This only scrolls the canvas pane — focus and the caret stay in the editor.
  useEffect(() => {
    if (!activeSection) return;
    const root = contentRef.current;
    if (!root) return;
    const target = root.querySelector<HTMLElement>(ACTIVE_SELECTOR);
    if (!target) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Wait a beat so a layout swap or accordion change has settled before measuring.
    const timer = window.setTimeout(() => {
      target.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [activeSection, design.template, frameSettled]);

  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;

    const measure = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        // offsetHeight is the unscaled layout height, so the page count stays
        // right when the canvas is zoomed out (mobile auto-fit, 40% zoom).
        const height = element.offsetHeight || element.getBoundingClientRect().height;
        if (height > 0) setContentHeight(height);
      }, 70);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [paper.height]);

  const sheetHeight = Math.max(paper.height, contentHeight);
  const pageCount = Math.max(1, Math.ceil((sheetHeight - 2) / paper.height));

  // Measure where each section sits (unscaled layout pixels) to place split
  // warnings and forced page-break markers. Uses the ratio between rendered
  // and layout height so a scaled canvas still maps to sheet coordinates.
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const scale = root.offsetHeight > 0 ? rootRect.height / root.offsetHeight : 1;
    const map = new Map<SectionId, { top: number; bottom: number }>();
    root.querySelectorAll<HTMLElement>("[data-section]").forEach((node) => {
      const id = node.dataset.section as SectionId | undefined;
      if (!id || map.has(id)) return;
      const rect = node.getBoundingClientRect();
      const top = (rect.top - rootRect.top) / scale;
      const bottom = top + rect.height / scale;
      map.set(id, { top, bottom });
    });

    const splits: Array<{ id: SectionId; top: number; boundary: number }> = [];
    for (const [id, box] of map) {
      for (let boundary = paper.height; boundary < sheetHeight - 4; boundary += paper.height) {
        if (box.top < boundary - 2 && box.bottom > boundary + 2) {
          splits.push({ id, top: box.top, boundary });
        }
      }
    }
    const forced = design.breakBefore
      .map((id) => ({ id, top: map.get(id)?.top ?? -1 }))
      .filter((item) => item.top > 4);
    setFlow({ splits, forced });
  }, [contentHeight, sheetHeight, paper.height, paper.width, design.template, design.breakBefore, design.keepTogether, design.showMetrics, design.sectionScales, design.textScale, design.lineSpacing, data]);

  useEffect(() => {
    onPageCountChange(pageCount);
  }, [pageCount, onPageCountChange]);

  useEffect(() => {
    onHeightChange?.(sheetHeight);
  }, [sheetHeight, onHeightChange]);

  const guideTops = useMemo(() => {
    const tops: number[] = [];
    for (let top = paper.height; top < sheetHeight - 4; top += paper.height) {
      tops.push(top);
    }
    return tops;
  }, [paper.height, sheetHeight]);

  const viewLabel = VIEW_OPTIONS.find((option) => option.id === design.template)?.label ?? "Resume";

  // Inline variables carry the user's text scale, line spacing and per-section
  // sizes (--sec-<id>) onto the sheet; the stylesheet multiplies the density
  // preset by them, so changing density or size never compounds.
  const sheetStyle = {
    width: paper.width,
    minHeight: paper.height,
    "--sheet-pad-y": "0px",
    ...designCssVars(design),
    ...sectionColorCssVars(design),
    // A custom accent is applied as inline variables so it wins over the named accent classes.
    ...(design.accent === "custom" ? accentCssVars(design.customAccent, design.theme) : null),
  } as CSSProperties;

  return (
    <div
      className={cn(
        "resume-sheet",
        `theme-${design.theme}`,
        `accent-${design.accent}`,
        `density-${design.density}`,
        `font-${design.fontFamily}`,
        `sheet-view-${design.template}`,
        design.sectionTint && "has-sec-tint",
      )}
      style={sheetStyle}
      role="region"
      aria-label={`Live resume preview. ${viewLabel} view, ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`}
    >
      <div ref={contentRef} className="resume-sheet-content">
        <AnimatePresence mode="wait" initial={false} custom={flipDirection}>
          <motion.div
            key={design.template}
            className="resume-view-frame"
            custom={flipDirection}
            variants={frameVariants}
            initial="enter"
            animate="center"
            exit="exit"
            style={{
              // Perspective lives on the frame itself (not the sheet) and only matters mid-flip.
              transformPerspective: TILT.perspective,
              transformOrigin: flipDirection > 0 ? "0% 50%" : "100% 50%",
            }}
          >
            {design.template === "editorial" ? (
              <ExecutiveView
                data={data}
                mode="screen"
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "chronicle" ? (
              <ChronicleView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "matrix" ? (
              <MatrixView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "spotlight" ? (
              <SpotlightView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "ledger" ? (
              <LedgerView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "meridian" ? (
              <MeridianView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
            {design.template === "atelier" ? (
              <AtelierView
                data={data}
                showMetrics={design.showMetrics}
                photoShape={design.photoShape}
                photoSize={design.photoSize}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Same mark and name as the printed CV's bottom-right @page footer. */}
      <BrandFoot />

      {design.showGuides
        ? guideTops.map((top, index) => {
            const splitsHere = flow.splits.filter((split) => Math.abs(split.boundary - top) < 1);
            return (
              <div
                key={top}
                className="page-guide"
                style={{ top }}
                aria-hidden="true"
              >
                <span className="page-guide-chip">
                  Page {index + 2} · break at {Math.round(top)}px
                </span>
                {splitsHere.length > 0 ? (
                  <span
                    className={cn(
                      "page-guide-chip",
                      "page-guide-chip-split",
                      splitsHere.some((split) => design.keepTogether.includes(split.id)) && "is-kept",
                    )}
                  >
                    {splitsHere
                      .map((split) => {
                        const label = SECTION_LABELS[split.id] ?? split.id;
                        return design.keepTogether.includes(split.id)
                          ? `${label} kept together (moves whole to page ${index + 2} in print)`
                          : `${label} splits here`;
                      })
                      .join(" · ")}
                  </span>
                ) : null}
              </div>
            );
          })
        : null}

      {flow.forced.map((item) => (
        <div key={`forced-${item.id}`} className="page-guide page-guide-forced" style={{ top: item.top }} aria-hidden="true">
          <span className="page-guide-chip page-guide-chip-forced">
            New page before {SECTION_LABELS[item.id] ?? item.id}
          </span>
        </div>
      ))}
    </div>
  );
}

const SECTION_LABELS: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
};
