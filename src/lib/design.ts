import type { CSSProperties } from "react";
import type {
  AccentId,
  Density,
  DesignSettings,
  FontId,
  PaperSize,
  PhotoShape,
  PhotoSize,
  SectionAccent,
  SectionId,
  SkillCategory,
  ThemeId,
  ViewMode,
} from "@/types/resume";
import { clamp } from "./utils";

export const APP_NAME = "AETHER // CV";
export const APP_VERSION = "1.0.0";
export const SCHEMA_VERSION = 1;

export const SECTION_IDS: SectionId[] = [
  "summary",
  "metrics",
  "experience",
  "projects",
  "education",
  "skills",
];

export const DEFAULT_SECTION_ORDER: SectionId[] = [
  "summary",
  "metrics",
  "experience",
  "projects",
  "education",
  "skills",
];

export const SECTION_META: Record<
  SectionId,
  { label: string; index: string; hint: string }
> = {
  summary: {
    label: "Profile summary",
    index: "01",
    hint: "A focused opening statement for the top of the page.",
  },
  metrics: {
    label: "Impact metrics",
    index: "02",
    hint: "Three or four headline numbers recruiters can scan in seconds.",
  },
  experience: {
    label: "Experience",
    index: "03",
    hint: "Roles, dates, and outcome-led bullet points.",
  },
  projects: {
    label: "Selected projects",
    index: "04",
    hint: "Short proof-of-work entries with the stack you used.",
  },
  education: {
    label: "Education",
    index: "05",
    hint: "Degrees, institutions, and relevant details.",
  },
  skills: {
    label: "Skills",
    index: "06",
    hint: "Grouped capabilities, ordered the way you want them read.",
  },
};

export const VIEW_IDS: ViewMode[] = [
  "editorial",
  "chronicle",
  "matrix",
  "spotlight",
  "ledger",
  "meridian",
  "atelier",
];

export const VIEW_OPTIONS: Array<{
  id: ViewMode;
  label: string;
  shortLabel: string;
  hint: string;
  index: string;
}> = [
  {
    id: "editorial",
    label: "Executive Editorial",
    shortLabel: "Editorial",
    hint: "Structured and ATS-safe",
    index: "01",
  },
  {
    id: "chronicle",
    label: "Chronicle Timeline",
    shortLabel: "Chronicle",
    hint: "Career trajectory and milestones",
    index: "02",
  },
  {
    id: "matrix",
    label: "Impact Matrix",
    shortLabel: "Matrix",
    hint: "Bento view built around outcomes",
    index: "03",
  },
  {
    id: "spotlight",
    label: "Spotlight Sidebar",
    shortLabel: "Spotlight",
    hint: "Two columns, photo-led sidebar",
    index: "04",
  },
  {
    id: "ledger",
    label: "Classic Ledger",
    shortLabel: "Ledger",
    hint: "Ruled, traditional single column",
    index: "05",
  },
  {
    id: "meridian",
    label: "Meridian Band",
    shortLabel: "Meridian",
    hint: "Colour header band, side labels",
    index: "06",
  },
  {
    id: "atelier",
    label: "Atelier Minimal",
    shortLabel: "Atelier",
    hint: "Centred, gallery-clean spacing",
    index: "07",
  },
];

export const SECTION_ACCENT_IDS: SectionAccent[] = ["accent", "custom", "ink"];

export const FONT_IDS: FontId[] = [
  "inter",
  "grotesk",
  "manrope",
  "lora",
  "georgia",
  "mono",
  "plex",
  "sourceserif",
  "fraunces",
];

export const FONT_OPTIONS: Array<{
  id: FontId;
  label: string;
  hint: string;
  /** CSS font stack used by the resume sheet and the picker preview. */
  stack: string;
}> = [
  {
    id: "inter",
    label: "Inter",
    hint: "Neutral modern sans",
    stack: 'var(--font-inter), "Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "grotesk",
    label: "Space Grotesk",
    hint: "Geometric display sans",
    stack: 'var(--font-display), "Space Grotesk", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "manrope",
    label: "Manrope",
    hint: "Clean humanist sans",
    stack: 'var(--font-manrope), "Manrope", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "lora",
    label: "Lora",
    hint: "Editorial serif",
    stack: 'var(--font-lora), "Lora", Georgia, "Times New Roman", serif',
  },
  {
    id: "georgia",
    label: "Georgia",
    hint: "Classic system serif",
    stack: 'Georgia, "Times New Roman", Times, serif',
  },
  {
    id: "mono",
    label: "JetBrains Mono",
    hint: "Technical monospace",
    stack: 'var(--font-mono), "JetBrains Mono", ui-monospace, "SFMono-Regular", monospace',
  },
  {
    id: "plex",
    label: "IBM Plex Sans",
    hint: "Technical humanist sans",
    stack: 'var(--font-plex), "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "sourceserif",
    label: "Source Serif 4",
    hint: "Readable editorial serif",
    stack: 'var(--font-source-serif), "Source Serif 4", Georgia, "Times New Roman", serif',
  },
  {
    id: "fraunces",
    label: "Fraunces",
    hint: "Expressive display serif",
    stack: 'var(--font-fraunces), "Fraunces", Georgia, "Times New Roman", serif',
  },
];

