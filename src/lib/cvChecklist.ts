/**
 * "Perfect CV" checklist — a small, deterministic set of quality checks that
 * turns the ATS score into concrete, finishable to-dos. Every check returns
 * whether it passes plus a one-line hint shown only while it is failing.
 */
import type { AtsReport, DesignSettings, ResumeData } from "@/types/resume";
import { countWords, splitSentences } from "./resumeDisplay";

export interface PerfectCheck {
  id: string;
  title: string;
  hint: string;
  passed: boolean;
}

const DIGIT_RE = /\d/;

/** Repeated adjacent words such as "the the" or "team team". */
const REPEATED_WORD_RE = /\b([A-Za-z][A-Za-z'-]{1,})\s+\1\b/gi;

/** Passive voice: a form of "to be" followed by a past participle. */
const PASSIVE_RE =
  /\b(?:was|were|is|are|been|being|be)\s+(?:\w+ly\s+)?(?:[a-z]+ed|done|made|built|written|driven|led|managed|run|held|sent|given|taken|shown|known|found|won|grown|drawn|seen|set|put|cut|paid|sold|told|chosen|broken|spoken|brought|bought|caught|taught|thought|kept|left|felt|meant|met)\b/i;

const LONG_BULLET_WORDS = 32;

function repeatedWordsIn(text: string): string[] {
  const found: string[] = [];
  REPEATED_WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = REPEATED_WORD_RE.exec(text)) !== null) {
    const word = match[1].toLowerCase();
    found.push(`${match[1]} ${match[1]}`.trim());
    void word;
  }
  return found;
}

function hasContactDetails(data: ResumeData): boolean {
  const { email, phone, location } = data.profile;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && phone.trim().length >= 6 && location.trim().length >= 2;
}

