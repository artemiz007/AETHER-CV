/**
 * Plain-language diff between two resume snapshots, used by the draft history
 * panel to compare a saved draft with the current resume or with another draft.
 */
import { VIEW_IDS, THEME_IDS, DENSITY_IDS, FONT_IDS } from "./design";
import type { ResumeSnapshot } from "@/types/resume";

export type DiffKind = "added" | "removed" | "changed";

export interface DiffLine {
  kind: DiffKind;
  area: string;
  text: string;
}

const PROFILE_FIELDS: Array<{ key: keyof ResumeSnapshot["data"]["profile"]; label: string }> = [
  { key: "fullName", label: "Name" },
  { key: "headline", label: "Headline" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "location", label: "Location" },
  { key: "website", label: "Website" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "summary", label: "Summary" },
];

function shorten(text: string, max = 72): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function diffTextLines(
  before: string[],
  after: string[],
  area: string,
  prefix: string,
  lines: DiffLine[],
): void {
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  for (const text of before) {
    if (!afterSet.has(text)) lines.push({ kind: "removed", area, text: `${prefix}${shorten(text)}` });
  }
  for (const text of after) {
    if (!beforeSet.has(text)) lines.push({ kind: "added", area, text: `${prefix}${shorten(text)}` });
  }
  void area;
}

