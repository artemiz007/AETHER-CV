"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  GitCommitVertical,
  LayoutGrid,
  Minus,
  PanelLeft,
  Plus,
  Scan,
  ScrollText,
} from "lucide-react";
import { PAPER_OPTIONS, VIEW_OPTIONS } from "@/lib/design";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import { clamp, cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { DesignSettings, ResumeData, ViewMode } from "@/types/resume";
import { ResumeSheet } from "./ResumeSheet";

const SPRING = SPRINGS.studio;
const TAP = DETENTS.press;
const LIFT = DETENTS.hover;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.6;
const ZOOM_STEP = 0.1;

const VIEW_ICONS: Record<ViewMode, typeof FileText> = {
  editorial: FileText,
  chronicle: GitCommitVertical,
  matrix: LayoutGrid,
  spotlight: PanelLeft,
  ledger: ScrollText,
};

export function CanvasPane({
  data,
  design,
}: {
  data: ResumeData;
  design: DesignSettings;
}) {
  const setDesign = useResumeStore((state) => state.setDesign);
  const paper = PAPER_OPTIONS[design.paperSize];
  const stageRef = useRef<HTMLDivElement>(null);
  const fittedOnceRef = useRef(false);
  const previousPaperRef = useRef(design.paperSize);

  const [viewportWidth, setViewportWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(paper.height);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const updateWidth = () => setViewportWidth(stage.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const fitZoom = useMemo(() => {
    const horizontalPadding = viewportWidth < 640 ? 28 : 64;
    if (viewportWidth <= 0) return 1;
    return clamp(
      Math.round(((viewportWidth - horizontalPadding) / paper.width) * 100) / 100,
      MIN_ZOOM,
      1,
    );
  }, [paper.width, viewportWidth]);

  useEffect(() => {
    if (viewportWidth <= 0 || fittedOnceRef.current) return;
    fittedOnceRef.current = true;
    setZoom(fitZoom);
  }, [fitZoom, viewportWidth]);

  useEffect(() => {
    if (previousPaperRef.current === design.paperSize) return;
    previousPaperRef.current = design.paperSize;
    setZoom(fitZoom);
  }, [design.paperSize, fitZoom]);

  const changeZoom = (value: number) => {
    setZoom(clamp(Math.round(value * 100) / 100, MIN_ZOOM, MAX_ZOOM));
  };

  const zoomPercent = Math.round(zoom * 100);
  const fitPercent = Math.round(fitZoom * 100);
  const scaledWidth = paper.width * zoom;
  const scaledHeight = Math.max(paper.height, sheetHeight) * zoom;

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
              onClick={() => setZoom(fitZoom)}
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
        {/* 3D stage floor behind the sheet: a perspective grid plane and two light pools. Decorative. */}
        <div className="canvas-depth" aria-hidden="true">
          <span className="canvas-depth-aura" />
          <span className="canvas-depth-floor" />
        </div>
        <div className="canvas-stage-inner">
          <div
            className="sheet-scale"
            style={{ width: scaledWidth, height: scaledHeight }}
          >
            <div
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
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