export function buildPerfectChecks(
  data: ResumeData,
  report: AtsReport,
  design: Pick<DesignSettings, "showMetrics">,
): PerfectCheck[] {
  const checks: PerfectCheck[] = [];

  const contactOk = hasContactDetails(data);
  checks.push({
    id: "contact",
    title: "Reachable contact details",
    hint: "Add a valid email, a phone number, and a city in Identity.",
    passed: contactOk,
  });

  const headline = data.profile.headline.trim();
  checks.push({
    id: "headline",
    title: "Clear target headline",
    hint: "Add a headline such as “Senior Product Engineer · Payments” under your name.",
    passed: headline.length >= 6,
  });

  const summaryWords = countWords(data.profile.summary);
  checks.push({
    id: "summary",
    title: "Focused profile summary (40–90 words)",
    hint:
      summaryWords === 0
        ? "Write a 40–90 word summary that states your focus, years of experience, and strongest proof."
        : summaryWords < 40
          ? `Your summary is ${summaryWords} words — expand it to at least 40.`
          : summaryWords > 90
            ? `Your summary is ${summaryWords} words — trim it to 90 or fewer so recruiters finish it.`
            : "",
    passed: summaryWords >= 40 && summaryWords <= 90,
  });

  const roles = data.experience;
  const rolesComplete =
    roles.length > 0 && roles.every((item) => item.role.trim().length > 0 && item.company.trim().length > 0);
  checks.push({
    id: "roles",
    title: "Every role names a title and company",
    hint:
      roles.length === 0
        ? "Add at least one role in Experience."
        : "Fill in the role title and company for every experience entry.",
    passed: rolesComplete,
  });

  const filledBullets = roles.flatMap((item) => item.bullets.filter((bullet) => bullet.text.trim().length > 0));
  const bulletsPerRoleOk = roles.length > 0 && roles.every((item) => item.bullets.filter((b) => b.text.trim()).length >= 2);
  checks.push({
    id: "bullets",
    title: "Two or more bullets per role",
    hint: "Give every role at least two outcome-focused bullet points.",
    passed: bulletsPerRoleOk,
  });

  const quantified = filledBullets.filter((bullet) => DIGIT_RE.test(bullet.text));
  const quantifiedOk = filledBullets.length > 0 && quantified.length / filledBullets.length >= 0.6;
  checks.push({
    id: "quantified",
    title: "Most bullets are quantified",
    hint:
      filledBullets.length === 0
        ? "Add bullets with numbers — %, $, time saved, or scale."
        : `${quantified.length} of ${filledBullets.length} bullets have a number. Aim for at least 60%.`,
    passed: quantifiedOk,
  });

  /* Tone hints: repeated words, passive voice, long sentences */
  const prosePieces = [data.profile.summary, ...filledBullets.map((bullet) => bullet.text)];
  const repeated = prosePieces.flatMap((text) => repeatedWordsIn(text));
  checks.push({
    id: "repeats",
    title: "No repeated words",
    hint:
      repeated.length === 0
        ? ""
        : `Fix repeated words such as “${repeated.slice(0, 3).join("”, “")}” in the summary or bullet text.`,
    passed: repeated.length === 0,
  });

  const passiveBullets = filledBullets.filter((bullet) => PASSIVE_RE.test(bullet.text));
  const passiveOk = passiveBullets.length <= 1 || passiveBullets.length / Math.max(1, filledBullets.length) < 0.2;
  checks.push({
    id: "passive",
    title: "Active voice in bullets",
    hint:
      passiveBullets.length === 0
        ? ""
        : `${passiveBullets.length} of ${filledBullets.length} bullets use passive voice (“was …, were …”). Lead with the action: “Led a team…” instead of “Was responsible for…”.`,
    passed: passiveOk,
  });

  const longBullets = filledBullets.filter((bullet) => countWords(bullet.text) > LONG_BULLET_WORDS);
  const longSummarySentences = splitSentences(data.profile.summary).filter(
    (sentence) => countWords(sentence) > LONG_BULLET_WORDS,
  );
  const longTotal = longBullets.length + longSummarySentences.length;
  checks.push({
    id: "long-sentences",
    title: `Short sentences (${LONG_BULLET_WORDS} words or fewer)`,
    hint:
      longTotal === 0
        ? ""
        : `${longTotal} ${longTotal === 1 ? "sentence runs" : "sentences run"} past ${LONG_BULLET_WORDS} words${longBullets[0] ? ` — for example “${longBullets[0].text.trim().slice(0, 48)}…” (${countWords(longBullets[0].text)} words)` : ""}. Trim each to one clear idea.`,
    passed: longTotal === 0,
  });

  const categories = new Set(data.skills.map((skill) => skill.category));
  checks.push({
    id: "skills",
    title: "Grouped, specific skill set",
    hint: "List at least 8 skills across two or more categories.",
    passed: data.skills.length >= 8 && categories.size >= 2,
  });

  const metricsOk =
    !design.showMetrics ||
    (data.metrics.length >= 2 && data.metrics.every((metric) => metric.value.trim() && metric.label.trim()));
  checks.push({
    id: "metrics",
    title: "Headline metrics are filled in",
    hint: "Add two to four metrics with a value and label, or hide the impact band in Layout & theme.",
    passed: metricsOk,
  });

  const datedRoles = roles.every((item) => item.startDate && (item.current || item.endDate));
  const datedEducation = data.education.every((item) => item.startDate && item.endDate);
  const educationOk =
    data.education.length > 0 &&
    data.education.every((item) => item.degree.trim().length > 0 && item.school.trim().length > 0);
  checks.push({
    id: "dates",
    title: "Dates and education are complete",
    hint:
      data.education.length === 0
        ? "Add your education with degree, school, and dates."
        : "Give every role a start and end date (or mark it current) and every degree a start and end date.",
    passed: datedRoles && datedEducation && educationOk,
  });

  checks.push({
    id: "ats",
    title: "ATS score of 75 or higher",
    hint: `The ATS score is ${report.overall}. Clear the high-priority fixes in the breakdown above.`,
    passed: report.overall >= 75,
  });

  return checks;
}

/** Number of checks passed, plus the total, for compact read-outs. */
export function perfectProgress(checks: PerfectCheck[]): { passed: number; total: number; percent: number } {
  const passed = checks.filter((check) => check.passed).length;
  const total = checks.length;
  return { passed, total, percent: total === 0 ? 100 : Math.round((passed / total) * 100) };
}
