/**
 * Plain-text and Markdown exports of the resume. Both use the same section
 * order and visibility rules as the resume sheet, so the text matches what is
 * on screen. Pure functions: no DOM, no network.
 */
import {
  contactItems,
  dateRange,
  displayName,
  groupSkills,
  orderedVisibleSections,
  visibleExperience,
} from "./resumeDisplay";
import { slugify } from "./utils";
import type { DesignSettings, ResumeData, SectionId } from "@/types/resume";

export type PlainTextFormat = "txt" | "md";

const SECTION_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected Projects",
  education: "Education",
  skills: "Skills",
};

export function exportFilename(data: ResumeData, prefix: string, ext: string): string {
  const name = data.profile.fullName.trim() || "resume";
  return `${prefix}-${slugify(name)}.${ext}`;
}

function sectionBody(id: SectionId, data: ResumeData, format: PlainTextFormat): string[] {
  const md = format === "md";
  const out: string[] = [];
  switch (id) {
    case "summary": {
      const summary = data.profile.summary.trim();
      if (summary) out.push(summary, "");
      break;
    }
    case "metrics": {
      for (const metric of data.metrics) {
        const head = [metric.value.trim(), metric.label.trim()].filter(Boolean).join(" — ");
        const line = metric.detail.trim() ? `${head} (${metric.detail.trim()})` : head;
        if (line) out.push(md ? `- ${line}` : `* ${line}`);
      }
      out.push("");
      break;
    }
    case "experience": {
      for (const exp of visibleExperience(data)) {
        const dates = dateRange(exp.startDate, exp.endDate, exp.current);
        const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(", ");
        const title = [exp.role.trim() || "Untitled role", company].filter(Boolean).join(" — ");
        out.push(md ? `### ${title}` : title.toUpperCase());
        if (dates) out.push(md ? `*${dates}*` : dates);
        for (const bullet of exp.bullets) {
          if (bullet.text.trim()) out.push(`${md ? "-" : "*"} ${bullet.text.trim()}`);
        }
        out.push("");
      }
      break;
    }
    case "projects": {
      for (const project of data.projects) {
        const title = [project.name.trim() || "Untitled project", project.stack.trim()].filter(Boolean).join(" · ");
        out.push(md ? `### ${title}` : title);
        if (project.link.trim()) out.push(project.link.trim());
        if (project.description.trim()) out.push(project.description.trim());
        out.push("");
      }
      break;
    }
    case "education": {
      for (const item of data.education) {
        const dates = dateRange(item.startDate, item.endDate, false);
        const line = [item.degree.trim() || "Untitled credential", item.school.trim(), item.location.trim()]
          .filter(Boolean)
          .join(", ");
        out.push(md ? `### ${line}` : line);
        if (dates) out.push(md ? `*${dates}*` : dates);
        if (item.details.trim()) out.push(item.details.trim());
        out.push("");
      }
      break;
    }
    case "skills": {
      for (const group of groupSkills(data.skills)) {
        const names = group.items.map((skill) => skill.name).join(", ");
        out.push(md ? `- **${group.category}:** ${names}` : `${group.category}: ${names}`);
      }
      out.push("");
      break;
    }
  }
  return out;
}

export function resumeToPlainText(
  data: ResumeData,
  design: Pick<DesignSettings, "showMetrics">,
  format: PlainTextFormat,
): string {
  const md = format === "md";
  const lines: string[] = [];
  const name = displayName(data.profile);
  lines.push(md ? `# ${name}` : name.toUpperCase());
  if (data.profile.headline.trim()) lines.push(md ? `**${data.profile.headline.trim()}**` : data.profile.headline.trim());
  const contacts = contactItems(data.profile).map((item) => item.value);
  if (contacts.length) lines.push(contacts.join(md ? " · " : " | "));
  lines.push("");

  const sections = orderedVisibleSections(data, { showMetrics: design.showMetrics });
  for (const id of sections) {
    if (id === "experience" && visibleExperience(data).length === 0) continue;
    lines.push(md ? `## ${SECTION_TITLES[id]}` : SECTION_TITLES[id].toUpperCase());
    lines.push(...sectionBody(id, data, format));
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
