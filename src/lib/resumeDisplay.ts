import type { ExperienceItem, Profile, ResumeData, SectionId, SkillItem } from "@/types/resume";

/** Roles shown on the resume (hidden roles are skipped everywhere: views, print, ATS). */
export function visibleExperience(data: ResumeData): ExperienceItem[] {
  return data.experience.filter((exp) => exp.hidden !== true);
}

/** Roles the visitor can see and edit in the editor (always all roles). */
export function visibleExperienceCount(data: ResumeData): number {
  return visibleExperience(data).length;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export interface BulletRef {
  experienceId: string;
  bulletId: string;
  role: string;
  company: string;
  text: string;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function orderedVisibleSections(
  data: ResumeData,
  options: { showMetrics?: boolean } = {},
): SectionId[] {
  const showMetrics = options.showMetrics ?? true;
  const order = data.sectionOrder.length ? data.sectionOrder : [];
  const complete = [...order];
  const defaults: SectionId[] = [
    "summary",
    "metrics",
    "experience",
    "projects",
    "education",
    "skills",
  ];
  for (const id of defaults) {
    if (!complete.includes(id)) complete.push(id);
  }
  return complete.filter((id) => {
    if (id === "experience") return true;
    if (data.hiddenSections.includes(id)) return false;
    if (id === "summary") return data.profile.summary.trim().length > 0;
    if (id === "metrics") return showMetrics && data.metrics.length > 0;
    if (id === "projects") return data.projects.length > 0;
    if (id === "education") return data.education.length > 0;
    if (id === "skills") return data.skills.length > 0;
    return false;
  });
}

export function getAllBullets(data: ResumeData): BulletRef[] {
  const bullets: BulletRef[] = [];
  for (const exp of visibleExperience(data)) {
    for (const bullet of exp.bullets) {
      bullets.push({
        experienceId: exp.id,
        bulletId: bullet.id,
        role: exp.role,
        company: exp.company,
        text: bullet.text,
      });
    }
  }
  return bullets;
}

export function groupSkills(
  skills: SkillItem[],
): Array<{ category: string; items: SkillItem[] }> {
  const groups = new Map<string, SkillItem[]>();
  for (const skill of skills) {
    const list = groups.get(skill.category) ?? [];
    list.push(skill);
    groups.set(skill.category, list);
  }
  return Array.from(groups.entries()).map(([category, items]) => ({
    category,
    items,
  }));
}

export function splitStack(stack: string): string[] {
  return stack
    .split(/\s*(?:·|\||,|•|\/)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function formatMonth(value: string, fallback = ""): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const match = /^(\d{4})-(\d{1,2})/.exec(trimmed);
  if (match) {
    const year = match[1];
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${MONTHS[monthIndex]} ${year}`;
    }
    return year;
  }
  return trimmed;
}

export function dateRange(start: string, end: string, current: boolean): string {
  const startLabel = formatMonth(start);
  const endLabel = current ? "Present" : formatMonth(end);
  if (!startLabel && !endLabel) return "";
  if (!startLabel) return endLabel;
  if (!endLabel) return startLabel;
  return `${startLabel} – ${endLabel}`;
}

export function displayName(profile: Profile): string {
  return profile.fullName.trim() || "Your Name";
}

/** Most profile links a resume can hold (in addition to the Website and LinkedIn fields). */
export const MAX_PROFILE_LINKS = 12;

export interface ContactItem {
  /** "email" | "phone" | "location" | "website" | "linkedin" | "profile-<id>". */
  key: string;
  /** Short name used by label-style layouts, e.g. "LinkedIn" or "GitHub". */
  label: string;
  /** Text shown on the resume. */
  value: string;
  /** Clickable target (https://, mailto:, tel:), or undefined when the item is plain text. */
  href?: string;
}

/** Turns a typed link into a safe clickable address. Returns "" for unknown schemes such as javascript:. */
export function externalHref(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^(?:https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  if (/^\/\//.test(value)) return `https:${value}`;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return "";
  return `https://${value}`;
}

/** "https://www.github.com/me/" → "github.com/me". */
export function displayUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

const KNOWN_PROFILE_HOSTS: Array<[RegExp, string]> = [
  [/(?:^|\.)linkedin\.com$/i, "LinkedIn"],
  [/(?:^|\.)github\.com$/i, "GitHub"],
  [/(?:^|\.)gitlab\.com$/i, "GitLab"],
  [/(?:^|\.)(?:x|twitter)\.com$/i, "X"],
  [/(?:^|\.)dribbble\.com$/i, "Dribbble"],
  [/(?:^|\.)behance\.net$/i, "Behance"],
  [/(?:^|\.)medium\.com$/i, "Medium"],
  [/(?:^|\.)stackoverflow\.com$/i, "Stack Overflow"],
  [/(?:^|\.)kaggle\.com$/i, "Kaggle"],
  [/(?:^|\.)scholar\.google\.com$/i, "Google Scholar"],
  [/(?:^|\.)researchgate\.net$/i, "ResearchGate"],
  [/(?:^|\.)orcid\.org$/i, "ORCID"],
  [/(?:^|\.)youtube\.com$/i, "YouTube"],
];

/** Label for a profile link: the typed label, a known platform name, or the address itself. */
export function profileLabel(raw: string, label = ""): string {
  const clean = label.trim();
  if (clean) return clean;
  let host = "";
  try {
    host = new URL(externalHref(raw)).hostname.toLowerCase();
  } catch {
    host = "";
  }
  for (const [pattern, name] of KNOWN_PROFILE_HOSTS) {
    if (pattern.test(host)) return name;
  }
  return displayUrl(raw) || "Profile";
}

export function contactItems(profile: Profile): ContactItem[] {
  const items: ContactItem[] = [];
  const email = profile.email.trim();
  if (email) items.push({ key: "email", label: "Email", value: email, href: `mailto:${email}` });
  const phone = profile.phone.trim();
  if (phone) {
    const dial = phone.replace(/[^\d+]/g, "");
    items.push({
      key: "phone",
      label: "Phone",
      value: phone,
      href: dial.replace(/\D/g, "").length >= 5 ? `tel:${dial}` : undefined,
    });
  }
  const location = profile.location.trim();
  if (location) items.push({ key: "location", label: "Location", value: location });
  const website = profile.website.trim();
  if (website) {
    items.push({ key: "website", label: "Portfolio", value: website, href: externalHref(website) || undefined });
  }
  const linkedin = profile.linkedin.trim();
  if (linkedin) {
    items.push({ key: "linkedin", label: "LinkedIn", value: linkedin, href: externalHref(linkedin) || undefined });
  }
  for (const link of profile.profiles ?? []) {
    const raw = link.url.trim();
    if (!raw) continue;
    items.push({
      key: `profile-${link.id}`,
      label: profileLabel(raw, link.label),
      value: displayUrl(raw),
      href: externalHref(raw) || undefined,
    });
  }
  return items;
}

export function isSectionEmpty(data: ResumeData, id: SectionId): boolean {
  switch (id) {
    case "summary":
      return data.profile.summary.trim().length === 0;
    case "metrics":
      return data.metrics.length === 0;
    case "experience":
      return visibleExperience(data).length === 0;
    case "projects":
      return data.projects.length === 0;
    case "education":
      return data.education.length === 0;
    case "skills":
      return data.skills.length === 0;
  }
}
