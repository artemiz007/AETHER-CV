"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlignCenter,
  FileText,
  GitCommitVertical,
  LayoutGrid,
  LayoutPanelTop,
  Minus,
  PanelLeft,
  Plus,
  Scan,
  ScrollText,
} from "lucide-react";
import {
  DENSITY_OPTIONS,
  PAPER_OPTIONS,
  SAFE_FIT_LIMITS,
  VIEW_OPTIONS,
  formatPx,
} from "@/lib/design";
import {
  MIN_READABLE_BODY_PX,
  findOnePageFit,
  findPrintDocument,
  inspectPrintSheet,
  inspectSheet,
} from "@/lib/fitOnePage";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import { orderedVisibleSections } from "@/lib/resumeDisplay";
import { FIT_PAGES_EVENT } from "@/lib/studioEvents";
import { clamp, cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { DesignSettings, ResumeData, ViewMode } from "@/types/resume";
import { CoverLetterSheet } from "./CoverLetterSheet";
import { FitControls } from "./FitControls";
import { ResumeSheet } from "./ResumeSheet";

const SPRING = SPRINGS.studio;
const TAP = DETENTS.press;
const LIFT = DETENTS.hover;
const MIN_ZOOM = 0.4;
/** Auto-fit may go below the manual zoom floor so a 320px phone still shows the whole sheet. */
const MIN_FIT_ZOOM = 0.25;
const MAX_ZOOM = 1.6;
const ZOOM_STEP = 0.1;
/** Typography morph duration (matches the `.sheet-transform .resume-sheet` transition in resume.css). */
const MORPH_MS = 500;
/** Morph + ResumeSheet's 70ms height debounce + margin. */
const MORPH_SETTLE_MS = MORPH_MS + 150;

/** Wait for the typography morph to finish before measuring (short under reduced motion). */
function morphSettleMs(): number {
  if (typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce") {
    return 120;
  }
  return MORPH_SETTLE_MS;
}

const VIEW_ICONS: Record<ViewMode, typeof FileText> = {
  editorial: FileText,
  chronicle: GitCommitVertical,
  matrix: LayoutGrid,
  spotlight: PanelLeft,
  ledger: ScrollText,
  meridian: LayoutPanelTop,
  atelier: AlignCenter,
};

export function CanvasPane({
  data,
  design,
}: {
  data: ResumeData;
  design: DesignSettings;
}) {
  const setDesign = useResumeStore((state) => state.setDesign);
  const coverLetter = useResumeStore((state) => state.coverLetter);
  const paper = PAPER_OPTIONS[design.paperSize];
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetHostRef = useRef<HTMLDivElement>(null);
  const coverHostRef = useRef<HTMLDivElement>(null);
  const [coverHeight, setCoverHeight] = useState(0);
  const hasCover = coverLetter.trim().length > 0;
  /** Gap between the CV sheet and the cover letter sheet in the preview (px). */
  const COVER_GAP = 24;
  const previousPaperRef = useRef(design.paperSize);
  // True while the sheet follows the pane width (auto fit). A manual zoom turns it off;
  // the Fit button, a breakpoint crossing or a paper change turns it back on.
  const fitFollowRef = useRef(true);

  const [viewportWidth, setViewportWidth] = useState(0);
  const [stagePadding, setStagePadding] = useState(64);
  const [zoom, setZoom] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(paper.height);
  const wasMobileRef = useRef<boolean | null>(null);

  // Fit-to-pages: nudges text size and line spacing until the sheet fills the
  // requested number of pages. It stops at the typography limits and reports.
  const [fitTarget, setFitTarget] = useState<number | null>(null);
  const [fitNote, setFitNote] = useState<string | null>(null);
  const fitAttemptsRef = useRef(0);
  const fitNoteTimer = useRef<number | null>(null);
  /** Selected fit control: the shared-layout pill glides between 1 and 2 pages. */
  const [activeFit, setActiveFit] = useState<1 | 2 | null>(null);
  /** Manual fit popover in the toolbar (text size / line spacing / density). */
  const [manualOpen, setManualOpen] = useState(false);
  const fitBusyRef = useRef(false);
  const fitCheckTimerRef = useRef<number | null>(null);
  /** Re-checks the two-page fit loop after a typography morph settles. */
  const [fitTick, setFitTick] = useState(0);
  const fitMorphAtRef = useRef(0);

  const showFitNote = useCallback((note: string, sticky = false) => {
    if (fitNoteTimer.current !== null) window.clearTimeout(fitNoteTimer.current);
    setFitNote(note);
    if (!sticky) {
      fitNoteTimer.current = window.setTimeout(() => setFitNote(null), 4200);
    }
  }, []);

  /** A manual change takes over from the automatic fit: stop the loop, drop the pill and clear the note. */
  const handleManualEdit = useCallback(() => {
    fitAttemptsRef.current = 0;
    setFitTarget(null);
    setActiveFit(null);
    if (fitNoteTimer.current !== null) {
      window.clearTimeout(fitNoteTimer.current);
      fitNoteTimer.current = null;
    }
    setFitNote(null);
  }, []);

  const startFit = useCallback(
    (pages: number) => {
      fitAttemptsRef.current = 10;
      setManualOpen(false);
      if (pages === 1 || pages === 2) setActiveFit(pages);
      showFitNote(`Fitting to ${pages} ${pages === 1 ? "page" : "pages"}…`, true);
      setFitTarget(pages);
    },
    [showFitNote],
  );

  // One-page fit: find the best readable plan, apply it, then verify the live
  // sheet. If no readable plan fits one page, apply the tightest readable plan
  // and say so. If the result breaks the layout, restore the old settings.
  const fitToOnePage = useCallback(() => {
    setManualOpen(false);
    setActiveFit(1);
    const sheet = sheetHostRef.current?.querySelector<HTMLElement>(".resume-sheet");
    if (!sheet) return;
    const state = useResumeStore.getState();
    const current = state.design;
    const printRoot = findPrintDocument();
    const before = inspectSheet(sheet, PAPER_OPTIONS[current.paperSize]);
    const beforePrint = inspectPrintSheet(printRoot, current.paperSize, current.breakBefore);
    if (before.fits && !before.broken && beforePrint.fits && !beforePrint.broken) {
      showFitNote("Already fits on one page.");
      return;
    }
    if (fitBusyRef.current) return;
    const visible = orderedVisibleSections(state.data, { showMetrics: current.showMetrics });
    const plan = findOnePageFit(sheet, printRoot, current, current.paperSize, visible);
    if (!plan || plan.minBodyPx < MIN_READABLE_BODY_PX - 0.05) {
      showFitNote("Could not fit 1 page. Use Manual fit to adjust.", true);
      return;
    }

    const previous = {
      density: current.density,
      textScale: current.textScale,
      lineSpacing: current.lineSpacing,
    };
    fitBusyRef.current = true;
    fitMorphAtRef.current = performance.now();
    setDesign({ density: plan.density, textScale: plan.textScale, lineSpacing: plan.lineSpacing });
    showFitNote(plan.fits ? "Fitting to one page…" : "Compressing to the smallest readable size…", true);

    if (fitCheckTimerRef.current !== null) window.clearTimeout(fitCheckTimerRef.current);
    fitCheckTimerRef.current = window.setTimeout(() => {
      fitCheckTimerRef.current = null;
      const live = useResumeStore.getState();
      const liveSheet = sheetHostRef.current?.querySelector<HTMLElement>(".resume-sheet");
      const result = liveSheet
        ? inspectSheet(liveSheet, PAPER_OPTIONS[live.design.paperSize])
        : null;
      const printResult = inspectPrintSheet(
        findPrintDocument(),
        live.design.paperSize,
        live.design.breakBefore,
      );
      fitBusyRef.current = false;
      if (
        result &&
        result.fits &&
        !result.broken &&
        printResult.fits &&
        !printResult.broken
      ) {
        const label =
          DENSITY_OPTIONS.find((option) => option.id === plan.density)?.label ?? plan.density;
        const densityNote = plan.density !== previous.density ? `${label} density. ` : "";
        if (plan.fits) {
          showFitNote(`Fitted to 1 page. ${densityNote}Text: ${formatPx(plan.minBodyPx)}.`);
        } else {
          showFitNote(
            `Could not fit 1 page. Compressed to the smallest readable size (${formatPx(plan.minBodyPx)}).`,
            true,
          );
        }
      } else if (!plan.fits && result && !result.broken && !printResult.broken) {
        // The CV still spills past one page, but the layout is intact and readable:
        // keep the tighter settings so the visitor gets the most compact readable CV.
        const label =
          DENSITY_OPTIONS.find((option) => option.id === plan.density)?.label ?? plan.density;
        const densityNote = plan.density !== previous.density ? `${label} density. ` : "";
        showFitNote(
          `Could not fit 1 page. ${densityNote}Smallest readable text: ${formatPx(plan.minBodyPx)}.`,
          true,
        );
      } else {
        setDesign(previous);
        showFitNote("Could not fit 1 page. The CV was not changed.", true);
      }
    }, morphSettleMs());
  }, [setDesign, showFitNote]);

  useEffect(() => {
    const onFit = (event: Event) => {
      const pages = (event as CustomEvent<{ pages?: number }>).detail?.pages;
      if (pages === 1) fitToOnePage();
      else if (pages === 2) startFit(2);
    };
    window.addEventListener(FIT_PAGES_EVENT, onFit);
    return () => window.removeEventListener(FIT_PAGES_EVENT, onFit);
  }, [fitToOnePage, startFit]);

  useEffect(
    () => () => {
      if (fitNoteTimer.current !== null) window.clearTimeout(fitNoteTimer.current);
      if (fitCheckTimerRef.current !== null) window.clearTimeout(fitCheckTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (fitTarget === null) return;
    // Wait for the CSS typography morph from the previous step to finish before measuring,
    // so every step is visible and lands on its final height instead of chasing mid-morph values.
    const settle = morphSettleMs();
    const sinceMorph = performance.now() - fitMorphAtRef.current;
    if (sinceMorph < settle) {
      const timer = window.setTimeout(() => setFitTick((tick) => tick + 1), settle - sinceMorph);
      return () => window.clearTimeout(timer);
    }
    const current = useResumeStore.getState().design;
    // The automatic two-page fit stays inside the safe readable window; manual fit can override it.
    const limits = SAFE_FIT_LIMITS;
    const targetHeight = fitTarget * paper.height - 4;
    const measured = Math.max(paper.height, sheetHeight);
    const fits = Math.ceil((sheetHeight - 2) / paper.height) <= fitTarget;
    const ratio = targetHeight / measured;

    const finish = (note: string) => {
      setFitTarget(null);
      showFitNote(note);
    };

    // Settled: the page count matches and the space is well used (or attempts ran out).
    if ((fits && ratio <= 1.07 && ratio >= 0.8) || fitAttemptsRef.current <= 0) {
      const pages = Math.max(1, Math.ceil((sheetHeight - 2) / paper.height));
      finish(
        pages <= fitTarget
          ? `Fitted to ${pages} ${pages === 1 ? "page" : "pages"}.`
          : `Best fit is ${pages} pages — text size and line spacing reached their limits.`,
      );
      return;
    }

    const factor = fits ? Math.min(1.07, Math.max(0.9, ratio)) : Math.max(0.8, Math.min(0.97, ratio));
    const round = (value: number) => Math.round(value * 100) / 100;
    const nextText = clamp(round(current.textScale * Math.pow(factor, 0.75)), limits.textScale.min, limits.textScale.max);
    const nextLine = clamp(
      round(current.lineSpacing * Math.pow(factor, 0.25)),
      limits.lineSpacing.min,
      limits.lineSpacing.max,
    );
    if (Math.abs(nextText - current.textScale) < 0.005 && Math.abs(nextLine - current.lineSpacing) < 0.005) {
      const pages = Math.max(1, Math.ceil((sheetHeight - 2) / paper.height));
      finish(`Best fit is ${pages} pages — text size and line spacing reached their limits.`);
      return;
    }
    fitAttemptsRef.current -= 1;
    fitMorphAtRef.current = performance.now();
    setDesign({ textScale: nextText, lineSpacing: nextLine });
  }, [fitTarget, fitTick, sheetHeight, pageCount, paper.height, setDesign, showFitNote]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let settleTimer: number | null = null;
    const updateWidth = () => {
      // While the editor/preview split is moving, wait until it settles: the zoom
      // stays the same during a resize, so there is no need to re-render the sheet
      // every frame just to update the fit read-out.
      const root = document.documentElement;
      if (root.classList.contains("is-pane-resizing") || root.classList.contains("is-pane-tweening")) {
        if (settleTimer !== null) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
          settleTimer = null;
          updateWidth();
        }, 90);
        return;
      }
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      // Measure the real horizontal gutter: the compact 14px gutters only apply at
      // phone window widths (@media max-width: 720px), while the desktop split can
      // make the stage narrower than 640px (e.g. 1024px window → 584px stage), so a
      // stage-width guess overflowed the sheet by the difference.
      const inner = stage.querySelector<HTMLElement>(".canvas-stage-inner");
      const innerStyle = inner ? getComputedStyle(inner) : null;
      setStagePadding(
        innerStyle ? (parseFloat(innerStyle.paddingLeft) || 0) + (parseFloat(innerStyle.paddingRight) || 0) : 64,
      );
      setViewportWidth(stage.clientWidth);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(stage);
    window.addEventListener("aether-pane-resize-end", updateWidth);
    return () => {
      observer.disconnect();
      window.removeEventListener("aether-pane-resize-end", updateWidth);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, []);

  const fitZoom = useMemo(() => {
    if (viewportWidth <= 0) return 1;
    // Floor, not round: rounding up can make the fitted sheet a few pixels wider than
    // the pane, which adds a horizontal scrollbar on narrow screens.
    return clamp(Math.floor(((viewportWidth - stagePadding) / paper.width) * 100) / 100, MIN_FIT_ZOOM, 1);
  }, [paper.width, viewportWidth, stagePadding]);

  useEffect(() => {
    if (viewportWidth <= 0) return;
    // Crossing the single-pane breakpoint (e.g. desktop → phone) re-fits the sheet so
    // it never lands at desktop zoom inside a 390px preview. Manual zoom is kept within a mode.
    // Compare the window width, not the stage width: at 1440px the canvas pane itself is only
    // ~1000px wide, so a stage-width test would already look "mobile" on desktop and miss the crossing.
    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    const crossed = wasMobileRef.current !== null && wasMobileRef.current !== isMobile;
    wasMobileRef.current = isMobile;
    if (crossed) fitFollowRef.current = true;
    // Auto fit follows the pane width: resizing the editor/preview split re-fits the sheet
    // (never wider than the pane) unless the visitor picked a manual zoom.
    if (fitFollowRef.current) setZoom(fitZoom);
  }, [fitZoom, viewportWidth]);

  useEffect(() => {
    if (previousPaperRef.current === design.paperSize) return;
    previousPaperRef.current = design.paperSize;
    fitFollowRef.current = true;
    setZoom(fitZoom);
  }, [design.paperSize, fitZoom]);

  const changeZoom = (value: number) => {
    fitFollowRef.current = false;
    setZoom(clamp(Math.round(value * 100) / 100, MIN_ZOOM, MAX_ZOOM));
  };

  // Measure the cover letter sheet so the scaled stage (and its scroll area) grows to hold it.
  useEffect(() => {
    const node = coverHostRef.current;
    if (!node || !hasCover) {
      setCoverHeight(0);
      return;
    }
    const update = () => setCoverHeight(node.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasCover, coverLetter, design]);

  const zoomPercent = Math.round(zoom * 100);
  const fitPercent = Math.round(fitZoom * 100);
  const scaledWidth = paper.width * zoom;
  const scaledHeight = (Math.max(paper.height, sheetHeight) + (hasCover ? COVER_GAP + coverHeight : 0)) * zoom;

  return (
    <div className="canvas-pane">
      <div className="canvas-toolbar">
        <div className="view-switch" role="group" aria-label="Live resume presentation mode">
          {VIEW_OPTIONS.map((option) => {
            const active = design.template === option.id;
            const Icon = VIEW_ICONS[option.id];
            return (
              <motion.button
                key={option.id}
                type="button"
                className={cn("view-switch-btn", active && "is-active")}
                aria-pressed={active}
                title={`${option.label}: ${option.hint}`}
                onClick={() => setDesign({ template: option.id })}
                whileHover={LIFT}
                whileTap={TAP}
                transition={DETENTS.transition}
              >
                {active ? (
                  <motion.span
                    layoutId="canvas-view-pill"
                    className="view-switch-pill"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <Icon size={13} aria-hidden="true" />
                <span>{option.shortLabel}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="canvas-tools">
          <span className="canvas-meta" title={`${paper.width} × ${paper.height} px sheet`}>
            <span className="canvas-meta-label">Pages</span>
            <span className="canvas-meta-value">
              {String(pageCount).padStart(2, "0")} · {paper.label}
            </span>
          </span>

          <div className="fit-pages" role="group" aria-label="Fit resume to a page count">
            <motion.button
              type="button"
              className={cn("zoom-fit-btn fit-pages-btn", activeFit === 1 && "is-active")}
              aria-pressed={activeFit === 1}
              onClick={fitToOnePage}
              aria-label="Fit resume to 1 page without making the text too small or breaking the layout"
              title="Fit the CV to 1 page safely"
              whileHover={LIFT}
              whileTap={TAP}
              transition={DETENTS.transition}
            >
              {activeFit === 1 ? (
                <motion.span
                  layoutId="fit-pages-pill"
                  className="fit-pages-pill"
                  transition={SPRING}
                  aria-hidden="true"
                />
              ) : null}
              <span>Fit to 1 page</span>
            </motion.button>
            <motion.button
              type="button"
              className={cn("zoom-fit-btn fit-pages-btn", activeFit === 2 && "is-active")}
              aria-pressed={activeFit === 2}
              onClick={() => startFit(2)}
              aria-label="Fit resume to 2 pages by adjusting text size and line spacing"
              title="Fit the CV to 2 pages"
              whileHover={LIFT}
              whileTap={TAP}
              transition={DETENTS.transition}
            >
              {activeFit === 2 ? (
                <motion.span
                  layoutId="fit-pages-pill"
                  className="fit-pages-pill"
                  transition={SPRING}
                  aria-hidden="true"
                />
              ) : null}
              <span>Fit to 2 pages</span>
            </motion.button>
          </div>

          <div className="fit-manual-wrap">
            <FitControls
              pageCount={pageCount}
              open={manualOpen}
              onToggle={() => setManualOpen((value) => !value)}
              onClose={() => setManualOpen(false)}
              onManualEdit={handleManualEdit}
            />
          </div>

          {fitNote ? (
            <span className="canvas-fit-note" role="status" aria-live="polite">
              {fitNote}
            </span>
          ) : null}

          <div className="zoom-controls" role="group" aria-label="Canvas zoom">
            <motion.button
              type="button"
              className="icon-btn zoom-btn"
              onClick={() => changeZoom(zoom - ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM + 0.001}
              aria-label="Zoom out"
              title="Zoom out"
              whileHover={zoom <= MIN_ZOOM + 0.001 ? undefined : LIFT}
              whileTap={zoom <= MIN_ZOOM + 0.001 ? undefined : TAP}
              transition={DETENTS.transition}
            >
              <Minus size={14} aria-hidden="true" />
            </motion.button>
            <output className="zoom-readout" aria-live="polite" aria-label={`Zoom ${zoomPercent} percent`}>
              {zoomPercent}%
            </output>
            <motion.button
              type="button"
              className="icon-btn zoom-btn"
              onClick={() => changeZoom(zoom + ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM - 0.001}
              aria-label="Zoom in"
              title="Zoom in"
              whileHover={zoom >= MAX_ZOOM - 0.001 ? undefined : LIFT}
              whileTap={zoom >= MAX_ZOOM - 0.001 ? undefined : TAP}
              transition={DETENTS.transition}
            >
              <Plus size={14} aria-hidden="true" />
            </motion.button>
            <motion.button
              type="button"
              className={cn("zoom-fit-btn", Math.abs(zoom - fitZoom) < 0.005 && "is-fit")}
              onClick={() => {
                fitFollowRef.current = true;
                setZoom(fitZoom);
              }}
              aria-label={`Fit sheet to pane width (${fitPercent} percent)`}
              title={`Fit to pane width (${fitPercent}%)`}
              whileHover={LIFT}
              whileTap={TAP}
              transition={DETENTS.transition}
            >
              <Scan size={13} aria-hidden="true" />
              <span>Fit</span>
            </motion.button>
          </div>
        </div>
      </div>

      <div
        ref={stageRef}
        className="canvas-stage"
        tabIndex={0}
        role="region"
        aria-label="Resume canvas. Scroll to pan; use the zoom controls above to resize the sheet."
      >
        {/* Animated grid backdrop behind the sheet: a drifting flat grid, a perspective grid
            floor and two light pools. Decorative. */}
        <div className="canvas-depth" aria-hidden="true">
          <span className="canvas-depth-grid" />
          <span className="canvas-depth-aura" />
          <span className="canvas-depth-floor" />
        </div>
        <div className="canvas-stage-inner">
          <div
            className="sheet-scale"
            style={{ width: scaledWidth, height: scaledHeight }}
          >
            <div
              ref={sheetHostRef}
              className="sheet-transform"
              style={{
                width: paper.width,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
              }}
            >
              <ResumeSheet
                data={data}
                design={design}
                onPageCountChange={setPageCount}
                onHeightChange={setSheetHeight}
              />
              {hasCover ? (
                <div ref={coverHostRef} className="cover-preview-sheet">
                  <CoverLetterSheet letter={coverLetter} data={data} design={design} mode="screen" />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
