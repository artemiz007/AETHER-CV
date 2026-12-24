import type {
  AnalyzerIssue,
  AtsReport,
  CategoryScore,
  LevelBand,
  ResumeData,
  SectionId,
} from "@/types/resume";
import {
  countWords,
  getAllBullets,
  splitSentences,
  visibleExperience,
  type BulletRef,
} from "./resumeDisplay";
import { clamp } from "./utils";

const ACTION_VERBS = new Set(
  `accelerated achieved administered advised analyzed architected audited authored automated
  balanced benchmarked built budgeted centralized championed coached collaborated commissioned
  communicated compared compiled completed composed condensed conducted consolidated constructed
  contributed
  converted coordinated created cut debugged defined delivered deployed designed developed devised
  diagnosed directed discovered doubled drove earned educated eliminated enabled engineered enhanced
  established estimated evaluated examined exceeded executed expanded expedited facilitated
  forecasted founded generated grew guided halved headed hired identified implemented improved
  increased influenced initiated innovated installed instituted integrated introduced invented
  investigated launched led leveraged maintained managed mapped maximized mentored migrated
  minimized modernized monitored negotiated optimized orchestrated organized overhauled owned
  partnered pioneered planned prevented prioritized processed produced programmed promoted proposed
  prototyped published rebuilt recaptured recommended reconciled recruited reduced refactored
  reorganized repaired replaced researched resolved restructured revamped reviewed saved scaled
  scoped secured shaped shipped simplified secured sourced spearheaded standardized steered
  streamlined strengthened supported surfaced surpassed sustained synthesized tested tracked
  trained transformed translated tripled troubleshot uncovered unified upgraded validated
  verified won wrote`
    .split(/\s+/)
    .filter(Boolean),
);

const WEAK_OPENERS: Array<{ pattern: string; label: string }> = [
  { pattern: "responsible for", label: "Responsible for" },
  { pattern: "worked on", label: "Worked on" },
  { pattern: "helped ", label: "Helped" },
  { pattern: "assisted ", label: "Assisted" },
  { pattern: "participated in", label: "Participated in" },
  { pattern: "involved in", label: "Involved in" },
  { pattern: "duties included", label: "Duties included" },
  { pattern: "tasked with", label: "Tasked with" },
  { pattern: "gave support", label: "Gave support" },
  { pattern: "in charge of", label: "In charge of" },
];

// Concrete verb used when a weak opener is auto-fixed from the Priority fixes list.
const WEAK_OPENER_FIXES: Record<string, string> = {
  "responsible for": "Owned",
  "worked on": "Delivered",
  "helped ": "Supported",
  "assisted ": "Supported",
  "participated in": "Collaborated on",
  "involved in": "Contributed to",
  "duties included": "Managed",
  "tasked with": "Executed",
  "gave support": "Supported",
  "in charge of": "Led",
};

const QUANTIFIED_RE =
  /(?:[$€£]\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:%|x|k\b|m\b|b\b|ms\b|s\b|hrs?\b|hours?\b|days?\b|weeks?\b|months?\b|markets?\b|customers?\b|users?\b|accounts?\b|transactions?\b|engineers?\b|releases?\b|minutes?\b|defects?\b|clients?\b|teams?\b|squads?\b)|(?:\b(?:zero|double|triple|half|halved|doubled|tripled)\b))/i;

