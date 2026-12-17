export type SectionId =
  | "summary"
  | "metrics"
  | "experience"
  | "projects"
  | "education"
  | "skills";

export type ViewMode = "editorial" | "chronicle" | "matrix";

export type ThemeId = "crisp" | "archive" | "nocturne";

export type AccentId = "cyan" | "cobalt" | "graphite" | "ember";

export type Density = "compact" | "comfortable" | "spacious";

export type PaperSize = "a4" | "letter";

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
