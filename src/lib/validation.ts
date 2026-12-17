import type {
  AccentId,
  Bullet,
  Density,
  DesignSettings,
  EducationItem,
  ExperienceItem,
  MetricItem,
  PaperSize,
  Profile,
  ProjectItem,
  ResumeData,
  ResumeSnapshot,
  SectionId,
  SkillCategory,
  SkillItem,
  ThemeId,
  ViewMode,
} from "@/types/resume";
import {
  ACCENT_IDS,
  APP_NAME,
  DEFAULT_DESIGN,
  DEFAULT_SECTION_ORDER,
  DENSITY_IDS,
  PAPER_IDS,
  SCHEMA_VERSION,
  SECTION_IDS,
  SKILL_CATEGORIES,
  TEXT_LIMITS,
  THEME_IDS,
  VIEW_IDS,
} from "./design";
import { makeId } from "./utils";

export class ResumeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeValidationError";
  }
}

type Dict = Record<string, unknown>;

const LIMITS = {
  experience: 30,
  bullets: 25,
  education: 20,
  skills: 150,
  projects: 30,
  metrics: 20,
} as const;

function isRecord(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, path: string): Dict {
  if (!isRecord(value)) {
    throw new ResumeValidationError(`${path} must be an object.`);
  }
  return value;
}

function asArray(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value)) {
    throw new ResumeValidationError(`${path} must be a list.`);
  }
  if (value.length > max) {
    throw new ResumeValidationError(`${path} has more than ${max} entries.`);
  }
  return value;
}

function asString(value: unknown, path: string, max: number): string {
  if (typeof value !== "string") {
    throw new ResumeValidationError(`${path} must be text.`);
  }
  if (value.length > max) {
    throw new ResumeValidationError(`${path} is longer than ${max} characters.`);
  }
  return value;
}

function optionalString(value: unknown, path: string, max: number, fallback = ""): string {
  if (value === undefined || value === null) return fallback;
  return asString(value, path, max);
}

function readId(value: unknown, path: string, prefix: string, seen: Set<string>): string {
  if (value !== undefined && typeof value !== "string") {
    throw new ResumeValidationError(`${path} must be text.`);
  }
  const candidate = typeof value === "string" ? value.trim().slice(0, 80) : "";
  const id = candidate && !seen.has(candidate) ? candidate : makeId(prefix);
  seen.add(id);
  return id;
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  throw new ResumeValidationError(
    `${path} must be one of: ${allowed.join(", ")}.`,
  );
}

function parseProfile(raw: unknown): Profile {
  const r = asRecord(raw, "profile");
  return {
    fullName: asString(r.fullName, "profile.fullName", TEXT_LIMITS.short),
    headline: optionalString(r.headline, "profile.headline", TEXT_LIMITS.medium),
    email: optionalString(r.email, "profile.email", TEXT_LIMITS.short),
    phone: optionalString(r.phone, "profile.phone", TEXT_LIMITS.short),
    location: optionalString(r.location, "profile.location", TEXT_LIMITS.short),
    website: optionalString(r.website, "profile.website", TEXT_LIMITS.medium),
    linkedin: optionalString(r.linkedin, "profile.linkedin", TEXT_LIMITS.medium),
    summary: optionalString(r.summary, "profile.summary", TEXT_LIMITS.summary),
  };
}

function parseBullets(raw: unknown, path: string, seen: Set<string>): Bullet[] {
  return asArray(raw, path, LIMITS.bullets).map((entry, index) => {
    const r = asRecord(entry, `${path}[${index}]`);
    return {
      id: readId(r.id, `${path}[${index}].id`, "bullet", seen),
      text: asString(r.text, `${path}[${index}].text`, TEXT_LIMITS.bullet),
    };
  });
}

