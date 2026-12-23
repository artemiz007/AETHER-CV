import { DENSITY_BASE, PAPER_OPTIONS, SAFE_FIT_LIMITS, TYPOGRAPHY_LIMITS, sectionScale } from "./design";
import type { Density, DesignSettings, PaperSize, SectionId } from "@/types/resume";

/** Smallest body text the one-page fit accepts (layout px; about 8pt on A4). */
export const MIN_READABLE_BODY_PX = 10.5;

/** Layout tolerance while measuring the sheet (px). */
const FIT_TOLERANCE_PX = 1;

/** Extra room left free on the printed page so a rounding tick cannot spill to page 2 (px). */
const PRINT_SAFETY_PX = 2;

const TEXT_STEP = TYPOGRAPHY_LIMITS.textScale.step;
const LINE_STEP = TYPOGRAPHY_LIMITS.lineSpacing.step;

/** Tightest to loosest. A fit only moves toward a tighter density, never looser. */
const DENSITY_TIGHTNESS: Density[] = ["compact", "comfortable", "spacious"];

export interface OnePageFit {
  density: Density;
  textScale: number;
  lineSpacing: number;
  /** Smallest visible section body text after the fit (px). */
  minBodyPx: number;
  /** True when the plan fits the CV on one page (screen and print). */
  fits: boolean;
}

export interface SheetInspection {
  height: number;
  fits: boolean;
  broken: boolean;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Smallest section multiplier among the sections the visitor can see. */
export function smallestSectionScale(
  design: Pick<DesignSettings, "sectionScales">,
  visibleSections: SectionId[],
): number {
  let min = 1;
  for (const id of visibleSections) {
    min = Math.min(min, sectionScale(design, id));
  }
  return min;
}

/**
 * True when content is clipped horizontally or an element sits outside the
 * sheet content box, which means the layout is broken.
 */
function hasBrokenLayout(sheet: HTMLElement, content: HTMLElement, paperWidth: number): boolean {
  if (sheet.scrollWidth > sheet.clientWidth + 2) return true;
  if (content.scrollWidth > content.clientWidth + 2) return true;

  const sheetRect = sheet.getBoundingClientRect();
  const contentRect = content.getBoundingClientRect();
  const scale = sheetRect.width > 0 && paperWidth > 0 ? sheetRect.width / paperWidth : 1;
  const tolerance = 2 * Math.max(0.25, Math.abs(scale));

  const nodes = content.querySelectorAll<HTMLElement>("*");
  for (const node of nodes) {
    if (node.getClientRects().length === 0) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) continue;
    if (rect.right > contentRect.right + tolerance || rect.left < contentRect.left - tolerance) {
      return true;
    }
    if (node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 2) {
      const style = window.getComputedStyle(node);
      const clips = style.overflowX === "hidden" || style.overflowX === "clip";
      if (clips && style.textOverflow !== "ellipsis") return true;
    }
  }
  return false;
}

/** Measures the live sheet: does the content fit the paper, and is the layout intact? */
export function inspectSheet(
  sheet: HTMLElement,
  paper: { width: number; height: number },
): SheetInspection {
  const content = sheet.querySelector<HTMLElement>(".resume-sheet-content");
  if (!content) return { height: Number.POSITIVE_INFINITY, fits: false, broken: true };
  // Snap the CSS typography morph to its final values for this synchronous measurement.
  const hadMeasuring = sheet.classList.contains("is-measuring");
  sheet.classList.add("is-measuring");
  try {
    void sheet.offsetHeight;
    const height = content.offsetHeight;
    return {
      height,
      fits: height <= paper.height + FIT_TOLERANCE_PX,
      broken: hasBrokenLayout(sheet, content, paper.width),
    };
  } finally {
    if (!hadMeasuring) sheet.classList.remove("is-measuring");
  }
}

/** The print-only document that the browser prints (not the share preview copy). */
export function findPrintDocument(): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(".print-document");
  for (const node of candidates) {
    if (!node.closest(".share-preview")) return node;
  }
  return null;
}

/**
 * Measures the print document at the real printed page width. The document is
 * shown off-screen for one synchronous layout read and restored before this
 * function returns, so nothing is ever painted.
 */
