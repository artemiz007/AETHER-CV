/**
 * Standalone ATS-friendly HTML export. Semantic headings, lists and links only:
 * no scripts, no layout tables, and print CSS that mirrors the paper margins.
 */
import { PAPER_OPTIONS } from "./design";
import {
  contactItems,
  dateRange,
  displayName,
  groupSkills,
  orderedVisibleSections,
  visibleExperience,
} from "./resumeDisplay";
import type { DesignSettings, ResumeData, SectionId } from "@/types/resume";

const SECTION_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected Projects",
  education: "Education",
  skills: "Skills",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function paragraph(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

function sectionHtml(id: SectionId, data: ResumeData, showMetrics: boolean): string {
  const out: string[] = [];
  switch (id) {
    case "summary": {
      const summary = data.profile.summary.trim();
      if (summary) out.push(paragraph(summary));
      break;
    }
    case "metrics": {
      if (!showMetrics) return "";
      for (const metric of data.metrics) {
        const head = [metric.value.trim(), metric.label.trim()].filter(Boolean).join(" — ");
        const detail = metric.detail.trim();
        if (head) out.push(`<li>${escapeHtml(head)}${detail ? ` (${escapeHtml(detail)})` : ""}</li>`);
      }
      if (out.length > 0) out.splice(0, out.length, `<ul>${out.join("")}</ul>`);
      break;
    }
    case "experience": {
      for (const exp of visibleExperience(data)) {
        const dates = dateRange(exp.startDate, exp.endDate, exp.current);
        const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(", ");
        const title = [exp.role.trim() || "Untitled role", company].filter(Boolean).join(" — ");
        const bullets = exp.bullets.map((bullet) => bullet.text.trim()).filter(Boolean);
        out.push(`<article class="entry">`);
        out.push(`<h3>${escapeHtml(title)}</h3>`);
        if (dates) out.push(`<p class="dates">${escapeHtml(dates)}</p>`);
        if (bullets.length > 0) {
          out.push(`<ul>${bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}</ul>`);
        }
        out.push(`</article>`);
      }
      break;
    }
    case "projects": {
      for (const project of data.projects) {
        const title = [project.name.trim() || "Untitled project", project.stack.trim()].filter(Boolean).join(" · ");
        out.push(`<article class="entry">`);
        out.push(`<h3>${escapeHtml(title)}</h3>`);
        if (project.link.trim()) out.push(`<p class="dates">${escapeHtml(project.link.trim())}</p>`);
        if (project.description.trim()) out.push(paragraph(project.description.trim()));
        out.push(`</article>`);
      }
      break;
    }
    case "education": {
      for (const item of data.education) {
        const dates = dateRange(item.startDate, item.endDate, false);
        const line = [item.degree.trim() || "Untitled credential", item.school.trim(), item.location.trim()]
          .filter(Boolean)
          .join(", ");
        out.push(`<article class="entry">`);
        out.push(`<h3>${escapeHtml(line)}</h3>`);
        if (dates) out.push(`<p class="dates">${escapeHtml(dates)}</p>`);
        if (item.details.trim()) out.push(paragraph(item.details.trim()));
        out.push(`</article>`);
      }
      break;
    }
    case "skills": {
      for (const group of groupSkills(data.skills)) {
        const names = group.items.map((skill) => escapeHtml(skill.name)).join(", ");
        out.push(`<p><strong>${escapeHtml(group.category)}:</strong> ${names}</p>`);
      }
      break;
    }
  }
  if (out.length === 0) return "";
  return `<section>\n<h2>${SECTION_TITLES[id]}</h2>\n${out.join("\n")}\n</section>`;
}

export function resumeToHtml(data: ResumeData, design: DesignSettings): string {
  const paper = PAPER_OPTIONS[design.paperSize];
  const serif = design.fontFamily === "lora" || design.fontFamily === "georgia" || design.fontFamily === "sourceserif" || design.fontFamily === "fraunces";
  const fontFamily = serif ? "Georgia, 'Times New Roman', serif" : "Arial, Helvetica, sans-serif";
  const name = data.profile.fullName.trim() || "Resume";
  const headline = data.profile.headline.trim();
  const contacts = contactItems(data.profile)
    .map((item) => {
      const label = escapeHtml(item.label ? `${item.label}: ` : "");
      if (item.href && /^(https?:|mailto:|tel:)/i.test(item.href)) {
        return `<a href="${escapeHtml(item.href)}">${label}${escapeHtml(item.value)}</a>`;
      }
      return `<span>${label}${escapeHtml(item.value)}</span>`;
    })
    .join(" · ");

  const sections = orderedVisibleSections(data, { showMetrics: design.showMetrics })
    .map((id) => sectionHtml(id, data, design.showMetrics))
    .filter(Boolean)
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(name)}${headline ? ` — ${escapeHtml(headline)}` : ""}</title>
<style>
  @page { size: ${paper.cssSize}; margin: ${paper.margin}; }
  * { box-sizing: border-box; }
  body {
    margin: 0 auto;
    padding: 32px 24px;
    max-width: ${paper.width}px;
    font-family: ${fontFamily};
    font-size: 11.5pt;
    line-height: 1.5;
    color: #12161f;
    background: #ffffff;
  }
  header { border-bottom: 1.5px solid #12161f; padding-bottom: 12px; margin-bottom: 18px; }
  h1 { margin: 0; font-size: 24pt; line-height: 1.1; letter-spacing: -0.01em; }
  .headline { margin: 4px 0 0; font-size: 12pt; color: #0e7490; }
  .contact { margin: 8px 0 0; font-size: 9.5pt; color: #3b4352; }
  .contact span + span::before, .contact a + span::before, .contact span + a::before, .contact a + a::before { content: " · "; color: #5d6677; }
  .contact a { color: #12161f; text-decoration: none; }
  section { margin-top: 16px; }
  h2 { margin: 0 0 8px; padding-bottom: 4px; border-bottom: 1px solid #12161f; font-size: 10.5pt; letter-spacing: 0.12em; text-transform: uppercase; }
  h3 { margin: 0; font-size: 11.5pt; }
  .entry { margin-top: 10px; }
  .entry:first-of-type { margin-top: 0; }
  .dates { margin: 1px 0 0; font-size: 9.5pt; color: #5d6677; }
  p { margin: 6px 0 0; }
  ul { margin: 6px 0 0; padding-left: 18px; }
  li { margin-top: 3px; }
  @media print {
    body { padding: 0; max-width: none; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
<header>
<h1>${escapeHtml(name)}</h1>
${headline ? `<p class="headline">${escapeHtml(headline)}</p>` : ""}
${contacts ? `<p class="contact">${contacts}</p>` : ""}
</header>
${sections}
</body>
</html>
`;
}