export function diffSnapshots(before: ResumeSnapshot, after: ResumeSnapshot): DiffLine[] {
  const lines: DiffLine[] = [];
  const a = before.data;
  const b = after.data;

  /* Profile */
  for (const field of PROFILE_FIELDS) {
    const left = String(a.profile[field.key] ?? "");
    const right = String(b.profile[field.key] ?? "");
    if (left.trim() === right.trim()) continue;
    lines.push({
      kind: "changed",
      area: "Profile",
      text: `${field.label}: ${left.trim() ? `“${shorten(left, 48)}”` : "(empty)"} → ${right.trim() ? `“${shorten(right, 48)}”` : "(empty)"}`,
    });
  }
  if (Boolean(a.profile.photo) !== Boolean(b.profile.photo)) {
    lines.push({
      kind: "changed",
      area: "Profile",
      text: b.profile.photo ? "Photo added" : "Photo removed",
    });
  }
  const linkLines = (profile: ResumeSnapshot["data"]["profile"]) =>
    profile.profiles
      .filter((link) => link.url.trim().length > 0)
      .map((link) => `${link.label.trim() ? `${link.label.trim()}: ` : ""}${link.url.trim()}`);
  const beforeLinks = linkLines(a.profile);
  const afterLinks = linkLines(b.profile);
  for (const text of beforeLinks) {
    if (!afterLinks.includes(text)) {
      lines.push({ kind: "removed", area: "Profile", text: `Profile link removed: ${shorten(text)}` });
    }
  }
  for (const text of afterLinks) {
    if (!beforeLinks.includes(text)) {
      lines.push({ kind: "added", area: "Profile", text: `Profile link added: ${shorten(text)}` });
    }
  }

  /* Experience */
  for (const role of a.experience) {
    const match = b.experience.find((item) => item.id === role.id);
    const label = `${role.role}${role.company ? ` · ${role.company}` : ""}`;
    if (!match) {
      lines.push({ kind: "removed", area: "Experience", text: `Removed role: ${label}` });
      continue;
    }
    if (role.role !== match.role || role.company !== match.company) {
      lines.push({ kind: "changed", area: "Experience", text: `Role renamed: ${label} → ${match.role} · ${match.company}` });
    }
    if (Boolean(role.hidden) !== Boolean(match.hidden)) {
      lines.push({ kind: "changed", area: "Experience", text: `${label}: ${match.hidden ? "hidden" : "shown"}` });
    }
    const beforeBullets = role.bullets.map((bullet) => `${bullet.id}::${bullet.text}`);
    const afterBullets = match.bullets.map((bullet) => `${bullet.id}::${bullet.text}`);
    const beforeMap = new Map(role.bullets.map((bullet) => [bullet.id, bullet.text]));
    const afterMap = new Map(match.bullets.map((bullet) => [bullet.id, bullet.text]));
    for (const bullet of role.bullets) {
      if (!afterMap.has(bullet.id)) {
        lines.push({ kind: "removed", area: "Experience", text: `${label}: removed bullet “${shorten(bullet.text)}”` });
      } else if (afterMap.get(bullet.id) !== bullet.text) {
        lines.push({ kind: "changed", area: "Experience", text: `${label}: edited bullet → “${shorten(afterMap.get(bullet.id) ?? "")}”` });
      }
    }
    for (const bullet of match.bullets) {
      if (!beforeMap.has(bullet.id)) {
        lines.push({ kind: "added", area: "Experience", text: `${label}: added bullet “${shorten(bullet.text)}”` });
      }
    }
    if (beforeBullets.length && afterBullets.length && beforeBullets.join("|") !== afterBullets.join("|")) {
      const sameIds = beforeBullets.every((entry, index) => afterBullets[index] === entry);
      if (!sameIds) {
        const reordered = role.bullets.length === match.bullets.length &&
          role.bullets.every((bullet, index) => match.bullets[index]?.id === bullet.id) === false &&
          role.bullets.every((bullet) => afterMap.has(bullet.id)) &&
          match.bullets.every((bullet) => beforeMap.has(bullet.id)) &&
          role.bullets.every((bullet) => afterMap.get(bullet.id) === bullet.text);
        if (reordered) {
          lines.push({ kind: "changed", area: "Experience", text: `${label}: bullets reordered` });
        }
      }
    }
  }
  for (const role of b.experience) {
    if (!a.experience.some((item) => item.id === role.id)) {
      lines.push({ kind: "added", area: "Experience", text: `Added role: ${role.role}${role.company ? ` · ${role.company}` : ""}` });
    }
  }

  /* Education */
  const eduLabel = (item: ResumeSnapshot["data"]["education"][number]) =>
    `${item.degree}${item.school ? ` · ${item.school}` : ""}`;
  for (const item of a.education) {
    const match = b.education.find((entry) => entry.id === item.id);
    if (!match) lines.push({ kind: "removed", area: "Education", text: `Removed: ${eduLabel(item)}` });
    else if (item.degree !== match.degree || item.school !== match.school || item.details !== match.details) {
      lines.push({ kind: "changed", area: "Education", text: `Edited: ${eduLabel(match)}` });
    }
  }
  for (const item of b.education) {
    if (!a.education.some((entry) => entry.id === item.id)) {
      lines.push({ kind: "added", area: "Education", text: `Added: ${eduLabel(item)}` });
    }
  }

  /* Skills */
  diffTextLines(
    a.skills.map((skill) => `${skill.category}: ${skill.name}`),
    b.skills.map((skill) => `${skill.category}: ${skill.name}`),
    "Skills",
    "Skill ",
    lines,
  );

  /* Projects */
  const projectLabel = (item: ResumeSnapshot["data"]["projects"][number]) => item.name || "Untitled project";
  for (const item of a.projects) {
    const match = b.projects.find((entry) => entry.id === item.id);
    if (!match) lines.push({ kind: "removed", area: "Projects", text: `Removed: ${projectLabel(item)}` });
    else if (item.name !== match.name || item.description !== match.description || item.stack !== match.stack || item.link !== match.link) {
      lines.push({ kind: "changed", area: "Projects", text: `Edited: ${projectLabel(match)}` });
    }
  }
  for (const item of b.projects) {
    if (!a.projects.some((entry) => entry.id === item.id)) {
      lines.push({ kind: "added", area: "Projects", text: `Added: ${projectLabel(item)}` });
    }
  }

  /* Metrics */
  diffTextLines(
    a.metrics.map((metric) => `${metric.value} ${metric.label}`),
    b.metrics.map((metric) => `${metric.value} ${metric.label}`),
    "Metrics",
    "Metric ",
    lines,
  );

  /* Sections */
  if (a.sectionOrder.join(",") !== b.sectionOrder.join(",")) {
    lines.push({ kind: "changed", area: "Layout", text: `Section order: ${b.sectionOrder.join(" → ")}` });
  }
  if (a.hiddenSections.join(",") !== b.hiddenSections.join(",")) {
    lines.push({ kind: "changed", area: "Layout", text: `Hidden sections: ${b.hiddenSections.length ? b.hiddenSections.join(", ") : "none"}` });
  }

  /* Target job */
  if (before.targetJD.trim() !== after.targetJD.trim()) {
    lines.push({
      kind: "changed",
      area: "Target job",
      text: before.targetJD.trim() ? (after.targetJD.trim() ? "Target job description changed" : "Target job description cleared") : "Target job description added",
    });
  }

  /* Design */
  const designChecks: Array<[keyof ResumeSnapshot["design"], string]> = [
    ["template", "Layout"],
    ["theme", "Paper theme"],
    ["accent", "Accent"],
    ["density", "Density"],
    ["fontFamily", "Typeface"],
    ["paperSize", "Paper size"],
  ];
  for (const [key, label] of designChecks) {
    if (before.design[key] !== after.design[key]) {
      lines.push({ kind: "changed", area: "Style", text: `${label}: ${String(before.design[key])} → ${String(after.design[key])}` });
    }
  }

  return lines;
}

export function diffSummary(lines: DiffLine[]): { added: number; removed: number; changed: number } {
  return {
    added: lines.filter((line) => line.kind === "added").length,
    removed: lines.filter((line) => line.kind === "removed").length,
    changed: lines.filter((line) => line.kind === "changed").length,
  };
}

/* Referenced so the allowed value lists stay imported for future validation of labels. */
export const DESIGN_DIFF_LISTS = { VIEW_IDS, THEME_IDS, DENSITY_IDS, FONT_IDS };