export function inspectPrintSheet(
  printRoot: HTMLElement | null,
  paperSize: PaperSize,
  breakBefore: SectionId[] = [],
): SheetInspection {
  const paper = PAPER_OPTIONS[paperSize];
  if (!printRoot) return { height: Number.POSITIVE_INFINITY, fits: false, broken: true };
  const sheet = printRoot.querySelector<HTMLElement>(".resume-sheet");
  const content = sheet?.querySelector<HTMLElement>(".resume-sheet-content");
  if (!sheet || !content) return { height: Number.POSITIVE_INFINITY, fits: false, broken: true };

  const hadMeasuring = sheet.classList.contains("is-measuring");
  sheet.classList.add("is-measuring");
  const previousStyle = printRoot.getAttribute("style");
  printRoot.style.display = "block";
  printRoot.style.position = "fixed";
  printRoot.style.left = "-100000px";
  printRoot.style.top = "0";
  printRoot.style.width = `${paper.print.width}px`;
  printRoot.style.visibility = "hidden";
  printRoot.style.pointerEvents = "none";
  void printRoot.offsetHeight;

  try {
    const height = content.offsetHeight;
    const contentRect = content.getBoundingClientRect();
    let broken = content.scrollWidth > content.clientWidth + 2;
    if (!broken) {
      for (const node of content.querySelectorAll<HTMLElement>("*")) {
        if (node.getClientRects().length === 0) continue;
        const rect = node.getBoundingClientRect();
        if (rect.width <= 0 && rect.height <= 0) continue;
        if (rect.right > contentRect.right + 2 || rect.left < contentRect.left - 2) {
          broken = true;
          break;
        }
      }
    }

    // A forced page break before a visible section always gives a second page.
    let forcedBreak = false;
    for (const id of breakBefore) {
      const node = content.querySelector<HTMLElement>(`[data-section="${id}"]`);
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      if (rect.height > 0 && rect.top - contentRect.top > 4) {
        forcedBreak = true;
        break;
      }
    }

    return {
      height,
      fits: !forcedBreak && height <= paper.print.height - PRINT_SAFETY_PX,
      broken,
    };
  } finally {
    if (!hadMeasuring) sheet.classList.remove("is-measuring");
    if (previousStyle === null) printRoot.removeAttribute("style");
    else printRoot.setAttribute("style", previousStyle);
  }
}

/**
 * Finds the best one-page design for the live sheet, without keeping any
 * change: the sheet and the print document are restored before this function
 * returns.
 *
 * Rules:
 * - Body text stays at or above MIN_READABLE_BODY_PX in every visible section.
 * - Text never gets bigger than it is now and line spacing never gets looser.
 * - The plan must fit one page both on screen and in print (the printed page
 *   is narrower and shorter than the screen sheet, so print decides most fits).
 * - If no readable setting fits one page, it returns the tightest readable
 *   plan (compact density, smallest readable text, tightest line spacing) with
 *   `fits: false`, so the CV still compresses as far as readability allows.
 * - It returns null when even that tightest readable plan would not change
 *   the design, or when the sheet or print document is missing.
 * - A tighter density is used only when the current density cannot fit.
 */
