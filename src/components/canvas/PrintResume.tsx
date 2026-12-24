"use client";

import type { CSSProperties } from "react";
import { PAPER_OPTIONS, accentCssVars, designCssVars, sectionColorCssVars } from "@/lib/design";
import type { DesignSettings, ResumeData } from "@/types/resume";
import { AtelierView } from "./views/AtelierView";
import { ChronicleView } from "./views/ChronicleView";
import { ExecutiveView } from "./views/ExecutiveView";
import { LedgerView } from "./views/LedgerView";
import { MatrixView } from "./views/MatrixView";
import { MeridianView } from "./views/MeridianView";
import { SpotlightView } from "./views/SpotlightView";

/** Print-size Aether mark (ink-safe colours), inlined so the @page footer needs no request. */
const PRINT_MARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 32 32" fill="none">' +
  '<defs><linearGradient id="g" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">' +
  '<stop stop-color="#6366F1"/><stop offset="1" stop-color="#38BDF8"/></linearGradient></defs>' +
  '<path d="M7.5 24.5 16 7l8.5 17.5" stroke="url(#g)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M11.3 19.2h9.4" stroke="#6366F1" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="16" cy="7" r="2.1" fill="#38BDF8"/>' +
  "</svg>";
const PRINT_MARK_URL = `url("data:image/svg+xml,${encodeURIComponent(PRINT_MARK_SVG)}")`;

/**
 * Print-only document.
 *
 * `printLayout: "editorial"` (default) keeps the crisp single-column Editorial
 * view on light paper so the PDF is ATS-friendly, while the user's typography,
 * density and accent are honoured on paper too.
 *
 * `printLayout: "current"` prints the layout and paper theme shown on screen.
 *
 * Per-section page rules (`breakBefore`, `keepTogether`) are emitted as print
 * CSS targeting `[data-section]` in every layout.
 */
export function PrintResume({
  data,
  design,
}: {
  data: ResumeData;
  design: DesignSettings;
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
            <ExecutiveView data={data} mode="print" showMetrics={design.showMetrics} />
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
    </div>
  );
}