export const PHOTO_SHAPE_IDS: PhotoShape[] = ["circle", "rounded", "square"];
export const PHOTO_SHAPE_OPTIONS: Array<{ id: PhotoShape; label: string }> = [
  { id: "circle", label: "Circle" },
  { id: "rounded", label: "Rounded" },
  { id: "square", label: "Square" },
];

export const PHOTO_SIZE_IDS: PhotoSize[] = ["sm", "md", "lg"];
export const PHOTO_SIZE_OPTIONS: Array<{ id: PhotoSize; label: string }> = [
  { id: "sm", label: "Small" },
  { id: "md", label: "Medium" },
  { id: "lg", label: "Large" },
];

/**
 * Safe bounds the automatic fit buttons stay inside. Below these limits text gets
 * hard to read, so "Fit to 1 page" / "Fit to 2 pages" never go past them.
 */
export const SAFE_FIT_LIMITS = {
  textScale: { min: 0.86, max: 1.2 },
  lineSpacing: { min: 0.9, max: 1.15 },
} as const;

/**
 * Typography limits shared by the design controls, the manual fit popover and the
 * validator. Manual controls can go past SAFE_FIT_LIMITS (override), and stored values
 * are kept in this range so reloads and exports do not clamp a manual override away.
 */
export const TYPOGRAPHY_LIMITS = {
  textScale: { min: 0.5, max: 1.4, step: 0.02 },
  lineSpacing: { min: 0.6, max: 1.6, step: 0.01 },
  sectionScale: { min: 0.78, max: 1.3, step: 0.02 },
} as const;

/** Largest accepted length of the stored photo data URL (about 900 KB). */
export const PHOTO_DATA_URL_MAX = 1_200_000;

export const THEME_IDS: ThemeId[] = ["crisp", "archive", "nocturne", "slate", "sage"];

export const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  hint: string;
  swatches: [string, string, string];
}> = [
  {
    id: "crisp",
    label: "Crisp",
    hint: "White paper, blue-black ink",
    swatches: ["#FFFDF8", "#111827", "#0E7490"],
  },
  {
    id: "archive",
    label: "Archive",
    hint: "Warm stock, letterpress ink",
    swatches: ["#F3EEE5", "#1D1A17", "#4338CA"],
  },
  {
    id: "nocturne",
    label: "Nocturne",
    hint: "Ink-black stock, bone ink",
    swatches: ["#0C1018", "#EEF1F4", "#38BDF8"],
  },
  {
    id: "slate",
    label: "Slate",
    hint: "Cool grey stock, navy ink",
    swatches: ["#EEF2F7", "#0F172A", "#0E7490"],
  },
  {
    id: "sage",
    label: "Sage",
    hint: "Ledger green stock, forest ink",
    swatches: ["#F2F6EF", "#14231B", "#1F6F4A"],
  },
];

export const ACCENT_IDS: AccentId[] = ["cyan", "cobalt", "graphite", "ember", "rose", "emerald", "custom"];

/** Default colour offered by the custom accent picker. */
export const DEFAULT_CUSTOM_ACCENT = "#7c3aed";

/** Matches #rgb or #rrggbb. */
export const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const ACCENT_OPTIONS: Array<{
  id: AccentId;
  label: string;
  swatch: string;
  screenHex: string;
}> = [
  { id: "cyan", label: "Ion", swatch: "#0E7490", screenHex: "#38BDF8" },
  { id: "cobalt", label: "Cobalt", swatch: "#4338CA", screenHex: "#818CF8" },
  { id: "graphite", label: "Graphite", swatch: "#334155", screenHex: "#94A3B8" },
  { id: "ember", label: "Ember", swatch: "#B4532A", screenHex: "#FB923C" },
  { id: "rose", label: "Rose", swatch: "#BE123C", screenHex: "#FB7185" },
  { id: "emerald", label: "Emerald", swatch: "#047857", screenHex: "#34D399" },
];