export function findOnePageFit(
  sheet: HTMLElement,
  printRoot: HTMLElement | null,
  design: DesignSettings,
  paperSize: PaperSize,
  visibleSections: SectionId[],
): OnePageFit | null {
  const paper = PAPER_OPTIONS[paperSize];
  const content = sheet.querySelector<HTMLElement>(".resume-sheet-content");
  if (!content) return null;
  const printSheet = printRoot?.querySelector<HTMLElement>(".resume-sheet") ?? null;
  if (!printRoot || !printSheet) return null;

  const densityClasses = DENSITY_TIGHTNESS.map((density) => `density-${density}`);
  const targets = [sheet, printSheet];
  const saved = targets.map((target) => ({
    target,
    text: target.style.getPropertyValue("--text-scale"),
    line: target.style.getPropertyValue("--lh-user"),
    hadDensity: densityClasses.map((className) => target.classList.contains(className)),
    wasMeasuring: target.classList.contains("is-measuring"),
  }));
  const minSection = smallestSectionScale(design, visibleSections);
  const currentBase = DENSITY_BASE[design.density]?.basePx ?? DENSITY_BASE.comfortable.basePx;
  const currentBody = currentBase * design.textScale;
  // The automatic one-page fit never goes past the safe readable window.
  const minLine: number = SAFE_FIT_LIMITS.lineSpacing.min;
  const maxLine: number = Math.min(
    SAFE_FIT_LIMITS.lineSpacing.max,
    Math.max(minLine, design.lineSpacing),
  );
  // A manual line spacing below the safe floor is kept as it is (never loosened).
  const tightLine = Math.min(minLine, design.lineSpacing);

  const trial = (density: Density, textScale: number, lineSpacing: number): boolean => {
    for (const target of targets) {
      for (const className of densityClasses) target.classList.remove(className);
      target.classList.add(`density-${density}`);
      target.style.setProperty("--text-scale", String(textScale));
      target.style.setProperty("--lh-user", String(lineSpacing));
    }
    void sheet.offsetHeight;
    const screenResult = inspectSheet(sheet, paper);
    if (!screenResult.fits || screenResult.broken) return false;
    const printResult = inspectPrintSheet(printRoot, paperSize, design.breakBefore);
    return printResult.fits && !printResult.broken;
  };

  try {
    // Every trial sets readouts synchronously: disable the live sheet's typography transition
    // for the whole probe so the trials measure final values, not mid-morph frames.
    for (const target of targets) target.classList.add("is-measuring");
    const startIndex = Math.max(0, DENSITY_TIGHTNESS.indexOf(design.density));
    let best: OnePageFit | null = null;
    let tightest: OnePageFit | null = null;

    for (let index = 0; index <= startIndex; index += 1) {
      const density = DENSITY_TIGHTNESS[index];
      const base = DENSITY_BASE[density].basePx;
      const minReadable = MIN_READABLE_BODY_PX / (base * minSection);
      const minStep = Math.ceil(
        (Math.max(SAFE_FIT_LIMITS.textScale.min, minReadable) - 1e-9) / TEXT_STEP,
      );
      const maxStep = Math.floor(
        (Math.min(SAFE_FIT_LIMITS.textScale.max, design.textScale, currentBody / base) + 1e-9) /
          TEXT_STEP,
      );
      if (minStep > maxStep) continue;

      // Remember the tightest readable setting of the tightest density (compact)
      // as the fallback compression when no readable plan fits one page.
      if (index === 0) {
        const tightText = round2(minStep * TEXT_STEP);
        tightest = {
          density,
          textScale: tightText,
          lineSpacing: round2(Math.round(tightLine / LINE_STEP) * LINE_STEP),
          minBodyPx: Math.round(base * tightText * minSection * 10) / 10,
          fits: false,
        };
      }

      // If the smallest readable setting spills or breaks, this density cannot work.
      if (!trial(density, round2(minStep * TEXT_STEP), minLine)) continue;

      // Largest text size that fits at the tightest readable leading.
      let lo = minStep;
      let hi = maxStep;
      let bestStep = minStep;
      if (trial(density, round2(maxStep * TEXT_STEP), minLine)) {
        bestStep = maxStep;
      } else {
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (trial(density, round2(mid * TEXT_STEP), minLine)) {
            bestStep = mid;
            lo = mid;
          } else {
            hi = mid - 1;
          }
        }
      }

      const textScale = round2(bestStep * TEXT_STEP);

      // Keep as much of the visitor's line spacing as this text size allows.
      let bestLine = minLine;
      const lineLowStep = Math.round(minLine / LINE_STEP);
      const lineHighStep = Math.round(maxLine / LINE_STEP);
      if (lineHighStep > lineLowStep) {
        if (trial(density, textScale, round2(lineHighStep * LINE_STEP))) {
          bestLine = round2(lineHighStep * LINE_STEP);
        } else {
          let lineLo = lineLowStep;
          let lineHi = lineHighStep;
          while (lineLo < lineHi) {
            const mid = Math.ceil((lineLo + lineHi) / 2);
            if (trial(density, textScale, round2(mid * LINE_STEP))) {
              bestLine = round2(mid * LINE_STEP);
              lineLo = mid;
            } else {
              lineHi = mid - 1;
            }
          }
        }
      }

      const bodyPx = Math.round(base * textScale * minSection * 10) / 10;
      const candidate: OnePageFit = {
        density,
        textScale,
        lineSpacing: bestLine,
        minBodyPx: bodyPx,
        fits: true,
      };
      const sameSize = best !== null && Math.abs(candidate.minBodyPx - best.minBodyPx) <= 0.05;
      if (
        !best ||
        candidate.minBodyPx > best.minBodyPx + 0.05 ||
        (sameSize && candidate.density === design.density)
      ) {
        best = candidate;
      }
    }

    return best ?? tightest;
  } finally {
    for (const entry of saved) {
      for (const [index, className] of densityClasses.entries()) {
        entry.target.classList.toggle(className, entry.hadDensity[index]);
      }
      if (entry.text) entry.target.style.setProperty("--text-scale", entry.text);
      else entry.target.style.removeProperty("--text-scale");
      if (entry.line) entry.target.style.setProperty("--lh-user", entry.line);
      else entry.target.style.removeProperty("--lh-user");
    }
    // Flush the restored typography while transitions are still off. Otherwise the last trial's
    // computed style is the plan itself, and the real design update that follows would look
    // unchanged and snap into place instead of morphing from the user's current settings.
    void sheet.offsetHeight;
    for (const entry of saved) {
      if (!entry.wasMeasuring) entry.target.classList.remove("is-measuring");
    }
  }
}
