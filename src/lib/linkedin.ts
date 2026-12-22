/**
 * Parser for the PDF that LinkedIn's "Save to PDF" profile export produces.
 * LinkedIn PDFs have their own layout (company, title, date line, bullets;
 * school, degree, date line), so the generic text parser often mixes them up.
 * This parser maps that layout into AETHER data. It is heuristic: the review
 * dialog always opens before anything changes.
 */
import { DEFAULT_SECTION_ORDER, TEXT_LIMITS } from "./design";
import {
  classifySkill,
  extractDateRange,
  ResumeTextError,
  stripBullet,
  type ParsedResume,
} from "./resumeTextParser";
import { makeId } from "./utils";
import type {
  Bullet,
  EducationItem,
  ExperienceItem,
  Profile,
  ResumeData,
  SkillItem,
} from "@/types/resume";

const SECTION_MAP: Record<string, "summary" | "experience" | "education" | "skills" | "ignore"> = {
  summary: "summary",
  about: "summary",
  experience: "experience",
  "work experience": "experience",
  "professional experience": "experience",
  education: "education",
  skills: "skills",
  "top skills": "skills",
  "technical skills": "skills",
  "licenses & certifications": "ignore",
  "licenses and certifications": "ignore",
  certifications: "ignore",
  "honors & awards": "ignore",
  "honors and awards": "ignore",
  honors: "ignore",
  awards: "ignore",
  languages: "ignore",
  publications: "ignore",
  "volunteer experience": "ignore",
  volunteering: "ignore",
  recommendations: "ignore",
  courses: "ignore",
  organizations: "ignore",
  projects: "ignore",
  interests: "ignore",
  "causes & organizations": "ignore",
};

const ROLE_HINT =
  /\b(engineer|developer|programmer|manager|designer|analyst|lead|director|consultant|intern|specialist|scientist|architect|founder|owner|associate|coordinator|administrator|officer|representative|head|president|vp|chief|technician|supervisor|editor|writer|marketer|recruiter|accountant|teacher|professor|researcher|strategist|producer|planner|partner|principal|staff|advisor|executive|assistant|administrator|operations|sales)\b/i;

const SCHOOL_HINT = /\b(university|college|institute|school|academy|polytechnic|conservatory)\b/i;
const DEGREE_HINT = /\b(bachelor|master|associate|doctor|phd|ph\.d|b\.?s\.?|m\.?s\.?|b\.?a\.?|m\.?a\.?|mba|diploma|certificate|degree|major|minor|b\.?eng\.?|m\.?eng\.?)\b/i;
const DURATION_RE = /^(?:[\d.]+\s*(?:yrs?|years?|mos?|months?)\b.*)$/i;

const LIMITS = { experience: 30, bullets: 25, education: 20, skills: 150 } as const;

