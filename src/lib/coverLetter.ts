/**
 * Cover letter helpers. `buildLocalCoverLetter` writes a short, honest draft
 * from the resume data and the target job description using fixed templates —
 * no network, no invented facts. The visitor edits it before export.
 */
import { analyzeResume } from "./atsAnalyzer";
import {
  contactItems,
  displayName,
  splitSentences,
  visibleExperience,
} from "./resumeDisplay";
import type { CoverLetterTone, ResumeData } from "@/types/resume";

export const COVER_LETTER_TONES: Array<{ id: CoverLetterTone; label: string; hint: string }> = [
  { id: "professional", label: "Professional", hint: "Measured and clear" },
  { id: "warm", label: "Warm", hint: "Friendly and personal" },
  { id: "direct", label: "Direct", hint: "Short and to the point" },
];

function cleanTitle(value: string): string {
  return value
    .replace(/\((?:sample\s+)?target role\)/gi, "")
    .replace(/\s+[-–—|]\s+.*$/, (match) => (/engineer|developer|manager|designer|analyst|lead|scientist|architect/i.test(match) ? match : ""))
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s\-–—|:]+|[\s\-–—|:]+$/g, "")
    .trim();
}

function roleTitleFromJD(targetJD: string): string {
  const firstLine = targetJD
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine || firstLine.length > 120) return "the advertised role";
  const title = cleanTitle(firstLine);
  return title.length >= 3 ? `the ${title} role` : "the advertised role";
}

function todayLabel(): string {
  try {
    return new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return "";
  }
}

function sentence(text: string): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return "";
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function lowerFirst(text: string): string {
  if (/^[A-Z]{2,}/.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function strongestBullet(data: ResumeData): { role: string; company: string; text: string } | null {
  for (const exp of visibleExperience(data)) {
    const bullets = exp.bullets.map((bullet) => bullet.text.trim()).filter(Boolean);
    const quantified = bullets.find((text) => /\d/.test(text));
    const pick = quantified ?? bullets[0];
    if (pick) return { role: exp.role.trim() || "my current role", company: exp.company.trim(), text: pick.replace(/[.!?]+$/, "") };
  }
  return null;
}

/** Short, editable cover letter draft built from resume data and the target job. */
export function buildLocalCoverLetter(data: ResumeData, targetJD: string, tone: CoverLetterTone): string {
  const profile = data.profile;
  const name = displayName(profile);
  const contacts = contactItems(profile)
    .filter((item) => item.key === "email" || item.key === "phone" || item.key === "location")
    .map((item) => item.value);
  const roleTitle = roleTitleFromJD(targetJD);
  const report = analyzeResume(data, targetJD);
  const topKeywords = report.matchedKeywords.slice(0, 4);
  const summaryFirst = splitSentences(profile.summary.trim())[0] ?? "";
  const topRole = visibleExperience(data)[0];
  const bullet = strongestBullet(data);
  const metrics = data.metrics.slice(0, 2);
  const skills = data.skills.slice(0, 6).map((skill) => skill.name);

  const opening: Record<CoverLetterTone, string> = {
    professional: `I am writing to apply for ${roleTitle}.`,
    warm: `I am excited to apply for ${roleTitle}.`,
    direct: `I am applying for ${roleTitle}.`,
  };
  const experienceLine = topRole
    ? `Today I work as ${topRole.role.trim() || "an engineer"} at ${topRole.company.trim() || "my company"}${topRole.current ? "" : ""}.`
    : "";
  const proofLine = bullet
    ? ` ${sentence(`${topRole ? `At ${topRole.company.trim() || "my current company"}, I ` : "I "}${lowerFirst(bullet.text)}`)}`
    : summaryFirst
      ? ` ${sentence(summaryFirst)}`
      : "";
  const metricLine = metrics.length
    ? ` Some numbers I am proud of: ${metrics
        .map((metric) => `${metric.value.trim()} ${lowerFirst(metric.label.trim())}`)
        .filter((entry) => entry.trim().length > 1)
        .join(", and ")}.`
    : "";
  const keywordLine = report.hasJobDescription && topKeywords.length
    ? `Your description highlights ${topKeywords.slice(0, 3).join(", ")}${
        topKeywords[3] ? `, and ${topKeywords[3]}` : ""
      }. That matches how I work${skills.length ? ` with ${skills.join(", ")}` : ""}.`
    : skills.length
      ? `My toolkit includes ${skills.join(", ")}.`
      : "";

  const closingLine: Record<CoverLetterTone, string> = {
    professional:
      "I would welcome the chance to discuss how my experience fits your team. Thank you for your time and consideration.",
    warm: "I would love to talk about how I can help your team, and I am happy to share more detail on any project. Thank you for reading.",
    direct: "I would be glad to discuss the role and share examples of my work. Thank you for your time.",
  };
  const signOff: Record<CoverLetterTone, string> = {
    professional: "Sincerely,",
    warm: "Warm regards,",
    direct: "Best regards,",
  };

  const paragraphs: string[] = [];
  paragraphs.push([opening[tone], experienceLine, proofLine, metricLine].filter(Boolean).join(" ").replace(/\s+/g, " ").trim());
  if (summaryFirst && bullet) paragraphs.push(sentence(summaryFirst));
  if (keywordLine) paragraphs.push(sentence(keywordLine));
  paragraphs.push(closingLine[tone]);

  const lines: string[] = [];
  lines.push(name);
  if (profile.headline.trim()) lines.push(profile.headline.trim());
  if (contacts.length) lines.push(contacts.join(" · "));
  lines.push("");
  lines.push(todayLabel());
  lines.push("");
  lines.push("Dear Hiring Manager,");
  lines.push("");
  for (const paragraph of paragraphs.filter(Boolean)) {
    lines.push(paragraph);
    lines.push("");
  }
  lines.push(signOff[tone]);
  lines.push(name);
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

export function coverLetterWordCount(letter: string): number {
  return letter.trim() ? letter.trim().split(/\s+/).length : 0;
}
