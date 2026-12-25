"use client";

import type { CSSProperties } from "react";
import { PAPER_OPTIONS, accentCssVars, designCssVars, sectionColorCssVars } from "@/lib/design";
import { displayName } from "@/lib/resumeDisplay";
import { cn } from "@/lib/utils";
import type { DesignSettings, ResumeData } from "@/types/resume";
import { BrandFoot } from "./BrandFoot";
import { ContactInline } from "./views/shared";

type LetterBlock = string[];

/**
 * Splits the edited cover letter into paragraphs. The generated draft opens with
 * a block that repeats the name, headline and contacts; the sheet already shows
 * that header from the resume, so the repeated block is dropped when its first
 * line is the name.
 */
export function coverLetterBlocks(letter: string, fullName: string): LetterBlock[] {
  const clean = letter.replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];
  const blocks = clean
    .split(/\n{2,}/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trimEnd())
        .filter((line) => line.trim().length > 0),
    )
    .filter((lines) => lines.length > 0);
  const name = fullName.trim().toLowerCase();
  if (name && blocks.length > 1 && blocks[0][0].trim().toLowerCase() === name) {
    blocks.shift();
  }
  return blocks;
}

/**
 * Cover letter sheet. Uses the same paper, theme, accent, typeface and footer
 * as the CV, so the printed letter follows the CV in the same style.
 */
export function CoverLetterSheet({
  letter,
  data,
  design,
  mode = "screen",
}: {
  letter: string;
  data: ResumeData;
  design: DesignSettings;
  mode?: "screen" | "print";
}) {
  const paper = PAPER_OPTIONS[design.paperSize];
  const theme = mode === "print" && design.printLayout !== "current" ? "crisp" : design.theme;
  const blocks = coverLetterBlocks(letter, data.profile.fullName);
  const sheetStyle = {
    width: paper.width,
    minHeight: paper.height,
    ...designCssVars(design),
    ...sectionColorCssVars(design),
    ...(design.accent === "custom" ? accentCssVars(design.customAccent, theme) : null),
  } as CSSProperties;

  return (
    <article
      className={cn(
        "resume-sheet cover-sheet",
        mode === "print" && "print-resume",
        `theme-${theme}`,
        `accent-${design.accent}`,
        `density-${design.density}`,
        `font-${design.fontFamily}`,
        `sheet-view-${design.template}`,
        design.sectionTint && "has-sec-tint",
      )}
      style={sheetStyle}
      role="region"
      aria-label="Cover letter"
    >
      <div className="resume-sheet-content cover-sheet-content">
        <header className="rv-header cover-sheet-head">
          <h1 className="rv-name">{displayName(data.profile)}</h1>
          {data.profile.headline.trim() ? <p className="rv-headline">{data.profile.headline.trim()}</p> : null}
          <ContactInline profile={data.profile} />
        </header>
        <div className="cover-sheet-body">
          {blocks.map((lines, index) => (
            <p key={index} className="cover-sheet-para">
              {lines.map((line, lineIndex) => (
                <span key={lineIndex}>
                  {lineIndex > 0 ? <br /> : null}
                  {line}
                </span>
              ))}
            </p>
          ))}
        </div>
      </div>
      <BrandFoot />
    </article>
  );
}
