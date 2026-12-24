import type {
  AccentId,
  Bullet,
  Density,
  DesignSettings,
  EducationItem,
  ExperienceItem,
  FontId,
  MetricItem,
  PaperSize,
  PhotoShape,
  PhotoSize,
  PrintLayout,
  Profile,
  ProfileLink,
  ProjectItem,
  ResumeData,
  ResumeSnapshot,
  SectionAccent,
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
  FONT_IDS,
  normalizeHexColor,
  PAPER_IDS,
  PHOTO_DATA_URL_MAX,
  PHOTO_SHAPE_IDS,
  PHOTO_SIZE_IDS,
  SCHEMA_VERSION,
  SECTION_ACCENT_IDS,
  SECTION_IDS,
  SKILL_CATEGORIES,
  TEXT_LIMITS,
  THEME_IDS,
  TYPOGRAPHY_LIMITS,
  VIEW_IDS,
} from "./design";
import { clamp, makeId } from "./utils";
import { convertJsonResume, isJsonResumeDocument } from "./jsonResume";

export class ResumeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeValidationError";
  }
}

type Dict = Record<string, unknown>;

/** Stored portraits are small square JPEG/PNG/WebP data URLs produced by the photo editor. */
const PHOTO_DATA_URL_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

const LIMITS = {
  experience: 30,
  bullets: 25,
  education: 20,
  skills: 150,
  projects: 30,
  metrics: 20,
  profiles: 12,
} as const;

