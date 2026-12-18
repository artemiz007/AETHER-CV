export type SectionId =
  | "summary"
  | "metrics"
  | "experience"
  | "projects"
  | "education"
  | "skills";

export type ViewMode = "editorial" | "chronicle" | "matrix" | "spotlight" | "ledger";

export type ThemeId = "crisp" | "archive" | "nocturne" | "slate" | "sage";

export type AccentId = "cyan" | "cobalt" | "graphite" | "ember" | "rose" | "emerald" | "custom";

export type Density = "compact" | "comfortable" | "spacious";

export type PaperSize = "a4" | "letter";

/** Resume typeface. `inter`, `grotesk`, `manrope`, `lora`, `mono` ship with the app; `georgia` is a system serif. */
export type FontId = "inter" | "grotesk" | "manrope" | "lora" | "georgia" | "mono";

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

export interface Profile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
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
  /** Global text size multiplier (1 = the density preset's size). */
  textScale: number;
  /** Line spacing multiplier applied on top of the density preset (1 = unchanged). */
  lineSpacing: number;
  /** Per-section text size multipliers; sections without an entry use 1. */
  sectionScales: Partial<Record<SectionId, number>>;
  photoShape: PhotoShape;
  photoSize: PhotoSize;
}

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

export interface AnalyzerIssue {
  id: string;
  severity: "high" | "medium" | "low";
  category: string;
  message: string;
  target?: { section: SectionId; itemId?: string; bulletId?: string };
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
}
