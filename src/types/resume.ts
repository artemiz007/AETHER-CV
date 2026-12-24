export type SectionId =
  | "summary"
  | "metrics"
  | "experience"
  | "projects"
  | "education"
  | "skills";

export type ViewMode =
  | "editorial"
  | "chronicle"
  | "matrix"
  | "spotlight"
  | "ledger"
  | "meridian"
  | "atelier";

/** Colour mode for section headings, rules and markers (separate from the identity accent). */
export type SectionAccent = "accent" | "custom" | "ink";

export type ThemeId = "crisp" | "archive" | "nocturne" | "slate" | "sage";

export type AccentId = "cyan" | "cobalt" | "graphite" | "ember" | "rose" | "emerald" | "custom";

export type Density = "compact" | "comfortable" | "spacious";

export type PaperSize = "a4" | "letter";

/** Resume typeface. `inter`, `grotesk`, `manrope`, `lora`, `plex`, `sourceserif`, `fraunces`, `mono` ship with the app; `georgia` is a system serif. */
export type FontId =
  | "inter"
  | "grotesk"
  | "manrope"
  | "lora"
  | "georgia"
  | "mono"
  | "plex"
  | "sourceserif"
  | "fraunces";

/** Shape of the profile photo frame on the resume. */
export type PhotoShape = "circle" | "rounded" | "square";

/** Size of the profile photo on the resume. */
export type PhotoSize = "sm" | "md" | "lg";

export type SkillCategory =
  | "Languages"
  | "Frameworks"
  | "Infrastructure"
  | "Data"
  | "Product"
  | "Design"
  | "Other";

export interface ProfileLink {
  id: string;
  /** Shown name, e.g. "LinkedIn", "GitHub", "Portfolio". */
  label: string;
  /** Profile address, with or without https://. */
  url: string;
}

export interface Profile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  /** Extra clickable profiles and links (GitHub, X, portfolios, more LinkedIn pages…). */
  profiles: ProfileLink[];
  summary: string;
  /** Square portrait as a data URL (PNG/JPEG/WebP), or "" when no photo is set. */
  photo: string;
}

export interface Bullet {
  id: string;
  text: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: Bullet[];
  /** Hidden from the resume (e.g. a role that does not match the target job). Always editable in the editor. */
  hidden?: boolean;
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
}

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
}

export interface ProjectItem {
  id: string;
  name: string;
  stack: string;
  description: string;
  link: string;
}

export interface MetricItem {
  id: string;
  value: string;
  label: string;
  detail: string;
}

export interface ResumeData {
  profile: Profile;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillItem[];
  projects: ProjectItem[];
  metrics: MetricItem[];
  sectionOrder: SectionId[];
  hiddenSections: SectionId[];
}

export interface DesignSettings {
  template: ViewMode;
  theme: ThemeId;
  accent: AccentId;
  density: Density;
  paperSize: PaperSize;
  showGuides: boolean;
  showMetrics: boolean;
  /** Resume typeface. */
  fontFamily: FontId;
  /** Custom accent colour as #rrggbb (used when accent is "custom"). */
  customAccent: string;
  /** Colour used for section headings, rules and markers: follow the accent, a custom colour, or ink. */
  sectionAccent: SectionAccent;
  /** Custom section colour as #rrggbb (used when sectionAccent is "custom"). */
  sectionAccentHex: string;
  /** Tinted band behind section headings. */
  sectionTint: boolean;
  /** Global text size multiplier (1 = the density preset's size). */
  textScale: number;
  /** Line spacing multiplier applied on top of the density preset (1 = unchanged). */
  lineSpacing: number;
  /** Per-section text size multipliers; sections without an entry use 1. */
  sectionScales: Partial<Record<SectionId, number>>;
  photoShape: PhotoShape;
  photoSize: PhotoSize;
  /** Print layout: ATS-friendly Editorial on crisp paper, or the layout shown on screen. */
  printLayout: PrintLayout;
  /** Sections that start on a new printed page. */
  breakBefore: SectionId[];
  /** Sections that stay on one printed page (kept together). */
  keepTogether: SectionId[];
}

/** Print output layout. */
export type PrintLayout = "editorial" | "current";

/** A named copy of the resume, usually tailored to one job. Stored in this browser only. */
export interface ResumeVariant {
  id: string;
  name: string;
  createdAt: string;
  snapshot: ResumeSnapshot;
}

/** A saved draft snapshot for history and comparison. Stored in this browser only. */
export interface SnapshotDraft {
  id: string;
  name: string;
  createdAt: string;
  snapshot: ResumeSnapshot;
}

/** Tone used by the cover letter generator. */
export type CoverLetterTone = "professional" | "warm" | "direct";

/** The complete, portable resume snapshot used by persistence and JSON import/export. */
export interface ResumeSnapshot {
  data: ResumeData;
  design: DesignSettings;
  targetJD: string;
}

export type LevelBand = "Entry" | "Developing" | "Strong" | "Elite";

export interface CategoryScore {
  id: "metrics" | "verbs" | "contact" | "keywords" | "clarity";
  label: string;
  score: number;
  detail: string;
}

/**
 * Deterministic live fix for an analyzer issue. `add-skill` appends a missing target keyword
 * to Skills; `replace-opener` rewrites a weak bullet opener with a concrete action verb.
 */
export type AnalyzerFix =
  | { kind: "add-skill"; skill: string }
  | {
      kind: "replace-opener";
      experienceId: string;
      bulletId: string;
      opener: string;
      replacement: string;
    };

export interface AnalyzerIssue {
  id: string;
  severity: "high" | "medium" | "low";
  category: string;
  message: string;
  /** Plain-language advice on how to improve the CV (used by AI-written fixes). */
  suggestion?: string;
  /** Set when the issue was written by the visitor's own AI model instead of the local rules. */
  source?: "ai";
  target?: { section: SectionId; itemId?: string; bulletId?: string };
  /** When present, the issue can be fixed live from the Priority fixes list. */
  fix?: AnalyzerFix;
}

/** Structured answer from the optional AI ATS review (the visitor's own API key). */
export interface AiAtsCategory {
  id: CategoryScore["id"];
  score: number;
  detail: string;
}

export interface AiAtsIssue {
  severity: AnalyzerIssue["severity"];
  category: string;
  message: string;
  suggestion: string;
  section?: SectionId;
}

export interface AiAtsResult {
  overall: number;
  summary: string;
  categories: AiAtsCategory[];
  issues: AiAtsIssue[];
}

export interface KeywordMatch {
  keyword: string;
  matched: boolean;
}

export interface AtsReport {
  overall: number;
  band: LevelBand;
  readability: number;
  readabilityBand: "Easy" | "Clear" | "Dense";
  readabilityNote: string;
  categories: CategoryScore[];
  issues: AnalyzerIssue[];
  matchedKeywords: string[];
  missingKeywords: string[];
  keywordCoverage: number;
  hasJobDescription: boolean;
}

export type ToastTone = "info" | "success" | "error";

export interface ToastMessage {
  id: string;
  message: string;
  tone: ToastTone;
}

export interface EnhanceRequest {
  experienceId: string;
  bulletId: string;
  bulletText: string;
  role: string;
  company: string;
  /** Other filled bullets for the same role. Used only when drafting a new (empty) bullet. */
  roleBullets?: string[];
}

export interface BulletSuggestionOption {
  id: string;
  label: string;
  text: string;
  rationale: string;
  wordCount: number;
  /** When present, applying this option replaces the bullet with two bullets (split). */
  parts?: string[];
  /** Set when the option came from the user's own AI provider. */
  ai?: boolean;
}