const TOKEN_RE = /(?:\.(?=[a-z])|[a-z0-9])[a-z0-9+#./-]*/gi;

const SHORT_ALLOWED = new Set([
  "go",
  "c++",
  "c#",
  "sql",
  "aws",
  "gcp",
  "api",
  "ui",
  "ux",
  "ml",
  "ai",
  "qa",
  "js",
  "ts",
  "k8s",
  "css",
  "git",
  "php",
]);

const STOP_WORDS = new Set(
  `a about above across after again against all also am an and any are aren't as at be because
  been before being below between both but by can cannot could couldn't did didn't do does doesn't
  doing don't down during each few for from further had hadn't has hasn't have haven't having he
  he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in
  into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once
  only or other ought our ours ourselves out over own same shan't she she'd she'll she's should
  shouldn't so some such than that that's the their theirs them themselves then there there's
  these they they'd they'll they're they've this those through to too under until up very was
  wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while
  who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours
  yourself yourselves will can just get got make making take taking use using used new role roles
  work working works job jobs candidate candidates ideal looking join team teams you'll you're
  our we're well plus preferred required requirements requirement responsibilities responsibility
  qualifications qualified successful strong excellent proven track record ability able years year
  experience experiences including include includes etc via per within across toward towards
  based upon around among along already also within without something someone everything
  something high highly deep deeply great good best better equal opportunity employer diversity
  inclusive benefits compensation salary range please apply application applicants position
  company companies business businesses customers customer user users people person someone
  partner partners partnering partner with own owning build building ship shipping turn turning
  help helping support supporting ensure ensuring drive driving deliver delivering define defining
  lead leading collaborate collaborating communicate communicating develop developing create
  creating design designing maintain maintaining improve improving grow growing scale scaling
  contribute contributing focus focused looking seeking hire hiring offer offers offered
  about who what when where why how our their your you we us this that these those it its as at
  by for from in into of on onto or over than to up with within will would can could should may
  might must do does did have has had be been being is are was were not no yes and or but if then
  so such more most less least very much many few own same other another each every both all any
  some one two three first second next new latest modern complex clear simple reliable scalable
  secure accessible quality world class mission vision culture values impact difference
  opportunity opportunities career growth learning development success successful outcomes
  results solutions problems tools technologies technology products product services service
  platforms platform systems system applications application software web mobile cloud data
  technical engineering engineer engineers senior staff principal junior mid level years'
  `.split(/\s+/).filter(Boolean),
);

const CONTACT_FIELDS: Array<{
  key: "email" | "phone" | "location" | "website" | "linkedin";
  label: string;
  weight: number;
  severity: "high" | "medium" | "low";
}> = [
  { key: "email", label: "email", weight: 0.28, severity: "high" },
  { key: "phone", label: "phone number", weight: 0.18, severity: "medium" },
  { key: "location", label: "location", weight: 0.14, severity: "low" },
  { key: "linkedin", label: "LinkedIn URL", weight: 0.18, severity: "low" },
  { key: "website", label: "portfolio or website", weight: 0.22, severity: "low" },
];

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function firstWord(text: string): string {
  const match = /[A-Za-z][A-Za-z'-]*/.exec(text);
  return match ? match[0].toLowerCase() : "";
}

function findWeakOpener(text: string): string | null {
  const lower = text.trim().toLowerCase();
  for (const opener of WEAK_OPENERS) {
    if (lower.startsWith(opener.pattern)) return opener.label;
  }
  return null;
}

export function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(TOKEN_RE) ?? [];
  return matches
    .map((token) => token.replace(/^[./-]+/, "").replace(/[./-]+$/, ""))
    .filter((token) => token.length > 0);
}

function isShortAllowed(token: string): boolean {
  return SHORT_ALLOWED.has(token);
}

function isKeywordCandidate(token: string): boolean {
  if (token.length < 2) return false;
  if (/^\d+$/.test(token)) return false;
  if (STOP_WORDS.has(token)) return false;
  if (token.length < 3 && !isShortAllowed(token)) return false;
  return /[a-z]/.test(token);
}

function tokenSetHasKeyword(tokens: Set<string>, keyword: string): boolean {
  if (tokens.has(keyword)) return true;
  if (keyword.endsWith("s") && tokens.has(keyword.slice(0, -1))) return true;
  if (!keyword.endsWith("s") && tokens.has(`${keyword}s`)) return true;
  return false;
}

/** True when `text` contains `keyword` as a whole word (simple plural allowed). */
export function textHasKeyword(text: string, keyword: string): boolean {
  return tokenSetHasKeyword(new Set(tokenize(text)), keyword);
}

export function extractKeywords(jd: string, limit = 18): string[] {
  const counts = new Map<string, number>();
  for (const token of tokenize(jd)) {
    if (!isKeywordCandidate(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const aBonus = isShortAllowed(a[0]) ? 1 : 0;
      const bBonus = isShortAllowed(b[0]) ? 1 : 0;
      if (aBonus !== bBonus) return bBonus - aBonus;
      if (b[0].length !== a[0].length) return b[0].length - a[0].length;
      return a[0].localeCompare(b[0]);
    })
    .slice(0, limit)
    .map(([token]) => token);
}

function buildCorpus(data: ResumeData): string {
  const p = data.profile;
  const parts: string[] = [
    p.headline,
    p.summary,
    ...visibleExperience(data).flatMap((exp) => [
      exp.role,
      exp.company,
      ...exp.bullets.map((bullet) => bullet.text),
    ]),
    ...data.education.flatMap((edu) => [edu.degree, edu.school, edu.details]),
    ...data.skills.map((skill) => skill.name),
    ...data.projects.flatMap((project) => [
      project.name,
      project.stack,
      project.description,
    ]),
    ...data.metrics.flatMap((metric) => [metric.label, metric.detail]),
  ];
  return parts.join(" ");
}

function parseKeywords(
  data: ResumeData,
  targetJD: string,
): {
  matched: string[];
  missing: string[];
  coverage: number;
  hasJD: boolean;
} {
  const jd = targetJD.trim();
  const keywords = extractKeywords(jd);
  const hasJD = jd.length >= 30 && keywords.length > 0;
  if (!hasJD) {
    return { matched: [], missing: [], coverage: 0, hasJD: false };
  }
  const corpusTokens = new Set(tokenize(buildCorpus(data)));
  const hasToken = (keyword: string): boolean => tokenSetHasKeyword(corpusTokens, keyword);
  const matched = keywords.filter(hasToken);
  const missing = keywords.filter((keyword) => !hasToken(keyword));
  return {
    matched,
    missing,
    coverage: keywords.length ? matched.length / keywords.length : 0,
    hasJD: true,
  };
}

function computeReadability(
  data: ResumeData,
  bullets: BulletRef[],
): { score: number; band: "Easy" | "Clear" | "Dense"; note: string } {
  const summary = data.profile.summary.trim();
  const summarySentences = splitSentences(summary);
  const bulletWordCounts = bullets.map((bullet) => countWords(bullet.text));
  const bulletAvg = bulletWordCounts.length
    ? bulletWordCounts.reduce((sum, value) => sum + value, 0) / bulletWordCounts.length
    : 0;
  const sentenceLengths = [
    ...bulletWordCounts,
    ...summarySentences.map((sentence) => countWords(sentence)),
  ];
  const longRatio = sentenceLengths.length
    ? sentenceLengths.filter((length) => length > 32).length / sentenceLengths.length
    : 0;
  const longBullets = bulletWordCounts.filter((count) => count > 32).length;
  const veryLongBullets = bulletWordCounts.filter((count) => count > 40).length;
  const summaryWords = countWords(summary);

  let score = 96;
  score -= longRatio * 34;
  score -= veryLongBullets * 4;
  score -= Math.max(0, bulletAvg - 22) * 1.5;
  score -= Math.max(0, 11 - bulletAvg) * 0.9;
  if (summaryWords > 110) score -= 6;
  if (bullets.length === 0) score -= 18;
  if (summaryWords === 0) score -= 3;
  if (bullets.length > 0 && bulletAvg >= 13 && bulletAvg <= 26) score += 2;
  score = Math.round(clamp(score, 0, 99));

  const band = score >= 85 ? "Easy" : score >= 68 ? "Clear" : "Dense";
  let note = "Bullets are short enough to scan in one pass.";
  if (bullets.length === 0) {
    note = "Add experience bullets to measure scannability.";
  } else if (band === "Dense") {
    note = "Long bullets are slowing the scan. Aim for 14–26 words each.";
  } else if (band === "Clear") {
    note = `${longBullets} ${longBullets === 1 ? "bullet runs" : "bullets run"} past 32 words. Trim for a faster scan.`;
  } else if (bulletAvg > 26) {
    note = "Readable, though a few bullets could be tighter.";
  }
  return { score, band, note };
}

function bandForScore(score: number): LevelBand {
  if (score >= 85) return "Elite";
  if (score >= 70) return "Strong";
  if (score >= 50) return "Developing";
  return "Entry";
}

const SEVERITY_ORDER: Record<AnalyzerIssue["severity"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function analyzeResume(data: ResumeData, targetJD = ""): AtsReport {
  const bullets = getAllBullets(data).filter((bullet) => bullet.text.trim().length > 0);
  const issues: AnalyzerIssue[] = [];
  const skillCount = data.skills.length;

  /* Quantified outcomes */
  const quantified = bullets.filter((bullet) => QUANTIFIED_RE.test(bullet.text));
  const metricScore = bullets.length
    ? Math.round((quantified.length / bullets.length) * 100)
    : 0;

  for (const bullet of bullets) {
    if (QUANTIFIED_RE.test(bullet.text)) continue;
    issues.push({
      id: `metric-${bullet.bulletId}`,
      severity: "medium",
      category: "Metrics",
      message: `Add a measurable result to “${shorten(bullet.text)}” at ${bullet.company || "this role"}.`,
      target: {
        section: "experience",
        itemId: bullet.experienceId,
        bulletId: bullet.bulletId,
      },
    });
  }

  /* Action verbs */
  let verbFirst = 0;
  let verbAnywhere = 0;
  let weakCount = 0;
  for (const bullet of bullets) {
    const weakOpener = findWeakOpener(bullet.text);
    const opener = firstWord(bullet.text);
    const firstIsVerb = ACTION_VERBS.has(opener);
    if (firstIsVerb) verbFirst += 1;
    if (hasActionVerb(bullet.text)) verbAnywhere += 1;

    if (weakOpener) {
      weakCount += 1;
      const openerKey = WEAK_OPENERS.find((entry) => entry.label === weakOpener)?.pattern ?? "";
      const replacement = WEAK_OPENER_FIXES[openerKey];
      issues.push({
        id: `weak-${bullet.bulletId}`,
        severity: "high",
        category: "Action verbs",
        message: `Replace “${weakOpener}” with a concrete verb such as ${replacement ?? "Led, Built, or Improved"}.`,
        target: {
          section: "experience",
          itemId: bullet.experienceId,
          bulletId: bullet.bulletId,
        },
        fix:
          replacement && openerKey
            ? {
                kind: "replace-opener",
                experienceId: bullet.experienceId,
                bulletId: bullet.bulletId,
                opener: openerKey,
                replacement,
              }
            : undefined,
      });
    } else if (!firstIsVerb) {
      weakCount += 0.5;
      issues.push({
        id: `verb-${bullet.bulletId}`,
        severity: "medium",
        category: "Action verbs",
        message: `Open “${shorten(bullet.text)}” with a strong action verb.`,
        target: {
          section: "experience",
          itemId: bullet.experienceId,
          bulletId: bullet.bulletId,
        },
      });
    }
  }
  const verbScore = bullets.length
    ? Math.round(
        clamp(
          (verbFirst / bullets.length) * 0.72 +
            (verbAnywhere / bullets.length) * 0.28 -
            (weakCount / bullets.length) * 0.22,
          0,
          1,
        ) * 100,
      )
    : 0;

  if (bullets.length === 0) {
    issues.push({
      id: "no-bullets",
      severity: "high",
      category: "Experience",
      message: "Add at least one experience bullet with an action verb and a measurable outcome.",
      target: { section: "experience" },
    });
  }

  /* Contact completeness */
  let contactScore = 0;
  let contactPresent = 0;
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.profile.email.trim());
  const profileLinks = (data.profile.profiles ?? [])
    .map((link) => link.url.trim())
    .filter((url) => url.length > 0);
  for (const field of CONTACT_FIELDS) {
    const rawValue = data.profile[field.key].trim();
    let present = rawValue.length > 0;
    if (field.key === "email" && !emailValid) present = false;
    // Extra profile links also satisfy the LinkedIn and portfolio checks.
    if (field.key === "website" && profileLinks.length > 0) present = true;
    if (field.key === "linkedin" && profileLinks.some((url) => /linkedin\.com/i.test(url))) present = true;
    if (present) {
      contactScore += field.weight;
      contactPresent += 1;
    } else {
      issues.push({
        id: `contact-${field.key}`,
        severity: field.severity,
        category: "Contact",
        message:
          field.key === "email" && rawValue.length > 0
            ? "That email address looks incomplete. Use a name@domain.com format."
            : `Add your ${field.label} so recruiters and ATS parsers can identify and reach you.`,
        target: { section: "summary" },
      });
    }
  }
  contactScore = Math.round(contactScore * 100);

  /* Keyword overlap */
  const keywords = parseKeywords(data, targetJD);
  let keywordScore: number;
  let keywordDetail: string;
  if (keywords.hasJD) {
    keywordScore = Math.round(keywords.coverage * 100);
    keywordDetail = `${keywords.matched.length} of ${keywords.matched.length + keywords.missing.length} priority keywords found`;
    if (keywordScore < 60) {
      keywordDetail += " — mirror more language from the target role";
    }
    for (const keyword of keywords.missing.slice(0, 5)) {
      issues.push({
        id: `keyword-${keyword}`,
        severity: "low",
        category: "Keywords",
        message: `“${keyword}” appears in the target role but not in your resume. Add it only where it is genuinely true.`,
        fix: { kind: "add-skill", skill: keyword },
      });
    }
  } else {
    keywordScore = 60;
    keywordDetail = "Paste a target role to unlock keyword overlap scoring";
  }

  /* Clarity */
  const clarityChecks: number[] = [];
  for (const bullet of bullets) {
    const count = countWords(bullet.text);
    let value: number;
    if (count >= 14 && count <= 26) value = 1;
    else if (count < 14) value = 0.45 + (count / 14) * 0.55;
    else value = clamp(1 - (count - 26) / 24, 0.15, 1);
    clarityChecks.push(value);

    if (count > 32) {
      issues.push({
        id: `long-${bullet.bulletId}`,
        severity: count > 40 ? "high" : "medium",
        category: "Clarity",
        message: `This ${bullet.company || "role"} bullet is ${count} words. Trim it to 26 or fewer so the result lands.`,
        target: {
          section: "experience",
          itemId: bullet.experienceId,
          bulletId: bullet.bulletId,
        },
      });
    }
  }
  const bulletClarity = clarityChecks.length
    ? clarityChecks.reduce((sum, value) => sum + value, 0) / clarityChecks.length
    : 0;
  const summaryWords = countWords(data.profile.summary);
  let summaryClarity = 1;
  if (summaryWords === 0) summaryClarity = 0;
  else if (summaryWords < 25) summaryClarity = 0.55;
  else if (summaryWords > 120) summaryClarity = 0.45;

  if (summaryWords === 0) {
    issues.push({
      id: "summary-empty",
      severity: "medium",
      category: "Clarity",
      message: "Write a 2–4 sentence profile summary that names your focus and strongest proof.",
      target: { section: "summary" },
    });
  } else if (summaryWords < 25) {
    issues.push({
      id: "summary-short",
      severity: "low",
      category: "Clarity",
      message: "Your summary is quite short. Add one line of evidence, such as years of focus or a signature result.",
      target: { section: "summary" },
    });
  } else if (summaryWords > 120) {
    issues.push({
      id: "summary-long",
      severity: "medium",
      category: "Clarity",
      message: "Your summary runs past 120 words. Keep the two or three ideas a recruiter should remember.",
      target: { section: "summary" },
    });
  }

  const clarityScore = bullets.length
    ? Math.round(clamp(bulletClarity * 0.85 + summaryClarity * 0.15, 0, 1) * 100)
    : Math.round(summaryClarity * 35);

  if (skillCount === 0) {
    issues.push({
      id: "skills-empty",
      severity: "medium",
      category: "Skills",
      message: "Add skills grouped by Languages, Frameworks, Infrastructure, Data, Product, or Design.",
      target: { section: "skills" },
    });
  }
  if (data.metrics.length === 0) {
    issues.push({
      id: "metrics-empty",
      severity: "low",
      category: "Metrics",
      message: "Add two to four impact metrics so your strongest numbers appear above the fold.",
      target: { section: "metrics" },
    });
  }

  /* Weighted overall score */
  const weights = keywords.hasJD
    ? { metrics: 0.24, verbs: 0.2, contact: 0.14, keywords: 0.19, clarity: 0.23 }
    : { metrics: 0.28, verbs: 0.24, contact: 0.18, keywords: 0.06, clarity: 0.24 };
  const overall = Math.round(
    metricScore * weights.metrics +
      verbScore * weights.verbs +
      contactScore * weights.contact +
      keywordScore * weights.keywords +
      clarityScore * weights.clarity,
  );

  const readability = computeReadability(data, bullets);

  const categories: CategoryScore[] = [
    {
      id: "metrics",
      label: "Quantified impact",
      score: metricScore,
      detail: bullets.length
        ? `${quantified.length} of ${bullets.length} bullets include a number`
        : "No experience bullets yet",
    },
    {
      id: "verbs",
      label: "Action verbs",
      score: verbScore,
      detail: bullets.length
        ? `${verbFirst} of ${bullets.length} bullets open with an action verb`
        : "No experience bullets yet",
    },
    {
      id: "contact",
      label: "Contact signal",
      score: contactScore,
      detail: `${contactPresent} of ${CONTACT_FIELDS.length} contact details present`,
    },
    {
      id: "keywords",
      label: "Keyword overlap",
      score: keywordScore,
      detail: keywordDetail,
    },
    {
      id: "clarity",
      label: "Clarity & scan",
      score: clarityScore,
      detail: bullets.length
        ? `${Math.round(
            bullets.reduce((sum, bullet) => sum + countWords(bullet.text), 0) / bullets.length,
          )} words per bullet on average`
        : "Add bullets to score scannability",
    },
  ];

  const sortedIssues = issues
    .map((issue, index) => ({ issue, index }))
    .sort((a, b) => {
      const delta = SEVERITY_ORDER[a.issue.severity] - SEVERITY_ORDER[b.issue.severity];
      return delta !== 0 ? delta : a.index - b.index;
    })
    .map(({ issue }) => issue);

  return {
    overall,
    band: bandForScore(overall),
    readability: readability.score,
    readabilityBand: readability.band,
    readabilityNote: readability.note,
    categories,
    issues: sortedIssues,
    matchedKeywords: keywords.matched,
    missingKeywords: keywords.missing,
    keywordCoverage: Math.round(keywords.coverage * 100),
    hasJobDescription: keywords.hasJD,
  };
}

function hasActionVerb(text: string): boolean {
  const matches = text.toLowerCase().match(/[a-z][a-z'-]*/g) ?? [];
  return matches.some((token) => ACTION_VERBS.has(token));
}

function shorten(text: string, max = 58): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export interface BulletSignals {
  words: number;
  hasMetric: boolean;
  opensWithVerb: boolean;
  weakOpener: string | null;
}

/** Lightweight per-bullet checks used by editor hints and live previews. */
export function getBulletSignals(text: string): BulletSignals {
  const trimmed = text.trim();
  return {
    words: countWords(trimmed),
    hasMetric: QUANTIFIED_RE.test(trimmed),
    opensWithVerb: ACTION_VERBS.has(firstWord(trimmed)),
    weakOpener: findWeakOpener(trimmed),
  };
}

/** Counts every word that appears in the resume document itself. */
export function resumeWordCount(data: ResumeData): number {
  return countWords(buildCorpus(data));
}

export const atsTargetSection: Record<string, SectionId> = {
  Metrics: "experience",
  "Action verbs": "experience",
  Contact: "summary",
  Keywords: "skills",
  Clarity: "experience",
  Experience: "experience",
  Skills: "skills",
};
