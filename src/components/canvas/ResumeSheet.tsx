"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PAPER_OPTIONS, VIEW_OPTIONS } from "@/lib/design";
import { cn } from "@/lib/utils";
import type { DesignSettings, ResumeData } from "@/types/resume";
import { ChronicleView } from "./views/ChronicleView";
import { ExecutiveView } from "./views/ExecutiveView";
import { MatrixView } from "./views/MatrixView";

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

  useEffect(() => {
    const element = contentRef.current;
    if (!element) return;

    const measure = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        const height = element.getBoundingClientRect().height;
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

  const sheetStyle = {
    width: paper.width,
    minHeight: paper.height,
    "--sheet-pad-y": "0px",
  } as CSSProperties;

  return (
    <div
      className={cn(
        "resume-sheet",
        `theme-${design.theme}`,
        `accent-${design.accent}`,
        `density-${design.density}`,
        `sheet-view-${design.template}`,
      )}
      style={sheetStyle}
      role="region"
      aria-label={`Live resume preview. ${viewLabel} view, ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`}
    >
      <div ref={contentRef} className="resume-sheet-content">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={design.template}
            className="resume-view-frame"
            initial={{ opacity: 0, y: 16, scale: 0.992 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.995, transition: { duration: 0.16, ease: "easeIn" } }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            {design.template === "editorial" ? (
              <ExecutiveView data={data} mode="screen" showMetrics={design.showMetrics} />
            ) : null}
            {design.template === "chronicle" ? (
              <ChronicleView data={data} showMetrics={design.showMetrics} />
            ) : null}
            {design.template === "matrix" ? (
              <MatrixView data={data} showMetrics={design.showMetrics} />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      {design.showGuides
        ? guideTops.map((top, index) => (
            <div
              key={top}
              className="page-guide"
              style={{ top }}
              aria-hidden="true"
            >
              <span className="page-guide-chip">
                Page {index + 2} · break at {Math.round(top)}px
              </span>
            </div>
          ))
        : null}
    </div>
  );
}