function parseExperience(raw: unknown): ExperienceItem[] {
  const seenItems = new Set<string>();
  const seenBullets = new Set<string>();
  return asArray(raw, "experience", LIMITS.experience).map((entry, index) => {
    const path = `experience[${index}]`;
    const r = asRecord(entry, path);
    if (r.current !== undefined && typeof r.current !== "boolean") {
      throw new ResumeValidationError(`${path}.current must be true or false.`);
    }
    return {
      id: readId(r.id, `${path}.id`, "exp", seenItems),
      role: asString(r.role, `${path}.role`, TEXT_LIMITS.short),
      company: asString(r.company, `${path}.company`, TEXT_LIMITS.short),
      location: optionalString(r.location, `${path}.location`, TEXT_LIMITS.short),
      startDate: optionalString(r.startDate, `${path}.startDate`, 20),
      endDate: optionalString(r.endDate, `${path}.endDate`, 20),
      current: r.current === true,
      bullets: parseBullets(r.bullets ?? [], `${path}.bullets`, seenBullets),
    };
  });
}

function parseEducation(raw: unknown): EducationItem[] {
  const seen = new Set<string>();
  return asArray(raw, "education", LIMITS.education).map((entry, index) => {
    const path = `education[${index}]`;
    const r = asRecord(entry, path);
    return {
      id: readId(r.id, `${path}.id`, "edu", seen),
      degree: asString(r.degree, `${path}.degree`, TEXT_LIMITS.short),
      school: asString(r.school, `${path}.school`, TEXT_LIMITS.short),
      location: optionalString(r.location, `${path}.location`, TEXT_LIMITS.short),
      startDate: optionalString(r.startDate, `${path}.startDate`, 20),
      endDate: optionalString(r.endDate, `${path}.endDate`, 20),
      details: optionalString(r.details, `${path}.details`, TEXT_LIMITS.long),
    };
  });
}

function parseSkills(raw: unknown): SkillItem[] {
  const seen = new Set<string>();
  return asArray(raw, "skills", LIMITS.skills).map((entry, index) => {
    const path = `skills[${index}]`;
    const r = asRecord(entry, path);
    return {
      id: readId(r.id, `${path}.id`, "skill", seen),
      name: asString(r.name, `${path}.name`, 80),
      category: oneOf<SkillCategory>(r.category, SKILL_CATEGORIES, `${path}.category`),
    };
  });
}

function parseProjects(raw: unknown): ProjectItem[] {
  const seen = new Set<string>();
  return asArray(raw, "projects", LIMITS.projects).map((entry, index) => {
    const path = `projects[${index}]`;
    const r = asRecord(entry, path);
    return {
      id: readId(r.id, `${path}.id`, "proj", seen),
      name: asString(r.name, `${path}.name`, TEXT_LIMITS.short),
      stack: optionalString(r.stack, `${path}.stack`, TEXT_LIMITS.medium),
      description: optionalString(r.description, `${path}.description`, TEXT_LIMITS.long),
      link: optionalString(r.link, `${path}.link`, TEXT_LIMITS.medium),
    };
  });
}

function parseMetrics(raw: unknown): MetricItem[] {
  const seen = new Set<string>();
  return asArray(raw, "metrics", LIMITS.metrics).map((entry, index) => {
    const path = `metrics[${index}]`;
    const r = asRecord(entry, path);
    return {
      id: readId(r.id, `${path}.id`, "metric", seen),
      value: asString(r.value, `${path}.value`, 40),
      label: asString(r.label, `${path}.label`, TEXT_LIMITS.short),
      detail: optionalString(r.detail, `${path}.detail`, TEXT_LIMITS.medium),
    };
  });
}

function parseSectionOrder(raw: unknown): SectionId[] {
  if (raw === undefined) return [...DEFAULT_SECTION_ORDER];
  const list = asArray(raw, "sectionOrder", SECTION_IDS.length);
  const order: SectionId[] = [];
  list.forEach((entry, index) => {
    order.push(oneOf<SectionId>(entry, SECTION_IDS, `sectionOrder[${index}]`));
  });
  for (const id of DEFAULT_SECTION_ORDER) {
    if (!order.includes(id)) order.push(id);
  }
  return Array.from(new Set(order));
}

function parseHiddenSections(raw: unknown): SectionId[] {
  if (raw === undefined) return [];
  const list = asArray(raw, "hiddenSections", SECTION_IDS.length);
  const hidden = new Set<SectionId>();
  list.forEach((entry, index) => {
    const id = oneOf<SectionId>(entry, SECTION_IDS, `hiddenSections[${index}]`);
    if (id !== "experience") hidden.add(id);
  });
  return Array.from(hidden);
}

