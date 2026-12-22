"use client";

import { useEffect, useRef, useState } from "react";
import { Download, PencilLine, Printer } from "lucide-react";
import { PrintResume } from "@/components/canvas/PrintResume";
import { ResumeSheet } from "@/components/canvas/ResumeSheet";
import { BrandMark } from "@/components/ui/BrandMark";
import { PAPER_OPTIONS } from "@/lib/design";
import { displayName } from "@/lib/resumeDisplay";
import { clamp, cn } from "@/lib/utils";
import type { ResumeSnapshot } from "@/types/resume";

/**
 * Read-only view for a shared resume link (#r=...). Data comes from the URL
 * hash, never from the viewer's own saved resume. The viewer can print or
 * import a copy into their own studio.
 */
export function SharePreview({
  snapshot,
  onImport,
  onExit,
}: {
  snapshot: ResumeSnapshot;
  onImport: () => void;
  onExit: () => void;
}) {
  const { data, design } = snapshot;
  const paper = PAPER_OPTIONS[design.paperSize];
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [pages, setPages] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(paper.height);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => setStageWidth(stage.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setSheetHeight(paper.height);
  }, [paper.height]);

  const zoom = stageWidth > 0 ? clamp((stageWidth - (stageWidth < 640 ? 24 : 72)) / paper.width, 0.3, 1) : 1;
  const scaledWidth = paper.width * zoom;
  const scaledHeight = Math.max(paper.height, sheetHeight) * zoom;
  const name = data.profile.fullName.trim() || "Shared resume";

  return (
    <>
      <div className="share-preview">
        <header className="share-bar">
          <div className="share-brand">
            <BrandMark size={28} />
            <div className="share-brand-copy">
              <span className="share-eyebrow">Read-only shared resume</span>
              <h1 className="share-name">{name}</h1>
            </div>
          </div>
          <div className="share-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
              <Printer size={14} aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExit}>
              <PencilLine size={14} aria-hidden="true" />
              <span>Open my studio</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onImport}>
              <Download size={14} aria-hidden="true" />
              <span>Import a copy</span>
            </button>
          </div>
        </header>

        <div
          ref={stageRef}
          className="share-stage"
          role="region"
          aria-label={`Shared resume by ${name}. ${design.template} layout, ${pages} ${pages === 1 ? "page" : "pages"}.`}
        >
          <div className="share-sheet-scale" style={{ width: scaledWidth, height: scaledHeight }}>
            <div
              className="sheet-transform"
              style={{ width: paper.width, transform: `scale(${zoom})`, transformOrigin: "top left" }}
            >
              <ResumeSheet data={data} design={design} onPageCountChange={setPages} onHeightChange={setSheetHeight} />
            </div>
          </div>
        </div>

        <footer className={cn("share-foot")}>
          <span>
            {String(pages).padStart(2, "0")} · {paper.label} · {design.template} layout · {design.theme} paper
          </span>
          <span>The data lives in this link only. Nothing was sent to a server.</span>
        </footer>
      </div>
      <PrintResume data={data} design={design} />
    </>
  );
}