function clip(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function uniqueId(prefix: string, seen: Set<string>): string {
  let id = makeId(prefix);
  while (seen.has(id)) id = makeId(prefix);
  seen.add(id);
  return id;
}

function normalizeHeading(line: string): string {
  return line.toLowerCase().replace(/&/g, " and ").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** True when extracted text looks like a LinkedIn "Save to PDF" profile (not a generic resume). */
export function isLinkedInResumeText(text: string): boolean {
  const lower = text.toLowerCase();
  if (!/linkedin\.com\/in\//.test(lower)) return false;
  return /(?:^|\n)\s*(experience|education|skills)\s*(?:\n|$)/i.test(text);
}

function cleanLines(input: string): string[] {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => {
      if (!line) return false;
      if (/^page \d+ of \d+$/i.test(line)) return false;
      if (/^\d{1,3}$/.test(line)) return false;
      return true;
    });
}

interface LiHeader {
  profile: Profile;
  warnings: string[];
}

function parseHeader(headerLines: string[]): LiHeader {
  const warnings: string[] = [];
  const joined = headerLines.join(" | ");
  const fullName = clip(headerLines[0] ?? "", TEXT_LIMITS.short);

  const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(joined)?.[0] ?? "";
  const phoneMatch =
    /\+\d[\d\s().-]{7,18}\d/.exec(joined) ??
    /(?:\(\d{3}\)\s?|\b\d{3}[\s.-])\d{3}[\s.-]\d{4}\b/.exec(joined);
  const phone = clip(phoneMatch?.[0] ?? "", TEXT_LIMITS.short);
  const linkedinRaw = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+\/?/i.exec(joined)?.[0] ?? "";
  const linkedin = clip(linkedinRaw.replace(/^https?:\/\//i, "").replace(/\/+$/, ""), TEXT_LIMITS.medium);

  // Website: a URL that is not LinkedIn and does not contain the email address.
  let website = "";
  const urlPattern = /(?:https?:\/\/|www\.)[^\s|,]+|(?:\b[a-z0-9-]+\.(?:dev|com|io|me|net|org|co|ai|app|xyz|tech|design|site|blog)\b(?:\/[^\s|,]*)?)/gi;
  const urlMatches = joined.match(urlPattern) ?? [];
  for (const match of urlMatches) {
    if (/linkedin\.com/i.test(match)) continue;
    if (email && (email.includes(match) || match.includes(email.split("@")[1] ?? "@@@"))) continue;
    website = clip(match.replace(/\/+$/, ""), TEXT_LIMITS.medium);
    break;
  }

  // Remaining header lines (name is first): headline then location.
  const candidates: string[] = [];
  for (const line of headerLines.slice(1)) {
    let rest = line;
    if (email) rest = rest.replace(email, " ");
    if (linkedinRaw) rest = rest.replace(linkedinRaw, " ");
    if (phoneMatch) rest = rest.replace(phoneMatch[0], " ");
    rest = rest
      .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
      .replace(/[|·•]+/g, " ")
      .replace(/\b(?:contact info|contact)\b/gi, " ")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,;:-]+|[\s,;:-]+$/g, "")
      .trim();
    if (!rest || /^[\d\s().+-]+$/.test(rest)) continue;
    if (rest.toLowerCase() === fullName.toLowerCase()) continue;
    candidates.push(rest);
  }

  const headline = clip(candidates[0] ?? "", TEXT_LIMITS.medium);
  const location = clip(candidates[1] ?? "", TEXT_LIMITS.short);
  if (!fullName) warnings.push("A name was not found at the top of the LinkedIn PDF. Enter it in the editor after importing.");

  return {
    profile: {
      fullName,
      headline,
      email: clip(email, TEXT_LIMITS.short),
      phone,
      location,
      website,
      linkedin,
      profiles: [],
      summary: "",
      photo: "",
    },
    warnings,
  };
}

function splitRoleHeader(headerLines: string[]): { role: string; company: string } {
  const clean = headerLines
    .map((line) =>
      line
        .replace(/\s*[·|]\s*(full-time|part-time|contract|freelance|internship|self-employed|seasonal|temporary|apprenticeship)\b.*$/i, "")
        .trim(),
    )
    .filter(Boolean);
  if (clean.length === 0) return { role: "", company: "" };
  if (clean.length === 1) {
    const line = clean[0];
    const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(line);
    if (at) return { role: clip(at[1], TEXT_LIMITS.short), company: clip(at[2], TEXT_LIMITS.short) };
    return { role: clip(line, TEXT_LIMITS.short), company: "" };
  }
  const lastTwo = clean.slice(-2);
  const roleIndex = lastTwo.findIndex((line) => ROLE_HINT.test(line));
  if (roleIndex === 0) return { role: clip(lastTwo[0], TEXT_LIMITS.short), company: clip(lastTwo[1], TEXT_LIMITS.short) };
  if (roleIndex === 1) return { role: clip(lastTwo[1], TEXT_LIMITS.short), company: clip(lastTwo[0], TEXT_LIMITS.short) };
  // Current LinkedIn PDF order: Company, then Job Title.
  return { role: clip(lastTwo[1], TEXT_LIMITS.short), company: clip(lastTwo[0], TEXT_LIMITS.short) };
}

function parseExperience(lines: string[], ids: Set<string>): ExperienceItem[] {
  const dateIndices: number[] = [];
  const rests: string[] = [];
  lines.forEach((line, index) => {
    const parsed = extractDateRange(line);
    if (parsed) {
      dateIndices.push(index);
      rests.push(parsed.rest ?? "");
    }
  });
  if (dateIndices.length === 0) return [];

  const experience: ExperienceItem[] = [];
  for (let k = 0; k < dateIndices.length && experience.length < LIMITS.experience; k += 1) {
    const dateIdx = dateIndices[k];
    const parsed = extractDateRange(lines[dateIdx]);
    if (!parsed) continue;

    let headerStart: number;
    let headerEnd: number;
    if (k === 0) {
      headerStart = Math.max(0, dateIdx - 2);
      headerEnd = dateIdx;
    } else {
      const previousDate = dateIndices[k - 1];
      let start = dateIdx;
      // Up to two lines right before the date line are the company/title (not bullets).
      for (let back = 0; back < 2 && start - 1 > previousDate; back += 1) {
        const candidate = lines[start - 1];
        if (stripBullet(candidate).isBullet) break;
        start -= 1;
      }
      headerStart = start;
      headerEnd = dateIdx;
    }

    const headerLines = lines.slice(headerStart, headerEnd);
    const rest = rests[k].replace(/^[\s·|–—-]+|[\s·|–—-]+$/g, "");
    if (rest && !DURATION_RE.test(rest) && !/^[\d\s().·+-]+$/.test(rest) && !ROLE_HINT.test(rest) && rest.length <= 80) {
      // Text that was on the date line itself (often the job title when dates share a line).
      if (rest.toLowerCase() !== headerLines.join(" ").toLowerCase()) headerLines.unshift(rest);
    }
    const { role, company } = splitRoleHeader(headerLines);
    if (!role && !company) continue;

    const detailsEnd = k + 1 < dateIndices.length ? headerStartNext(lines, dateIndices[k + 1], dateIdx) : lines.length;
    const detailLines = lines.slice(dateIdx + 1, detailsEnd);
    const bullets: Bullet[] = [];
    const seenBullets = new Set<string>();
    let location = "";
    let detailSeen = 0;

    for (const line of detailLines) {
      const stripped = stripBullet(line);
      if (stripped.isBullet) {
        addBullet(stripped.text, bullets, seenBullets, ids);
        detailSeen += 1;
        continue;
      }
      const isFirstPlain = detailSeen === 0 && bullets.length === 0;
      detailSeen += 1;
      if (isFirstPlain && line.length <= 60 && !/[.!?]$/.test(line) && !/^[a-z]/.test(line) && !/\d{4}/.test(line)) {
        location = clip(line, TEXT_LIMITS.short);
        continue;
      }
      if (line.length >= 24) addBullet(line, bullets, seenBullets, ids);
    }

    experience.push({
      id: uniqueId("exp", ids),
      role,
      company,
      location,
      startDate: parsed.range.startDate,
      endDate: parsed.range.endDate,
      current: parsed.range.current,
      bullets,
    });
  }
  return experience;
}

function headerStartNext(lines: string[], nextDateIdx: number, currentDateIdx: number): number {
  let start = nextDateIdx;
  for (let back = 0; back < 2 && start - 1 > currentDateIdx; back += 1) {
    if (stripBullet(lines[start - 1]).isBullet) break;
    start -= 1;
  }
  return start;
}

function addBullet(text: string, bullets: Bullet[], seen: Set<string>, ids: Set<string>): void {
  const clean = clip(text.replace(/^[\s•●▪▫◦‣∙·*\-–—]+/, ""), TEXT_LIMITS.bullet);
  if (!clean || bullets.length >= LIMITS.bullets) return;
  const key = clean.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  bullets.push({ id: uniqueId("b", ids), text: clean });
}

function parseEducation(lines: string[], ids: Set<string>): EducationItem[] {
  const education: EducationItem[] = [];
  let pending: string[] = [];

  const commit = (range: { startDate: string; endDate: string } | null, rest: string) => {
    const headers = pending;
    pending = [];
    if (headers.length === 0 && !rest) return;
    const pool = rest ? [rest, ...headers] : headers;
    const school = pool.find((line) => SCHOOL_HINT.test(line)) ?? pool[0] ?? "";
    const degreeLine = pool.find((line) => line !== school && DEGREE_HINT.test(line)) ?? pool.find((line) => line !== school) ?? "";
    if (!school && !degreeLine) return;
    if (education.length >= LIMITS.education) return;
    education.push({
      id: uniqueId("edu", ids),
      degree: clip(degreeLine, TEXT_LIMITS.short),
      school: clip(school, TEXT_LIMITS.short),
      location: "",
      startDate: range?.startDate ?? "",
      endDate: range?.endDate ?? "",
      details: "",
    });
  };

  for (const line of lines) {
    const parsed = extractDateRange(line);
    if (parsed) {
      commit(parsed.range, parsed.rest.replace(/^[\s·|–—-]+|[\s·|–—-]+$/g, ""));
      continue;
    }
    if (SCHOOL_HINT.test(line) || DEGREE_HINT.test(line)) {
      pending.push(line);
      if (pending.length > 4) pending = pending.slice(-4);
      continue;
    }
    // Grade, activities and honors lines belong to the last entry's details.
    if (education.length > 0 && line.length <= 160) {
      const last = education[education.length - 1];
      last.details = clip([last.details, line].filter(Boolean).join(" · "), TEXT_LIMITS.long);
    } else if (pending.length < 2) {
      pending.push(line);
    }
  }
  // Entries that never had a date line.
  if (pending.length >= 2 && education.length < LIMITS.education) commit(null, "");
  return education;
}

function parseSkills(lines: string[], ids: Set<string>): SkillItem[] {
  const skills: SkillItem[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    if (skills.length >= LIMITS.skills) break;
    const name = clip(
      raw
        .replace(/^[\s•●▪▫◦‣∙·*+\-–—]+/, "")
        .replace(/\s*\(\d+\s*endorsements?\)\s*$/i, "")
        .replace(/[.;]+$/, ""),
      80,
    );
    if (!name || name.length > 60) continue;
    if (/endorsed by|endorsements?|^all \d+|show all/i.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push({ id: uniqueId("skill", ids), name, category: classifySkill(name) });
  }
  return skills;
}

/** Parses the extracted text of a LinkedIn profile PDF into a reviewable resume. */
export function parseLinkedInResume(input: string): ParsedResume {
  const lines = cleanLines(input);
  if (lines.length < 3) {
    throw new ResumeTextError(
      "The extracted text is too short to be a LinkedIn profile. Check that the file is a text-based LinkedIn PDF export.",
    );
  }

  const headerLines: string[] = [];
  const buckets: Array<{ key: "summary" | "experience" | "education" | "skills" | "ignore"; label: string; lines: string[] }> = [];
  let current: (typeof buckets)[number] | null = null;
  const found = new Map<string, (typeof buckets)[number]>();

  for (const line of lines) {
    const normalized = normalizeHeading(line);
    const section = SECTION_MAP[normalized];
    if (section && line.length <= 48) {
      const existing = found.get(`${section}:${normalized}`);
      if (existing) {
        current = existing;
      } else {
        const bucket = { key: section, label: line, lines: [] as string[] };
        found.set(`${section}:${normalized}`, bucket);
        buckets.push(bucket);
        current = bucket;
      }
      continue;
    }
    if (current) current.lines.push(line);
    else headerLines.push(line);
  }

  const bucketByKey = (key: "summary" | "experience" | "education" | "skills") =>
    buckets.filter((bucket) => bucket.key === key).flatMap((bucket) => bucket.lines);

  const { profile, warnings } = parseHeader(headerLines);
  const ids = new Set<string>();
  const summary = clip(bucketByKey("summary").join(" "), TEXT_LIMITS.summary);
  const experience = parseExperience(bucketByKey("experience"), ids);
  const education = parseEducation(bucketByKey("education"), ids);
  const skills = parseSkills(bucketByKey("skills"), ids);
  profile.summary = summary;

  const skipped = buckets.filter((bucket) => bucket.key === "ignore").map((bucket) => bucket.label);
  if (skipped.length > 0) {
    warnings.push(
      `Skipped LinkedIn sections AETHER has no field for: ${Array.from(new Set(skipped)).join(", ")}. Copy anything important into your summary or a project.`,
    );
  }
  if (experience.length === 0 && education.length === 0 && skills.length === 0 && !summary) {
    throw new ResumeTextError(
      "No LinkedIn profile details could be recognised in this PDF. Nothing was changed. Try importing it as a normal PDF instead.",
    );
  }
  warnings.push(
    "LinkedIn PDF exports vary between accounts and dates. Check every role, date, location, and bullet below before importing.",
  );

  const data: ResumeData = {
    profile,
    experience,
    education,
    skills,
    projects: [],
    metrics: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
  };
  return { data, warnings: Array.from(new Set(warnings)) };
}