function parseDesign(raw: unknown): DesignSettings {
  if (raw === undefined || raw === null) return { ...DEFAULT_DESIGN };
  const r = asRecord(raw, "design");
  const pick = <T extends string>(
    key: keyof DesignSettings,
    allowed: readonly T[],
  ): T => (r[key] === undefined ? (DEFAULT_DESIGN[key] as T) : oneOf<T>(r[key], allowed, `design.${key}`));
  const pickBoolean = (key: "showGuides" | "showMetrics"): boolean => {
    const value = r[key];
    if (value === undefined) return DEFAULT_DESIGN[key];
    if (typeof value !== "boolean") {
      throw new ResumeValidationError(`design.${key} must be true or false.`);
    }
    return value;
  };

  return {
    template: pick<ViewMode>("template", VIEW_IDS),
    theme: pick<ThemeId>("theme", THEME_IDS),
    accent: pick<AccentId>("accent", ACCENT_IDS),
    density: pick<Density>("density", DENSITY_IDS),
    paperSize: pick<PaperSize>("paperSize", PAPER_IDS),
    showGuides: pickBoolean("showGuides"),
    showMetrics: pickBoolean("showMetrics"),
  };
}

/** Strictly validates an untrusted snapshot, applying defaults for omitted optional settings. */
export function parseSnapshot(raw: unknown): ResumeSnapshot {
  const root = asRecord(raw, "snapshot");
  const dataRaw = asRecord(root.data, "data");
  const data: ResumeData = {
    profile: parseProfile(dataRaw.profile),
    experience: parseExperience(dataRaw.experience),
    education: parseEducation(dataRaw.education),
    skills: parseSkills(dataRaw.skills),
    projects: parseProjects(dataRaw.projects),
    metrics: parseMetrics(dataRaw.metrics),
    sectionOrder: parseSectionOrder(dataRaw.sectionOrder),
    hiddenSections: parseHiddenSections(dataRaw.hiddenSections),
  };

  return {
    data,
    design: parseDesign(root.design),
    targetJD: optionalString(root.targetJD, "targetJD", TEXT_LIMITS.jd),
  };
}

/** Accepts either an AETHER export envelope or a bare snapshot object. */
export function parseImportPayload(raw: unknown): ResumeSnapshot {
  if (!isRecord(raw)) {
    throw new ResumeValidationError("That file does not contain a resume object.");
  }

  let candidate: unknown = raw;

  if ("snapshot" in raw) {
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
      throw new ResumeValidationError(
        `Unsupported schema version. This app reads version ${SCHEMA_VERSION} exports.`,
      );
    }
    if (raw.app !== undefined && raw.app !== APP_NAME) {
      throw new ResumeValidationError("That JSON file was not exported by AETHER // CV.");
    }
    candidate = raw.snapshot;
  } else if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
    throw new ResumeValidationError(
      `Unsupported schema version. This app reads version ${SCHEMA_VERSION}.`,
    );
  } else if (raw.data === undefined) {
    throw new ResumeValidationError("The file is missing resume data.");
  }

  return parseSnapshot(candidate);
}

export interface ExportEnvelope {
  app: string;
  schemaVersion: number;
  exportedAt: string;
  snapshot: ResumeSnapshot;
}

export function parseExportEnvelope(raw: unknown): ExportEnvelope {
  if (!isRecord(raw) || raw.snapshot === undefined) {
    throw new ResumeValidationError("That file is not an AETHER // CV export.");
  }
  return {
    app: typeof raw.app === "string" ? raw.app : APP_NAME,
    schemaVersion: typeof raw.schemaVersion === "number" ? raw.schemaVersion : SCHEMA_VERSION,
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
    snapshot: parseImportPayload(raw),
  };
}

export function createExportEnvelope(
  snapshot: ResumeSnapshot,
  exportedAt = new Date().toISOString(),
): ExportEnvelope {
  return {
    app: APP_NAME,
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    snapshot,
  };
}