function isRecord(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function kindOf(value: unknown): string {
  if (value === undefined) return "missing";
  if (value === null) return "null";
  if (Array.isArray(value)) return "a list";
  if (typeof value === "object") return "an object";
  if (typeof value === "number") return "a number";
  if (typeof value === "boolean") return "true or false";
  if (typeof value === "string") return "text";
  return "an unknown value";
}

const LEAF_LABELS: Record<string, string> = {
  fullName: "full name",
  headline: "headline",
  email: "email",
  phone: "phone",
  location: "location",
  website: "website",
  linkedin: "LinkedIn URL",
  url: "profile link",
  summary: "summary",
  role: "role title",
  company: "company",
  startDate: "start date",
  endDate: "end date",
  current: "current-role flag",
  bullets: "bullets",
  id: "id",
  text: "bullet text",
  degree: "degree",
  school: "school",
  details: "details",
  name: "name",
  category: "category",
  stack: "stack",
  description: "description",
  link: "link",
  value: "value",
  label: "label",
  detail: "detail",
};

const LIST_LABELS: Record<string, string> = {
  experience: "experience entry",
  education: "education entry",
  skills: "skill",
  projects: "project",
  metrics: "impact metric",
  sectionOrder: "section order item",
  hiddenSections: "hidden section item",
  bullets: "bullet",
  profiles: "profile link",
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Turns a schema path such as "experience[1].role" into a readable label. */
function describePath(path: string): string {
  const indexed = /^([a-zA-Z]+)\[(\d+)\](?:\.([a-zA-Z]+))?$/.exec(path);
  if (indexed) {
    const list = LIST_LABELS[indexed[1]] ?? indexed[1];
    const entry = `${list} ${Number(indexed[2]) + 1}`;
    if (!indexed[3]) return `${entry} (${path})`;
    return `${capitalize(LEAF_LABELS[indexed[3]] ?? indexed[3])} in ${entry} (${path})`;
  }
  if (path === "data") return "resume data (data)";
  if (path === "snapshot") return "resume snapshot (snapshot)";
  if (path === "profile") return "profile (profile)";
  const parts = path.split(".");
  const leaf = LEAF_LABELS[parts[parts.length - 1]] ?? parts[parts.length - 1];
  return `${leaf} (${path})`;
}

function asRecord(value: unknown, path: string): Dict {
  if (!isRecord(value)) {
    if (value === undefined || value === null) {
      throw new ResumeValidationError(
        `${capitalize(describePath(path))} is missing. Add it as an object ({ ... }).`,
      );
    }
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} must be an object ({ ... }), but it is ${kindOf(value)}.`,
    );
  }
  return value;
}

function asArray(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value)) {
    if (value === undefined || value === null) {
      throw new ResumeValidationError(
        `${capitalize(describePath(path))} is missing. Add it as a list ([ ... ]); use [] if there is nothing to include.`,
      );
    }
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} must be a list ([ ... ]), but it is ${kindOf(value)}.`,
    );
  }
  if (value.length > max) {
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} has ${value.length} entries; the limit is ${max}. Remove some and try again.`,
    );
  }
  return value;
}

function asString(value: unknown, path: string, max: number): string {
  if (typeof value !== "string") {
    if (value === undefined || value === null) {
      throw new ResumeValidationError(
        `${capitalize(describePath(path))} is missing. Add it as text in quotes, for example "..." (an empty value can be "").`,
      );
    }
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} must be text in quotes, but it is ${kindOf(value)}. Wrap the value in double quotes.`,
    );
  }
  if (value.length > max) {
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} is ${value.length} characters long; the limit is ${max}. Shorten it and try again.`,
    );
  }
  return value;
}

function optionalString(value: unknown, path: string, max: number, fallback = ""): string {
  if (value === undefined || value === null) return fallback;
  return asString(value, path, max);
}

function readId(value: unknown, path: string, prefix: string, seen: Set<string>): string {
  if (value !== undefined && typeof value !== "string") {
    throw new ResumeValidationError(
      `${capitalize(describePath(path))} must be text in quotes, but it is ${kindOf(value)}. You can also delete "id" and the app will generate one.`,
    );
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
    `${capitalize(describePath(path))} is ${value === undefined ? "missing" : `"${String(value).slice(0, 40)}"`}. Use one of: ${allowed.join(", ")}.`,
  );
}

function parseProfileLinks(raw: unknown): ProfileLink[] {
  if (raw === undefined || raw === null) return [];
  const seen = new Set<string>();
  return asArray(raw, "profile.profiles", LIMITS.profiles).map((entry, index) => {
    const path = `profile.profiles[${index}]`;
    const r = asRecord(entry, path);
    return {
      id: readId(r.id, `${path}.id`, "link", seen),
      label: optionalString(r.label, `${path}.label`, TEXT_LIMITS.short),
      url: asString(r.url, `${path}.url`, TEXT_LIMITS.medium),
    };
  });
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
    profiles: parseProfileLinks(r.profiles),
    summary: optionalString(r.summary, "profile.summary", TEXT_LIMITS.summary),
    photo: parsePhoto(r.photo),
  };
}

function parsePhoto(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") {
    throw new ResumeValidationError(
      `Profile photo (profile.photo) must be an image stored as a data URL, but it is ${kindOf(value)}. Remove "photo" or set it to "" to clear the portrait.`,
    );
  }
  if (value.length > PHOTO_DATA_URL_MAX) {
    throw new ResumeValidationError(
      `Profile photo (profile.photo) is too large (${Math.round(value.length / 1024)} KB of encoded text; the limit is ${Math.round(PHOTO_DATA_URL_MAX / 1024)} KB). Re-crop the photo in the editor, or remove it from the backup.`,
    );
  }
  if (!PHOTO_DATA_URL_RE.test(value)) {
    throw new ResumeValidationError(
      'Profile photo (profile.photo) must be a PNG, JPEG, or WebP image stored as a data URL starting with "data:image/png", "data:image/jpeg", or "data:image/webp". Links to external images are not supported.',
    );
  }
  return value;
}

/** Custom accent colour: a #rgb or #rrggbb hex string, stored lowercase as #rrggbb. */
function parseCustomAccent(value: unknown, key: "customAccent" | "sectionAccentHex" = "customAccent"): string {
  if (value === undefined) return DEFAULT_DESIGN[key];
  if (typeof value !== "string") {
    throw new ResumeValidationError(
      `Design setting design.${key} must be a hex colour such as "#7c3aed", but it is ${kindOf(value)}.`,
    );
  }
  const normalized = normalizeHexColor(value);
  if (!normalized) {
    throw new ResumeValidationError(
      `Design setting design.${key} is "${value.slice(0, 24)}", which is not a valid hex colour. Use 3 or 6 hex digits, for example "#7c3aed".`,
    );
  }
  return normalized;
}

/** Reads a numeric design setting, clamping it to its supported range. */
function pickNumber<K extends "textScale" | "lineSpacing">(
  r: Dict,
  key: K,
  bounds: { min: number; max: number },
): number {
  const value = r[key];
  if (value === undefined) return DEFAULT_DESIGN[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ResumeValidationError(
      `Design setting design.${key} must be a number, but it is ${kindOf(value)}.`,
    );
  }
  return Math.round(clamp(value, bounds.min, bounds.max) * 100) / 100;
}

/** Per-section size multipliers. Missing sections mean 100%; unknown keys and out-of-range values are sanitised. */
function parseSectionScales(raw: unknown): Partial<Record<SectionId, number>> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) {
    throw new ResumeValidationError(
      `Design setting design.sectionScales must be an object such as { "experience": 1.04 }, but it is ${kindOf(raw)}.`,
    );
  }
  const result: Partial<Record<SectionId, number>> = {};
  for (const id of SECTION_IDS) {
    const value = raw[id];
    if (value === undefined || value === null) continue;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new ResumeValidationError(
        `Design setting design.sectionScales.${id} must be a number, but it is ${kindOf(value)}.`,
      );
    }
    const rounded = Math.round(clamp(value, TYPOGRAPHY_LIMITS.sectionScale.min, TYPOGRAPHY_LIMITS.sectionScale.max) * 100) / 100;
    if (Math.abs(rounded - 1) >= 0.005) result[id] = rounded;
  }
  return result;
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
      throw new ResumeValidationError(
        `${capitalize(describePath(`${path}.current`))} must be true or false (no quotes), but it is ${kindOf(r.current)}.`,
      );
    }
    return {
      id: readId(r.id, `${path}.id`, "exp", seenItems),
      role: asString(r.role, `${path}.role`, TEXT_LIMITS.short),
      company: asString(r.company, `${path}.company`, TEXT_LIMITS.short),
      location: optionalString(r.location, `${path}.location`, TEXT_LIMITS.short),
      startDate: optionalString(r.startDate, `${path}.startDate`, 20),
      endDate: optionalString(r.endDate, `${path}.endDate`, 20),
      current: r.current === true,
      hidden: r.hidden === true ? true : undefined,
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

function parseSectionList(raw: unknown, key: string): SectionId[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new ResumeValidationError(
      `Design setting design.${key} must be a list of section ids, but it is ${kindOf(raw)}.`,
    );
  }
  const out: SectionId[] = [];
  for (const entry of raw) {
    if (typeof entry === "string" && (SECTION_IDS as string[]).includes(entry)) out.push(entry as SectionId);
  }
  return Array.from(new Set(out));
}

function parsePrintLayout(raw: unknown): PrintLayout {
  if (raw === undefined) return DEFAULT_DESIGN.printLayout;
  if (raw === "editorial" || raw === "current") return raw;
  throw new ResumeValidationError(
    `Design setting design.printLayout is "${String(raw).slice(0, 24)}". Use one of: editorial, current.`,
  );
}

function parseDesign(raw: unknown): DesignSettings {
  if (raw === undefined || raw === null) return { ...DEFAULT_DESIGN };
  const r = asRecord(raw, "design");
  const pick = <T extends string>(
    key: keyof DesignSettings,
    allowed: readonly T[],
  ): T => (r[key] === undefined ? (DEFAULT_DESIGN[key] as T) : oneOf<T>(r[key], allowed, `design.${key}`));
  const pickBoolean = (key: "showGuides" | "showMetrics" | "sectionTint" | "printFooter"): boolean => {
    const value = r[key];
    if (value === undefined) return DEFAULT_DESIGN[key];
    if (typeof value !== "boolean") {
      throw new ResumeValidationError(
        `Design setting design.${key} must be true or false (no quotes), but it is ${kindOf(value)}.`,
      );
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
    fontFamily: pick<FontId>("fontFamily", FONT_IDS),
    customAccent: parseCustomAccent(r.customAccent),
    sectionAccent: pick<SectionAccent>("sectionAccent", SECTION_ACCENT_IDS),
    sectionAccentHex: parseCustomAccent(r.sectionAccentHex, "sectionAccentHex"),
    sectionTint: pickBoolean("sectionTint"),
    textScale: pickNumber(r, "textScale", TYPOGRAPHY_LIMITS.textScale),
    lineSpacing: pickNumber(r, "lineSpacing", TYPOGRAPHY_LIMITS.lineSpacing),
    sectionScales: parseSectionScales(r.sectionScales),
    photoShape: pick<PhotoShape>("photoShape", PHOTO_SHAPE_IDS),
    photoSize: pick<PhotoSize>("photoSize", PHOTO_SIZE_IDS),
    printLayout: parsePrintLayout(r.printLayout),
    breakBefore: parseSectionList(r.breakBefore, "breakBefore"),
    keepTogether: parseSectionList(r.keepTogether, "keepTogether"),
    printFooter: pickBoolean("printFooter"),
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

const RESUME_SECTION_KEYS = [
  "profile",
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "metrics",
  "sectionOrder",
  "hiddenSections",
] as const;

/** True when the object looks like the "data" part of an AETHER snapshot. */
function looksLikeResumeData(record: Dict): boolean {
  return RESUME_SECTION_KEYS.some((key) => key in record);
}

/** True when the object looks like a JSON Resume (jsonresume.org) document. */
function looksLikeJsonResume(record: Dict): boolean {
  return isJsonResumeDocument(record);
}

function keysPreview(record: Dict): string {
  const keys = Object.keys(record);
  if (keys.length === 0) return "none";
  const shown = keys.slice(0, 8).map((key) => `"${key}"`).join(", ");
  return keys.length > 8 ? `${shown}, and ${keys.length - 8} more` : shown;
}

const EXPECTED_SHAPE =
  'AETHER expects a backup made with the Export button: a top-level "snapshot" object containing "data", "design", and "targetJD", where "data" holds "profile", "experience", "education", "skills", "projects", and "metrics".';

/** Accepts an AETHER export envelope, a bare snapshot, or a bare resume data object. */
export function parseImportPayload(raw: unknown): ResumeSnapshot {
  if (raw === null || raw === undefined) {
    throw new ResumeValidationError(
      `The file contains only ${raw === null ? "null" : "nothing"} instead of a resume object. ${EXPECTED_SHAPE}`,
    );
  }
  if (Array.isArray(raw)) {
    throw new ResumeValidationError(
      `The file is a list of ${raw.length} item${raw.length === 1 ? "" : "s"} at the top level, not a resume object. ${EXPECTED_SHAPE}`,
    );
  }
  if (!isRecord(raw)) {
    throw new ResumeValidationError(
      `The file contains ${kindOf(raw)} instead of a resume object. ${EXPECTED_SHAPE}`,
    );
  }

  let candidate: unknown = raw;

  if ("snapshot" in raw) {
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
      throw new ResumeValidationError(
        `This backup uses schema version ${String(raw.schemaVersion)}, but this app reads version ${SCHEMA_VERSION} exports.`,
      );
    }
    if (raw.app !== undefined && raw.app !== APP_NAME) {
      throw new ResumeValidationError(
        `This backup was exported by a different app (${String(raw.app).slice(0, 60)}), not ${APP_NAME}. ${EXPECTED_SHAPE}`,
      );
    }
    candidate = raw.snapshot;
  } else if (raw.data !== undefined || "targetJD" in raw || "design" in raw) {
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
      throw new ResumeValidationError(
        `This backup uses schema version ${String(raw.schemaVersion)}, but this app reads version ${SCHEMA_VERSION} exports.`,
      );
    }
    if (raw.data === undefined) {
      throw new ResumeValidationError(
        `The file has ${keysPreview(raw)}, but no "data" object. Add a "data" object that holds "profile", "experience", "education", "skills", "projects", and "metrics".`,
      );
    }
  } else if (raw.schemaVersion !== undefined && raw.schemaVersion !== SCHEMA_VERSION) {
    throw new ResumeValidationError(
      `This backup uses schema version ${String(raw.schemaVersion)}, but this app reads version ${SCHEMA_VERSION} exports.`,
    );
  } else if (looksLikeJsonResume(raw)) {
    // JSON Resume (jsonresume.org) documents use different field names; convert them to AETHER's structure.
    try {
      const parsed = convertJsonResume(raw);
      return { data: parsed.data, design: { ...DEFAULT_DESIGN }, targetJD: "" };
    } catch (error) {
      throw new ResumeValidationError(
        error instanceof Error && error.message
          ? error.message
          : "The JSON Resume file could not be converted. Nothing was changed.",
      );
    }
  } else if (looksLikeResumeData(raw)) {
    // Bare resume data (the contents of "data") — wrap it so the rest of the pipeline can read it.
    candidate = { data: raw };
  } else {
    throw new ResumeValidationError(
      `This file doesn't contain AETHER resume data. Its top-level keys are: ${keysPreview(raw)}. ${EXPECTED_SHAPE}`,
    );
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