/** The six preset accents shown in the deck (custom is picked separately). */
export const ACCENT_PRESETS = ACCENT_OPTIONS;

/** Light / dark mode of a paper theme. Nocturne is the dark stock; the rest are light. */
export function themeMode(theme: ThemeId): "light" | "dark" {
  return theme === "nocturne" ? "dark" : "light";
}

export const DENSITY_IDS: Density[] = ["compact", "comfortable", "spacious"];

export const DENSITY_OPTIONS: Array<{ id: Density; label: string }> = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Balanced" },
  { id: "spacious", label: "Airy" },
];

export const PAPER_IDS: PaperSize[] = ["a4", "letter"];

export const PAPER_OPTIONS: Record<
  PaperSize,
  {
    label: string;
    width: number;
    height: number;
    cssSize: string;
    margin: string;
    /** Printed page box in CSS px: paper minus the @page margins (the area the CV prints in). */
    print: { width: number; height: number };
  }
> = {
  a4: {
    label: "A4",
    width: 794,
    height: 1123,
    cssSize: "A4",
    margin: "12mm 13mm 13mm",
    // A4 is 210 × 297 mm; margins remove 26 mm across and 25 mm down.
    print: { width: (184 * 96) / 25.4, height: (272 * 96) / 25.4 },
  },
  letter: {
    label: "Letter",
    width: 816,
    height: 1056,
    cssSize: "Letter",
    margin: "0.48in 0.52in 0.52in",
    // Letter is 8.5 × 11 in; margins remove 1.04 in across and 1 in down.
    print: { width: 7.46 * 96, height: 10 * 96 },
  },
};

export const SKILL_CATEGORIES: SkillCategory[] = [
  "Languages",
  "Frameworks",
  "Infrastructure",
  "Data",
  "Product",
  "Design",
  "Other",
];

export const DEFAULT_DESIGN: DesignSettings = {
  template: "editorial",
  theme: "crisp",
  accent: "cyan",
  density: "comfortable",
  paperSize: "a4",
  showGuides: true,
  showMetrics: true,
  fontFamily: "inter",
  customAccent: DEFAULT_CUSTOM_ACCENT,
  sectionAccent: "accent",
  sectionAccentHex: DEFAULT_CUSTOM_ACCENT,
  sectionTint: false,
  textScale: 1,
  lineSpacing: 1,
  sectionScales: {},
  photoShape: "circle",
  photoSize: "md",
  // Print matches the preview (layout, paper theme, section numbers) unless the user picks ATS Editorial.
  printLayout: "current",
  breakBefore: [],
  keepTogether: [],
};

/** One-click colour + type pairings shown in the Style tab. */
export interface StylePreset {
  id: string;
  label: string;
  hint: string;
  swatches: [string, string, string];
  patch: Partial<DesignSettings>;
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "corporate",
    label: "Crisp Corporate",
    hint: "Cobalt accent · matching headings · Inter",
    swatches: ["#4338CA", "#0E7490", "#FFFDF8"],
    patch: { accent: "cobalt", sectionAccent: "accent", sectionTint: false, fontFamily: "inter" },
  },
  {
    id: "editorial",
    label: "Warm Editorial",
    hint: "Ember accent · tinted headings · Lora serif",
    swatches: ["#B4532A", "#D9A08A", "#FFFDF8"],
    patch: { accent: "ember", sectionAccent: "accent", sectionTint: true, fontFamily: "lora" },
  },
  {
    id: "mono",
    label: "Quiet Monochrome",
    hint: "Graphite accent · ink headings · Georgia",
    swatches: ["#334155", "#94A3B8", "#F1F5F9"],
    patch: { accent: "graphite", sectionAccent: "ink", sectionTint: false, fontFamily: "georgia" },
  },
  {
    id: "fresh",
    label: "Fresh Signal",
    hint: "Emerald accent · teal headings · Manrope",
    swatches: ["#047857", "#0F766E", "#ECFDF5"],
    patch: {
      accent: "emerald",
      sectionAccent: "custom",
      sectionAccentHex: "#0f766e",
      sectionTint: false,
      fontFamily: "manrope",
    },
  },
  {
    id: "blueprint",
    label: "Technical Blueprint",
    hint: "Ion accent · tinted cyan headings · IBM Plex Sans",
    swatches: ["#0E7490", "#38BDF8", "#ECFEFF"],
    patch: {
      accent: "cyan",
      sectionAccent: "custom",
      sectionAccentHex: "#0e7490",
      sectionTint: true,
      fontFamily: "plex",
    },
  },
];

