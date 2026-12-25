"use client";

import type { CSSProperties } from "react";
import { PAPER_OPTIONS, accentCssVars, designCssVars, sectionColorCssVars } from "@/lib/design";
import type { DesignSettings, ResumeData } from "@/types/resume";
import { BRAND_FOOT_SVG } from "./BrandFoot";
import { CoverLetterSheet } from "./CoverLetterSheet";
import { AtelierView } from "./views/AtelierView";
import { ChronicleView } from "./views/ChronicleView";
import { ExecutiveView } from "./views/ExecutiveView";
import { LedgerView } from "./views/LedgerView";
import { MatrixView } from "./views/MatrixView";
import { MeridianView } from "./views/MeridianView";
import { SpotlightView } from "./views/SpotlightView";

/** Print-size Aether mark (ink-safe colours), inlined so the @page footer needs no request. */
const PRINT_MARK_URL = `url("data:image/svg+xml,${encodeURIComponent(BRAND_FOOT_SVG)}")`;

/**
 * Print-only document.
 *
 * `printLayout: "current"` (default) prints exactly what the preview shows: the
 * selected view, paper theme, section numbers, typography, density and accent.
 *
 * `printLayout: "editorial"` is the optional ATS print mode: the crisp flat
 * single-column Editorial view on white paper, with no section numbers.
 *
 * Per-section page rules (`breakBefore`, `keepTogether`) are emitted as print
 * CSS targeting `[data-section]` in every layout.
 */
export function PrintResume({
  data,
  design,
  coverLetter = "",
}: {
  data: ResumeData;
  design: DesignSettings;
  coverLetter?: string;
}) {
  const paper = PAPER_OPTIONS[design.paperSize];
  const current = design.printLayout === "current";
  const theme = current ? design.theme : "crisp";
  const view = current ? design.template : "editorial";
  const sheetStyle = {
    ...designCssVars(design),
    ...sectionColorCssVars(design),
    ...(design.accent === "custom" ? accentCssVars(design.customAccent, theme) : null),
  } as CSSProperties;

  const breakRules: string[] = [];
  for (const id of design.breakBefore) {
    breakRules.push(
      `.print-document [data-section="${id}"] { break-before: page; page-break-before: always; }`,
    );
  }
  for (const id of design.keepTogether) {
    breakRules.push(
      `.print-document [data-section="${id}"] { break-inside: avoid; page-break-inside: avoid; }`,
    );
  }

  // Printed-page margins (Chromium 131+ / Safari 18.2+ draw @page margin boxes):
  // empty boxes along the top and bottom-left suppress the browser's own print header (date, title)
  // and footer (page URL, page number). The bottom-right box carries only the Aether mark and name.
  const marginBoxes = [
    '  @top-left { content: ""; }',
    '  @top-right { content: ""; }',
    '  @bottom-left { content: ""; }',
    `  @bottom-right { content: ${PRINT_MARK_URL} "  AETHER // CV"; font-family: Arial, Helvetica, sans-serif; font-size: 8pt; letter-spacing: 0.06em; color: #667085; }`,
  ].join("\n");

  return (
    <div className="print-document" aria-hidden="true">
      <style media="print">{`@page {\n  size: ${paper.cssSize};\n  margin: ${paper.margin};\n${marginBoxes}\n}\n${breakRules.join("\n")}`}</style>
      <article
        className={`resume-sheet print-resume theme-${theme} accent-${design.accent} density-${design.density} font-${design.fontFamily} sheet-view-${view}${design.sectionTint ? " has-sec-tint" : ""}`}
        style={sheetStyle}
      >
        <div className="resume-sheet-content">
          {view === "editorial" ? (
            <ExecutiveView
              data={data}
              mode="print"
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
              showIndex={current}
            />
          ) : null}
          {view === "chronicle" ? (
            <ChronicleView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
          {view === "matrix" ? (
            <MatrixView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
          {view === "spotlight" ? (
            <SpotlightView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
          {view === "ledger" ? (
            <LedgerView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
          {view === "meridian" ? (
            <MeridianView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
          {view === "atelier" ? (
            <AtelierView
              data={data}
              showMetrics={design.showMetrics}
              photoShape={design.photoShape}
              photoSize={design.photoSize}
            />
          ) : null}
        </div>
      </article>
      {coverLetter.trim() ? (
        <CoverLetterSheet letter={coverLetter} data={data} design={design} mode="print" />
      ) : null}
    </div>
  );
}
