import type {
  AccentId,
  Density,
  DesignSettings,
  PaperSize,
  SectionId,
  SkillCategory,
  ThemeId,
  ViewMode,
} from "@/types/resume";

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

export const VIEW_IDS: ViewMode[] = ["editorial", "chronicle", "matrix"];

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
];

export const THEME_IDS: ThemeId[] = ["crisp", "archive", "nocturne"];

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
];

export const ACCENT_IDS: AccentId[] = ["cyan", "cobalt", "graphite", "ember"];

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
];

export const DENSITY_IDS: Density[] = ["compact", "comfortable", "spacious"];

export const DENSITY_OPTIONS: Array<{ id: Density; label: string }> = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Balanced" },
  { id: "spacious", label: "Airy" },
];

export const PAPER_IDS: PaperSize[] = ["a4", "letter"];

export const PAPER_OPTIONS: Record<
  PaperSize,
  { label: string; width: number; height: number; cssSize: string; margin: string }
> = {
  a4: {
    label: "A4",
    width: 794,
    height: 1123,
    cssSize: "A4",
    margin: "12mm 13mm 13mm",
  },
  letter: {
    label: "Letter",
    width: 816,
    height: 1056,
    cssSize: "Letter",
    margin: "0.48in 0.52in 0.52in",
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
};

export const TEXT_LIMITS = {
  short: 120,
  medium: 240,
  long: 600,
  bullet: 600,
  summary: 1800,
  jd: 30000,
} as const;