/** True when the current design already matches a preset's colour + type choices. */
export function matchesStylePreset(
  design: Pick<DesignSettings, "accent" | "sectionAccent" | "sectionTint" | "fontFamily" | "sectionAccentHex">,
  preset: StylePreset,
): boolean {
  const patch = preset.patch;
  if (patch.accent !== undefined && design.accent !== patch.accent) return false;
  if (patch.sectionAccent !== undefined && design.sectionAccent !== patch.sectionAccent) return false;
  if (patch.sectionTint !== undefined && design.sectionTint !== patch.sectionTint) return false;
  if (patch.fontFamily !== undefined && design.fontFamily !== patch.fontFamily) return false;
  if (
    patch.sectionAccent === "custom" &&
    patch.sectionAccentHex !== undefined &&
    design.sectionAccentHex.toLowerCase() !== patch.sectionAccentHex.toLowerCase()
  ) {
    return false;
  }
  return true;
}

/** CSS font stack for a resume font id. */
export function fontStack(font: FontId): string {
  return FONT_OPTIONS.find((option) => option.id === font)?.stack ?? FONT_OPTIONS[0].stack;
}

/** Per-section text multiplier, clamped to the supported range. */
export function sectionScale(design: Pick<DesignSettings, "sectionScales">, id: SectionId): number {
  const raw = design.sectionScales?.[id];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return clamp(raw, TYPOGRAPHY_LIMITS.sectionScale.min, TYPOGRAPHY_LIMITS.sectionScale.max);
}

/** Inline CSS variables that drive text size, line spacing and per-section sizes on the sheet. */
export function designCssVars(
  design: Pick<DesignSettings, "textScale" | "lineSpacing" | "sectionScales">,
): CSSProperties {
  const vars: Record<string, string> = {
    "--text-scale": String(clamp(design.textScale, TYPOGRAPHY_LIMITS.textScale.min, TYPOGRAPHY_LIMITS.textScale.max)),
    "--lh-user": String(
      clamp(design.lineSpacing, TYPOGRAPHY_LIMITS.lineSpacing.min, TYPOGRAPHY_LIMITS.lineSpacing.max),
    ),
  };
  for (const id of SECTION_IDS) {
    vars[`--sec-${id}`] = String(sectionScale(design, id));
  }
  return vars as CSSProperties;
}

/** Clears one section's size override (back to 100%). */
export function withSectionScale(
  design: DesignSettings,
  id: SectionId,
  value: number | null,
): DesignSettings["sectionScales"] {
  const next = { ...design.sectionScales };
  if (value === null || Math.abs(value - 1) < 0.005) delete next[id];
  else next[id] = clamp(Math.round(value * 100) / 100, TYPOGRAPHY_LIMITS.sectionScale.min, TYPOGRAPHY_LIMITS.sectionScale.max);
  return next;
}

/**
 * Inline variables for the section colour mode (accents, tints). The stylesheet
 * defaults --sec-* to the sheet accent; these override it when the visitor picks
 * a custom section colour or plain ink.
 */
export function sectionColorCssVars(
  design: Pick<DesignSettings, "sectionAccent" | "sectionAccentHex" | "theme">,
): CSSProperties {
  if (design.sectionAccent === "ink") {
    const dark = themeMode(design.theme) === "dark";
    return {
      "--sec-accent": "var(--ink)",
      "--sec-bright": "var(--ink)",
      "--sec-tint": dark ? "rgba(255, 255, 255, 0.08)" : "rgba(17, 24, 39, 0.06)",
      "--sec-tint-strong": dark ? "rgba(255, 255, 255, 0.14)" : "rgba(17, 24, 39, 0.11)",
    } as CSSProperties;
  }
  if (design.sectionAccent === "custom") {
    const vars = accentCssVars(design.sectionAccentHex, design.theme) as Record<string, string>;
    return {
      "--sec-accent": vars["--accent"],
      "--sec-bright": vars["--accent-bright"],
      "--sec-tint": vars["--tint"],
      "--sec-tint-strong": vars["--tint-strong"],
    } as CSSProperties;
  }
  return {} as CSSProperties;
}

