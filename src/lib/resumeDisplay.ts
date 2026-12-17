import type { Profile, ResumeData, SectionId, SkillItem } from "@/types/resume";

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
  for (const exp of data.experience) {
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

export function contactItems(profile: Profile): Array<{ key: keyof Profile; value: string }> {
  const fields: Array<keyof Profile> = [
    "email",
    "phone",
    "location",
    "website",
    "linkedin",
  ];
  return fields
    .map((key) => ({ key, value: profile[key].trim() }))
    .filter((item) => item.value.length > 0);
}

export function isSectionEmpty(data: ResumeData, id: SectionId): boolean {
  switch (id) {
    case "summary":
      return data.profile.summary.trim().length === 0;
    case "metrics":
      return data.metrics.length === 0;
    case "experience":
      return data.experience.length === 0;
    case "projects":
      return data.projects.length === 0;
    case "education":
      return data.education.length === 0;
    case "skills":
      return data.skills.length === 0;
  }
}
