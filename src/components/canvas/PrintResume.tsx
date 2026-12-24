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

  // Page footer: name on the left, "Page X of Y" on the right, on every printed page.
  // Uses @page margin boxes (Chromium 131+); other browsers skip the footer and still print the CV.
  const cssText = (value: string) => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ")}"`;
  const footerName = cssText(data.profile.fullName.trim() || "Resume");
  const footerMarginBoxes = design.printFooter
    ? `\n  @bottom-left { content: ${footerName}; font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #667085; }\n  @bottom-right { content: "Page " counter(page) " of " counter(pages); font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #667085; }`
    : "";

  return (
    <div className="print-document" aria-hidden="true">
      <style media="print">{`@page { size: ${paper.cssSize}; margin: ${paper.margin};${footerMarginBoxes}\n}\n${breakRules.join("\n")}`}</style>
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
