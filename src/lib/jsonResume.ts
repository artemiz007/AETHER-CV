/**
 * Converts a JSON Resume document (https://jsonresume.org — schema v1.0.0, the
 * format with "basics", "work", "education", "skills", "languages", …) into
 * AETHER's ResumeData. Runs entirely in the browser and is deterministic.
 *
 * Some JSON Resume fields have no AETHER equivalent (spoken-language fluency,
 * certificates, awards, …). Nothing is invented to fill the gap: every lossy or
 * skipped mapping is listed in `warnings` so the preview dialog can show it.
 */
import { DEFAULT_SECTION_ORDER, SKILL_CATEGORIES, TEXT_LIMITS } from "./design";
import { classifySkill, extractMetricsFromBullets, type ImportSource, type ParsedResume } from "./resumeTextParser";
import { makeId } from "./utils";
import type {
  Bullet,
  EducationItem,
  ExperienceItem,
  MetricItem,
  Profile,
  ProfileLink,
  ProjectItem,
  ResumeData,
  SkillCategory,
  SkillItem,
} from "@/types/resume";

type Dict = Record<string, unknown>;

const LIMITS = { experience: 30, bullets: 25, education: 20, skills: 150, projects: 30, metrics: 20 } as const;

function isRecord(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** True for JSON Resume documents (and not for AETHER exports, snapshots, or bare resume data). */
export function isJsonResumeDocument(value: unknown): value is Dict {
  if (!isRecord(value)) return false;
  if ("snapshot" in value || "profile" in value) return false;
  if (typeof value.$schema === "string" && /jsonresume/i.test(value.$schema)) return true;
  return (
    "basics" in value ||
    "work" in value ||
    (Array.isArray(value.volunteer) && value.volunteer.length > 0) ||
    (Array.isArray(value.certificates) && value.certificates.length > 0)
  );
}

/* ------------------------------ value helpers ------------------------------ */

/** Reads a JSON-Resume string-ish value as single-line text; anything else becomes "". */
function text(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "…";
}

function records(value: unknown): Dict[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function strings(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(text).filter(Boolean);
  if (typeof value === "string") return [text(value)].filter((item) => item.length > 0);
  return [];
}

function uniqueId(prefix: string, seen: Set<string>): string {
  let id = makeId(prefix);
  while (seen.has(id)) id = makeId(prefix);
  seen.add(id);
  return id;
}

/** Strips the scheme and "www." so links match how AETHER stores them ("github.com/user/repo"). */
function cleanUrl(value: unknown): string {
  return text(value)
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

interface NormalizedDate {
  date: string;
  present: boolean;
}

/** "2025-02" stays, "2025-02-14" becomes "2025-02", "Present" marks an ongoing entry. */
export function normalizeJsonResumeDate(value: unknown): NormalizedDate {
  const raw = text(value);
  if (!raw) return { date: "", present: false };
  if (/^(present|current|now|today|ongoing)$/i.test(raw)) return { date: "", present: true };
  const iso = /^(\d{4})-(\d{2})(?:-\d{2})?(?:[T\s].*)?$/.exec(raw);
  if (iso) return { date: `${iso[1]}-${iso[2]}`, present: false };
  if (/^(19|20)\d{2}$/.test(raw)) return { date: raw, present: false };
  return { date: clip(raw, 20), present: false };
}

/** JSON Resume has a structured location; AETHER has one line. */
function locationText(value: unknown): string {
  if (typeof value === "string") return clip(text(value), TEXT_LIMITS.short);
  if (!isRecord(value)) return "";
  const city = text(value.city);
  const region = text(value.region);
  const country = text(value.countryCode);
  const address = text(value.address);
  const contains = (haystack: string, needle: string) =>
    needle.length > 0 && haystack.toLowerCase().includes(needle.toLowerCase());

  let out = "";
  if (city && region) out = contains(region, city) ? region : `${city}, ${region}`;
  else if (region) out = region;
  else if (city) out = country ? `${city}, ${country}` : city;
  else if (address) out = country ? `${address}, ${country}` : address;
  else out = country;
  return clip(out, TEXT_LIMITS.short);
}

/* ------------------------------ skills ------------------------------ */

const GROUP_HINTS: Array<[Exclude<SkillCategory, "Other">, RegExp]> = [
  ["Languages", /\blanguages?\b|programming|scripting/i],
  ["Frameworks", /framework|librar|front[- ]?end|back[- ]?end|mobile|web\s+(?:dev|tech)/i],
  ["Infrastructure", /infra|cloud|devops|platform|system|tool|software|tech|network|security/i],
  ["Data", /\bdata\b|analytic|database|report|statistic|\bbi\b/i],
  [
    "Product",
    /product|operation|process|management|leadership|business|planning|logistic|inventory|supply|warehouse|procurement|forecast|administrat|coordinat/i,
  ],
  ["Design", /design|\bux\b|\bui\b|creative|visual|brand/i],
];

/** Picks an AETHER skill category for a JSON Resume skill group from its keywords, then its name. */
function classifySkillGroup(groupName: string, keywords: string[]): SkillCategory {
  const tally = new Map<SkillCategory, number>();
  for (const keyword of keywords) {
    const category = classifySkill(keyword);
    if (category === "Other") continue;
    tally.set(category, (tally.get(category) ?? 0) + 1);
  }
  let best: SkillCategory | null = null;
  let bestCount = 0;
  for (const [category, count] of tally) {
    if (count > bestCount) {
      best = category;
      bestCount = count;
    }
  }
  if (best) return best;
  const hint = GROUP_HINTS.find(([, pattern]) => pattern.test(groupName));
  return hint ? hint[0] : "Other";
}

/* ------------------------------ conversion ------------------------------ */

function convert(raw: Dict): ParsedResume {
  const ids = new Set<string>();
  const warnings: string[] = [];
  const basics = isRecord(raw.basics) ? raw.basics : {};

  /* ---- profile ---- */
  const profiles = records(basics.profiles);
  const profileUrl = (network: RegExp) =>
    profiles.find((profile) => network.test(text(profile.network)) || network.test(text(profile.url)));

  let website = cleanUrl(basics.url);
  let linkedin = "";
  const linkedinProfile = profileUrl(/linkedin/i);
  if (linkedinProfile) linkedin = cleanUrl(linkedinProfile.url);
  if (/linkedin\.com/i.test(website)) {
    if (!linkedin) linkedin = website;
    website = "";
  }
  if (!website) {
    const otherProfile = profiles.find((profile) => {
      const url = text(profile.url);
      return url.length > 0 && !/linkedin/i.test(url) && !/linkedin/i.test(text(profile.network));
    });
    if (otherProfile) website = cleanUrl(otherProfile.url);
  }

  // Extra basics.profiles entries become clickable profile links. LinkedIn stays in
  // profile.linkedin and the first other profile stays in profile.website, so skip those here.
  const extraProfiles: ProfileLink[] = [];
  const seenProfileUrls = new Set<string>();
  for (const entry of profiles) {
    const rawUrl = cleanUrl(text(entry.url));
    if (!rawUrl || /linkedin\.com/i.test(rawUrl)) continue;
    if (website && rawUrl.toLowerCase() === website.toLowerCase()) continue;
    const key = rawUrl.toLowerCase();
    if (seenProfileUrls.has(key)) continue;
    seenProfileUrls.add(key);
    extraProfiles.push({
      id: uniqueId("link", ids),
      label: clip(text(entry.network), TEXT_LIMITS.short),
      url: clip(rawUrl, TEXT_LIMITS.medium),
    });
    if (extraProfiles.length >= 12) break;
  }

  const profile: Profile = {
    fullName: clip(text(basics.name), TEXT_LIMITS.short),
    headline: clip(text(basics.label), TEXT_LIMITS.medium),
    email: clip(text(basics.email), TEXT_LIMITS.short),
    phone: clip(text(basics.phone), TEXT_LIMITS.short),
    location: locationText(basics.location),
    website: clip(website, TEXT_LIMITS.medium),
    linkedin: clip(linkedin, TEXT_LIMITS.medium),
    profiles: extraProfiles,
    summary: clip(text(basics.summary), TEXT_LIMITS.summary),
    // JSON Resume `basics.image` is a URL, and photos stay local to the browser; the portrait is left for the editor.
    photo: "",
  };

  /* ---- experience (work[]) ---- */
  const work = records(raw.work);
  const experience: ExperienceItem[] = [];
  for (const entry of work) {
    if (experience.length >= LIMITS.experience) break;
    const role = clip(text(entry.position), TEXT_LIMITS.short);
    const company = clip(text(entry.name), TEXT_LIMITS.short);
    if (!role && !company) continue;

    const start = normalizeJsonResumeDate(entry.startDate);
    const end = normalizeJsonResumeDate(entry.endDate);
    // JSON Resume omits endDate for an ongoing role; some writers use the word "Present".
    const current = end.present || (!end.date && Boolean(start.date));

    const bullets: Bullet[] = [];
    const seenBullets = new Set<string>();
    const addBullet = (value: string) => {
      const clean = clip(value, TEXT_LIMITS.bullet);
      if (!clean || bullets.length >= LIMITS.bullets) return;
      const key = clean.toLowerCase();
      if (seenBullets.has(key)) return;
      seenBullets.add(key);
      bullets.push({ id: uniqueId("b", ids), text: clean });
    };
    // AETHER roles have no summary field of their own, so a work.summary becomes the first bullet.
    addBullet(text(entry.summary));
    for (const highlight of strings(entry.highlights)) addBullet(highlight);

    experience.push({
      id: uniqueId("exp", ids),
      role,
      company,
      location: clip(locationText(entry.location), TEXT_LIMITS.short),
      startDate: clip(start.date, 20),
      endDate: clip(end.present ? "" : end.date, 20),
      current,
      bullets,
    });
  }
  if (work.length > LIMITS.experience) {
    warnings.push(`${work.length} roles were found; only the first ${LIMITS.experience} were kept.`);
  }

  /* ---- education[] ---- */
  const educationRecords = records(raw.education);
  const education: EducationItem[] = [];
  for (const entry of educationRecords) {
    if (education.length >= LIMITS.education) break;
    const studyType = text(entry.studyType);
    const area = text(entry.area);
    let degree = "";
    if (studyType && area) {
      // "Bachelor of Commerce" + "Commerce" → don't repeat the area when the degree already names it.
      degree = studyType.toLowerCase().includes(area.toLowerCase()) ? studyType : `${studyType} — ${area}`;
    } else {
      degree = studyType || area;
    }
    const school = text(entry.institution);
    if (!degree && !school) continue;

    const start = normalizeJsonResumeDate(entry.startDate);
    const end = normalizeJsonResumeDate(entry.endDate);
    const score = text(entry.score);
    const courses = strings(entry.courses);
    const details = clip(
      [score ? `Score: ${score}` : "", courses.length ? `Courses: ${courses.join(", ")}` : ""].filter(Boolean).join(" · "),
      TEXT_LIMITS.long,
    );

    education.push({
      id: uniqueId("edu", ids),
      degree: clip(degree, TEXT_LIMITS.short),
      school: clip(school, TEXT_LIMITS.short),
      location: clip(locationText(entry.location), TEXT_LIMITS.short),
      startDate: clip(start.date, 20),
      endDate: clip(end.present ? "" : end.date, 20),
      details,
    });
  }
  if (educationRecords.length > LIMITS.education) {
    warnings.push(`${educationRecords.length} education entries were found; only the first ${LIMITS.education} were kept.`);
  }

  /* ---- skills[] (+ languages[] as spoken-language skills) ---- */
  const skills: SkillItem[] = [];
  const seenSkills = new Set<string>();
  const addSkill = (rawName: string, category: SkillCategory) => {
    const name = clip(
      rawName.replace(/^[\s•●▪*+\-–—]+/, "").replace(/[.;]+$/, ""),
      80,
    );
    if (!name || skills.length >= LIMITS.skills) return;
    const key = name.toLowerCase();
    if (seenSkills.has(key)) return;
    seenSkills.add(key);
    skills.push({
      id: uniqueId("skill", ids),
      name,
      category: SKILL_CATEGORIES.includes(category) ? category : "Other",
    });
  };

  const skillGroups = records(raw.skills);
  for (const group of skillGroups) {
    const groupName = text(group.name);
    const keywords = strings(group.keywords);
    // Classify from the group's keywords, with the group's own name as the fallback hint.
    const category = classifySkillGroup(groupName, keywords);
    if (keywords.length === 0) {
      if (groupName) addSkill(groupName, category);
      continue;
    }
    for (const keyword of keywords) addSkill(keyword, category);
  }

  const languages = records(raw.languages);
  let spokenAdded = 0;
  for (const entry of languages) {
    const language = text(entry.language) || text(entry.name);
    if (!language) continue;
    const fluency = text(entry.fluency) || text(entry.level);
    const before = skills.length;
    addSkill(fluency ? `${language} (${fluency})` : language, "Languages");
    if (skills.length > before) spokenAdded += 1;
  }
  const totalSkillAttempts = skillGroups.reduce((total, group) => total + Math.max(1, strings(group.keywords).length), 0) + languages.length;
  if (totalSkillAttempts > LIMITS.skills) {
    warnings.push(`More than ${LIMITS.skills} skills were found; only the first ${LIMITS.skills} were kept.`);
  }

  /* ---- projects[] ---- */
  const projects: ProjectItem[] = [];
  for (const entry of records(raw.projects)) {
    if (projects.length >= LIMITS.projects) break;
    const name = clip(text(entry.name) || text(entry.entity), TEXT_LIMITS.short);
    if (!name) continue;
    const stack = clip(strings(entry.keywords).join(" · "), TEXT_LIMITS.medium);
    const description = clip([text(entry.description), ...strings(entry.highlights)].filter(Boolean).join(" "), TEXT_LIMITS.long);
    projects.push({
      id: uniqueId("proj", ids),
      name,
      stack,
      description,
      link: clip(cleanUrl(entry.url), TEXT_LIMITS.medium),
    });
  }

  /* ---- metrics: JSON Resume has no such section, so suggest from bullets like the text importer ---- */
  const bulletTexts = experience.flatMap((item) => item.bullets.map((bullet) => bullet.text));
  const suggested = extractMetricsFromBullets(bulletTexts);
  const metrics: MetricItem[] = suggested.slice(0, LIMITS.metrics).map((metric) => ({
    id: uniqueId("metric", ids),
    value: clip(metric.value, 40),
    label: clip(metric.label, TEXT_LIMITS.short),
    detail: clip(metric.detail, TEXT_LIMITS.medium),
  }));
  if (metrics.length > 0) {
    warnings.push(
      `JSON Resume has no impact metrics section, so ${metrics.length} metric${metrics.length === 1 ? " was" : "s were"} suggested from numbers in your bullets. Check them before relying on them.`,
    );
  }

  /* ---- notes about what could not be carried over ---- */
  const skipped: string[] = [];
  for (const key of ["volunteer", "awards", "certificates", "publications", "interests", "references"]) {
    const count = records(raw[key]).length;
    if (count > 0) skipped.push(`${key} (${count})`);
  }
  if (skipped.length > 0) {
    warnings.push(
      `These JSON Resume sections have no matching AETHER section and were skipped: ${skipped.join(", ")}. Nothing from them was imported.`,
    );
  }
  if (spokenAdded > 0) {
    const names = languages
      .slice(0, 3)
      .map((entry) => `${text(entry.language) || text(entry.name)}${text(entry.fluency) ? ` (${text(entry.fluency)})` : ""}`)
      .filter(Boolean);
    warnings.push(
      `Spoken languages were added under Skills → Languages: ${names.join(", ")}${spokenAdded > 3 ? `, and ${spokenAdded - 3} more` : ""}.`,
    );
  }
  if (!profile.fullName) {
    warnings.push("No name was found in basics.name. Enter your full name in the editor after importing.");
  }
  if (!profile.email) {
    warnings.push("No email address was found in basics.email. Add it in the editor after importing.");
  }

  const hasContent =
    Boolean(profile.fullName || profile.headline || profile.email || profile.phone || profile.summary) ||
    experience.length > 0 ||
    education.length > 0 ||
    skills.length > 0 ||
    projects.length > 0;
  if (!hasContent) {
    throw new Error(
      "This JSON Resume file has no basics, work, education, or skills content that could be mapped. Check that it was saved from a complete resume, then import it again.",
    );
  }

  const data: ResumeData = {
    profile,
    experience,
    education,
    skills,
    projects,
    metrics,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
  };
  return { data, warnings: Array.from(new Set(warnings)) };
}

/** Public entry point: converts a parsed JSON Resume object into AETHER resume data. */
export function convertJsonResume(raw: unknown): ParsedResume {
  if (!isRecord(raw)) {
    throw new Error("The file does not contain a JSON Resume object. Nothing was changed.");
  }
  return convert(raw);
}

export type { ImportSource };
