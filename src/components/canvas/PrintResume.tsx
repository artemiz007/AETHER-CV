"use client";

import { PAPER_OPTIONS } from "@/lib/design";
import type { DesignSettings, ResumeData } from "@/types/resume";
import { ExecutiveView } from "./views/ExecutiveView";

/**
 * Print-only document. Always uses the crisp Editorial layout so the PDF is
 * ATS-friendly and ink-efficient, regardless of the on-screen theme.
 */
export function PrintResume({
  data,
  design,
}: {
  data: ResumeData;
  design: DesignSettings;
}) {
  const paper = PAPER_OPTIONS[design.paperSize];
  return (
    <div className="print-document" aria-hidden="true">
      <style media="print">{`@page { size: ${paper.cssSize}; margin: ${paper.margin}; }`}</style>
      <article className="resume-sheet print-resume theme-crisp accent-cyan density-comfortable">
        <div className="resume-sheet-content">
          <ExecutiveView data={data} mode="print" showMetrics={design.showMetrics} />
        </div>
      </article>
    </div>
  );
}