export const TEXT_LIMITS = {
  short: 120,
  medium: 240,
  long: 600,
  bullet: 600,
  summary: 1800,
  jd: 30000,
} as const;


/** Density presets mirrored from resume.css (px values before user scaling). */
export const DENSITY_BASE: Record<Density, { basePx: number; lineHeight: number; namePx: number }> = {
  compact: { basePx: 12.6, lineHeight: 1.48, namePx: 34 },
  comfortable: { basePx: 13.4, lineHeight: 1.55, namePx: 40 },
  spacious: { basePx: 14.2, lineHeight: 1.62, namePx: 46 },
};

export interface TypeMetrics {
  density: Density;
  /** Body text size in px after the global text scale. */
  basePx: number;
  /** Line height (unitless) after the line-spacing multiplier. */
  lineHeight: number;
  /** Name size in px after the global text scale. */
  namePx: number;
  textScale: number;
  lineSpacing: number;
}

/** Resolved, human-readable typography sizes for the current design. */
export function textMetrics(
  design: Pick<DesignSettings, "density" | "textScale" | "lineSpacing">,
): TypeMetrics {
  const base = DENSITY_BASE[design.density] ?? DENSITY_BASE.comfortable;
  const textScale = clamp(
    design.textScale,
    TYPOGRAPHY_LIMITS.textScale.min,
    TYPOGRAPHY_LIMITS.textScale.max,
  );
  const lineSpacing = clamp(
    design.lineSpacing,
    TYPOGRAPHY_LIMITS.lineSpacing.min,
    TYPOGRAPHY_LIMITS.lineSpacing.max,
  );
  return {
    density: design.density,
    basePx: Math.round(base.basePx * textScale * 10) / 10,
    lineHeight: Math.round(base.lineHeight * lineSpacing * 100) / 100,
    namePx: Math.round(base.namePx * textScale * 10) / 10,
    textScale,
    lineSpacing,
  };
}

/** "13.4px" — sizes are shown to one decimal and trimmed when whole. */
export function formatPx(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}px`;
}

/** "104%" — scale multipliers as whole percentages. */
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** "1.55×" — line spacing as a two-decimal multiplier. */
export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}×`;
}

/** Effective body size for a section: base px × that section's multiplier. */
export function sectionPx(basePx: number, scale: number): number {
  return Math.round(basePx * scale * 10) / 10;
}

/** Rounds a scale value to the 2-decimal grid used by sliders and steppers. */
export function roundScale(value: number): number {
  return Math.round(value * 100) / 100;
}


/** Normalises #rgb / #rrggbb (any case, surrounding spaces) to lowercase #rrggbb; null when invalid. */
export function normalizeHexColor(value: string): string | null {
  const raw = value.trim().toLowerCase();
  if (!HEX_COLOR_RE.test(raw)) return null;
  const clean = raw.slice(1);
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  return `#${full}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const part = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Mixes two hex colours: amount 0 → from, 1 → to. */
export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const t = clamp(amount, 0, 1);
  const mix = (x: number, y: number) => x + (y - x) * t;
  return rgbToHex(mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b));
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function hexLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linear = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * Inline accent variables for a custom hex colour, tuned for readable contrast
 * on the chosen paper: dark colours are lifted on Nocturne, and very light
 * colours are deepened on the light stocks so headings and rules stay legible.
 */
export function accentCssVars(hex: string, theme: ThemeId): CSSProperties {
  const base = normalizeHexColor(hex) ?? DEFAULT_CUSTOM_ACCENT;
  const lum = hexLuminance(base);
  const darkPaper = themeMode(theme) === "dark";
  let accent = base;
  if (darkPaper) {
    if (lum < 0.3) accent = mixHex(base, "#ffffff", clamp((0.3 - lum) * 1.3, 0, 0.6));
  } else if (lum > 0.36) {
    accent = mixHex(base, "#111827", clamp((lum - 0.36) * 1.4, 0, 0.62));
  }
  const bright = darkPaper ? mixHex(accent, "#ffffff", 0.18) : base;
  const { r, g, b } = hexToRgb(accent);
  return {
    "--accent": accent,
    "--accent-bright": bright,
    "--tint": `rgba(${r}, ${g}, ${b}, 0.08)`,
    "--tint-strong": `rgba(${r}, ${g}, ${b}, 0.15)`,
  } as CSSProperties;
}
