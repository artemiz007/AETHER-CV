/**
 * Heuristic parser that maps plain text extracted from a PDF, Word document or
 * text file into AETHER's ResumeData structure. It is deterministic, runs
 * entirely in the browser, and never invents content: anything it is not sure
 * about is reported in `warnings` so the import preview can explain it.
 */
import { DEFAULT_SECTION_ORDER, SKILL_CATEGORIES, TEXT_LIMITS } from "./design";
import { makeId } from "./utils";
import type {
  Bullet,
  EducationItem,
  ExperienceItem,
  MetricItem,
  Profile,
  ProjectItem,
  ResumeData,
  SectionId,
  SkillCategory,
  SkillItem,
} from "@/types/resume";

export class ResumeTextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResumeTextError";
  }
}

/** Where an import came from: extracted document text, a converted JSON Resume file, or a LinkedIn PDF. */
export type ImportSource = "text" | "jsonresume" | "linkedin";

export interface ParsedResume {
  data: ResumeData;
  warnings: string[];
}

const LIMITS = { experience: 30, bullets: 25, education: 20, skills: 150, projects: 30, metrics: 20 } as const;

/* ------------------------------ small helpers ------------------------------ */

const clip = (value: string, max: number): string => value.replace(/\s+/g, " ").trim().slice(0, max);

function uniqueId(prefix: string, seen: Set<string>): string {
  let id = makeId(prefix);
  while (seen.has(id)) id = makeId(prefix);
  seen.add(id);
  return id;
}

const BULLET_RE = /^\s*(?:[•●▪▫◦‣∙·*\-–—]|\d{1,2}[.)])\s+/;

export function stripBullet(line: string): { isBullet: boolean; text: string } {
  if (BULLET_RE.test(line)) {
    return { isBullet: true, text: line.replace(BULLET_RE, "").trim() };
  }
  return { isBullet: false, text: line.trim() };
}

/* ------------------------------ text cleanup ------------------------------ */

function cleanLines(text: string): string[] {
  const raw = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").replace(/\t/g, " ").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    const clean = line.replace(/[ \u200b]+$/g, "").replace(/^[ \u200b]+/g, "").replace(/ {2,}/g, " ");
    if (!clean) {
      // keep at most one blank line in a row
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    // Drop standalone page numbers ("2", "Page 2 of 3", "2 / 3") produced by multi-page exports.
    if (/^(?:page\s*)?\d{1,3}(?:\s*(?:\/|of)\s*\d{1,3})?$/i.test(clean)) continue;
    out.push(clean);
  }
  return out;
}

/* ------------------------------ dates ------------------------------ */

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const DATE_ATOM =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?[\\s,]*\\d{4}|\\d{1,2}\\/\\d{4}|(?:19|20)\\d{2}";
const DATE_RANGE_RE = new RegExp(
  `(${DATE_ATOM})\\s*(?:–|—|―|-{1,2}|to|until|through)\\s*(${DATE_ATOM}|present|current|now|today|ongoing)`,
  "i",
);

/** "Mar 2022" → "2022-03", "2022" → "2022", "Present" → { date: "", current: true }. */
export function parseDateToken(token: string): { date: string; current: boolean } {
  const value = token.trim().toLowerCase().replace(/\./g, "");
  if (/^(present|current|now|today|ongoing)$/.test(value)) return { date: "", current: true };
  const monthYear = /^([a-z]+)[\s,]*(\d{4})$/.exec(value);
  if (monthYear) {
    const month = MONTHS[monthYear[1]];
    return month ? { date: `${monthYear[2]}-${String(month).padStart(2, "0")}`, current: false } : { date: monthYear[2], current: false };
  }
  const slash = /^(\d{1,2})\/(\d{4})$/.exec(value);
  if (slash) {
    const month = Math.min(12, Math.max(1, Number(slash[1])));
    return { date: `${slash[2]}-${String(month).padStart(2, "0")}`, current: false };
  }
  const year = /^((?:19|20)\d{2})$/.exec(value);
  if (year) return { date: year[1], current: false };
  return { date: "", current: false };
}

interface DateRange {
  startDate: string;
  endDate: string;
  current: boolean;
}

/** Finds the first date range in a line and returns the line without it. */
export function extractDateRange(line: string): { range: DateRange; rest: string } | null {
  const match = DATE_RANGE_RE.exec(line);
  if (!match) return null;
  const start = parseDateToken(match[1]);
  const end = parseDateToken(match[2]);
  if (!start.date && !start.current) return null;
  if (!end.date && !end.current && !/^(19|20)\d{2}$/.test(match[2])) return null;
  const rest = `${line.slice(0, match.index)} ${line.slice(match.index + match[0].length)}`
    .replace(/\(\s*[,;|/–—-]?\s*\)/g, " ")
    .replace(/\[\s*[,;|–—-]?\s*\]/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s|·•,;:–—+-]+|[\s|·•,;:–—+-]+$/g, "")
    .trim();
  return { range: { startDate: start.date, endDate: end.current ? "" : end.date, current: end.current }, rest };
}

/* ------------------------------ section headings ------------------------------ */

type SectionKey = SectionId | "ignore" | "languages";

const HEADING_MAP: Record<string, SectionKey> = {};
// Same names without spaces, to match letter-spaced print headings ("P R O F I L E" -> "profile").
const COMPACT_HEADING_MAP: Record<string, SectionKey> = {};
const register = (key: SectionKey, names: string[]) => {
  for (const name of names) {
    HEADING_MAP[name] = key;
    COMPACT_HEADING_MAP[name.replace(/\s+/g, "")] = key;
  }
};

register("summary", ["summary", "professional summary", "career summary", "executive summary", "profile", "professional profile", "about", "about me", "objective", "career objective", "professional objective", "summary of qualifications", "overview"]);
register("experience", ["experience", "work experience", "professional experience", "relevant experience", "employment", "employment history", "work history", "career history", "career experience", "professional background", "experience highlights"]);
register("education", ["education", "academic background", "academic qualifications", "academic history", "education and training", "education training", "academics"]);
register("skills", ["skills", "technical skills", "core skills", "key skills", "core competencies", "competencies", "skills and tools", "skills tools technologies", "technologies", "technical expertise", "expertise", "technical proficiencies", "proficiencies", "areas of expertise", "skills and abilities", "skills abilities", "tech stack", "tools and technologies"]);
register("projects", ["projects", "personal projects", "selected projects", "key projects", "side projects", "technical projects", "academic projects", "notable projects", "open source", "open source projects", "portfolio"]);
register("metrics", ["metrics", "impact", "impact metrics", "key metrics", "key achievements", "selected achievements", "achievements", "highlights", "career highlights", "key highlights", "selected highlights", "accomplishments", "key accomplishments", "awards", "honors", "honors and awards", "honours", "awards and honors", "awards honors"]);
register("ignore", ["certifications", "certificates", "licenses", "licenses and certifications", "certifications and licenses", "courses", "training", "professional development", "volunteer", "volunteering", "volunteer experience", "volunteer work", "publications", "papers", "talks", "speaking", "presentations", "interests", "hobbies", "activities", "leadership", "affiliations", "memberships", "professional affiliations", "references", "referees", "additional information", "additional", "miscellaneous", "personal information", "personal details", "declaration"]);
// Spoken languages have no section of their own in AETHER; they are kept as Skills with the "Languages" category.
register("languages", ["languages", "language", "language skills", "spoken languages", "linguistic skills"]);

function normalizeHeading(line: string): string {
  return line
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Print and preview headers can carry a section count ("EXPERIENCE 3 roles").
const HEADING_COUNT_RE =
  /\s+\d+\s+(?:roles?|bullets?|skills?|entr(?:y|ies)|projects?|metrics?|items?|sections?|pages?|degrees?|awards?|courses?|languages?|certifications?)\s*$/i;

/** Returns a section key if the line is a section heading, otherwise null. */
export function detectHeading(line: string): SectionKey | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 80) return null;
  if (BULLET_RE.test(trimmed)) return null;
  // "Skills: TypeScript, Go" is content, not a heading.
  if (/:\s*\S/.test(trimmed)) return null;
  // Contact lines are never headings.
  if (/@|https?:\/\/|www\.|linkedin\.com/i.test(trimmed)) return null;
  const candidate = trimmed.replace(HEADING_COUNT_RE, "").trim();
  const normalized = normalizeHeading(candidate);
  const direct = HEADING_MAP[normalized];
  if (direct) return direct;
  // Letter-spaced print headings extract as separate glyphs: "P R O F I L E", "I M PA C T".
  if (/\s/.test(normalized)) {
    const compact = normalized.replace(/\s+/g, "");
    if (compact.length >= 4 && compact.length < normalized.length) {
      const compactHit = COMPACT_HEADING_MAP[compact];
      if (compactHit) return compactHit;
    }
  }
  // Sub-headings inside experience: "EARLIER EXPERIENCE (INDIA)", "Additional Experience".
  if (
    normalized.split(" ").length <= 4 &&
    /^(?:earlier|additional|other|previous|prior|related|relevant|further|more|extra|subsequent|internship|industrial|practical)\s+(?:work\s+|professional\s+|employment\s+)?experience(?:\s+[a-z]+)?$/.test(
      normalized,
    )
  ) {
    const words = candidate.split(/\s+/).filter(Boolean);
    if (candidate === candidate.toUpperCase() || words.every((word) => /^[A-Z]/.test(word))) return "experience";
  }
  return null;
}

/* ------------------------------ contact details ------------------------------ */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/(?:in|pub)\/[A-Za-z0-9_%-]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?:\/[^\s|,;)]*)?/gi;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}/;
// "Dubai, UAE" (2–3 letter country code), "Kochi, Kerala, India" and "Seattle, WA 98101".
const LOCATION_RE =
  /^[A-Z][A-Za-zÀ-ÿ.'-]+(?:\s+[A-Z][A-Za-zÀ-ÿ.'-]+){0,2},\s*(?:[A-Z]{2,3}|[A-Z][a-zÀ-ÿ]+(?:\s+[A-Z][a-zÀ-ÿ]+)*)(?:,\s*[A-Z][a-zÀ-ÿ]+(?:\s+[A-Z][a-zÀ-ÿ]+)*)?(?:\s+\d{5})?$/;
const REMOTE_RE = /^(remote|hybrid|relocation available)$/i;

const URL_SKIP = /\.(?:pdf|docx?|txt|png|jpe?g|gif|svg|webp)$/i;

function normalizeUrl(value: string): string {
  return value.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[.,;:]+$/, "");
}

interface Contact {
  email: string;
  phone: string;
  linkedin: string;
  website: string;
  location: string;
}

function findEmail(line: string): string | null {
  const match = EMAIL_RE.exec(line);
  return match ? match[0].replace(/[.,;:]+$/, "") : null;
}

function findPhone(line: string): string | null {
  // Remove dates and URLs first so their digits are not mistaken for a phone number.
  const cleaned = line
    .replace(DATE_RANGE_RE, " ")
    .replace(/\[?https?:\/\/[^\s)]+\]?/g, " ")
    .replace(/\b(?:19|20)\d{2}\s*[–—-]\s*(?:(?:19|20)\d{2}|present)\b/gi, " ");
  const match = PHONE_RE.exec(cleaned);
  if (!match) return null;
  const candidate = match[0].trim();
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return null;
  if (/^\d{1,2}[./]\d{1,2}[./]\d{2,4}$/.test(candidate)) return null;
  return candidate.replace(/\s{2,}/g, " ");
}

function extractContact(zone: string[], wholeText: string): Contact {
  const contact: Contact = { email: "", phone: "", linkedin: "", website: "", location: "" };
  const pool = zone.length ? zone : wholeText.split("\n");
  const joined = pool.join("\n");

  contact.email = findEmail(joined) ?? findEmail(wholeText) ?? "";

  const linkedinMatch = LINKEDIN_RE.exec(wholeText);
  if (linkedinMatch) contact.linkedin = clip(normalizeUrl(linkedinMatch[0].replace(/[.,;:]+$/, "")), TEXT_LIMITS.medium);

  for (const line of pool) {
    if (!contact.location) {
      const stripped = line.replace(PHONE_RE, " ").replace(EMAIL_RE, " ").replace(LINKEDIN_RE, " ");
      const segments = stripped.split(/\s*[|·•]\s*/).map((part) => part.trim()).filter(Boolean);
      const hit =
        segments.find((part) => LOCATION_RE.test(part)) ??
        segments.find((part) => REMOTE_RE.test(part)) ??
        (LOCATION_RE.test(line.trim()) ? line.trim() : null);
      if (hit) contact.location = clip(hit, TEXT_LIMITS.short);
    }
    if (!contact.phone) {
      const phone = findPhone(line);
      if (phone) contact.phone = clip(phone, TEXT_LIMITS.short);
    }
  }

  for (const line of pool) {
    // Remove email addresses and LinkedIn URLs first, otherwise "name@example.com" yields "example.com".
    const scrubbed = line
      .replace(EMAIL_RE, " ")
      .replace(new RegExp(LINKEDIN_RE.source, "gi"), " ");
    const urls = scrubbed.match(URL_RE) ?? [];
    for (const raw of urls) {
      const url = normalizeUrl(raw);
      if (!url || URL_SKIP.test(url)) continue;
      if (/linkedin\.com/i.test(url) || url.includes("@")) continue;
      if (contact.location && url.toLowerCase() === contact.location.toLowerCase()) continue;
      contact.website = clip(url, TEXT_LIMITS.medium);
      break;
    }
    if (contact.website) break;
  }
  return contact;
}

/* ------------------------------ skills ------------------------------ */

const SKILL_KEYWORDS: Array<[Exclude<SkillCategory, "Other">, string[]]> = [
  ["Languages", ["typescript", "javascript", "python", "java", "go", "golang", "rust", "c", "c++", "c#", "ruby", "php", "swift", "kotlin", "scala", "sql", "r", "bash", "shell", "perl", "elixir", "haskell", "dart", "lua", "matlab", "objective-c", "solidity", "html", "css", "sass", "graphql"]],
  ["Frameworks", ["react", "next.js", "nextjs", "vue", "nuxt", "angular", "svelte", "node.js", "nodejs", "express", "nestjs", "django", "flask", "fastapi", "spring", "rails", "laravel", ".net", "asp.net", "tailwind", "tailwind css", "redux", "zustand", "jquery", "react native", "flutter", "electron", "storybook", "playwright", "cypress", "jest", "vitest", "pytest", "junit", "graphql", "apollo", "prisma", "drizzle", "trpc", "remix", "astro", "vite", "webpack", "babel", "framer motion"]],
  ["Infrastructure", ["aws", "azure", "gcp", "google cloud", "kubernetes", "k8s", "docker", "terraform", "ansible", "jenkins", "github actions", "gitlab ci", "ci/cd", "cicd", "linux", "unix", "nginx", "helm", "pulumi", "cloudformation", "serverless", "lambda", "ec2", "s3", "eks", "iam", "vpc", "prometheus", "grafana", "datadog", "splunk", "cloudwatch", "devops", "sre", "networking", "git", "vercel", "netlify", "cloudflare", "firebase", "heroku", "openshift", "vagrant", "packer", "istio", "envoy"]],
  ["Data", ["kafka", "postgresql", "postgres", "mysql", "mongodb", "redis", "dynamodb", "elasticsearch", "opensearch", "snowflake", "bigquery", "redshift", "databricks", "spark", "hadoop", "airflow", "dbt", "etl", "elt", "data warehouse", "data modeling", "data pipelines", "tableau", "looker", "power bi", "opentelemetry", "observability", "clickhouse", "cassandra", "sqlite", "rabbitmq", "sqs", "sns", "kinesis", "flink", "pandas", "numpy", "machine learning", "ml", "analytics", "data analysis", "statistics", "a/b testing"]],
  ["Product", ["system design", "technical discovery", "mentorship", "mentoring", "leadership", "product management", "roadmap", "roadmapping", "stakeholder management", "agile", "scrum", "kanban", "project management", "team management", "cross-functional", "okrs", "kpis", "requirements", "user research", "communication", "strategy", "technical leadership", "code review", "architecture", "software architecture", "problem solving", "collaboration", "ownership", "hiring", "coaching", "prioritization"]],
  ["Design", ["design systems", "design system", "figma", "sketch", "adobe xd", "photoshop", "illustrator", "ux", "ui", "user experience", "user interface", "wireframing", "prototyping", "accessibility", "wcag", "a11y", "motion design", "branding", "typography", "interaction design", "usability testing", "visual design", "css architecture"]],
];

const CATEGORY_LABEL_HINTS: Array<[SkillCategory, RegExp]> = [
  ["Languages", /^(?:programming\s+)?languages?$|^programming$|^scripting$/i],
  ["Frameworks", /frameworks?|librar(?:y|ies)|frontend|front[- ]end|backend|back[- ]end|mobile|web\s+(?:tech|development|frameworks)/i],
  ["Infrastructure", /infra|cloud|devops|platform|tooling|tools?$|systems?$|deployment|networking|security|ci\/?cd/i],
  // Group labels that name a discipline rather than a fixed skill category ("Inventory & Stock Control",
  // "Records & Compliance") keep their items under Other instead of being read as skill names.
  ["Other", /inventory|stock|warehouse|logistics|records?|compliance|documentation|ops|operations/i],
  ["Data", /data|database|analytics|messaging|streaming|storage|observability|monitoring/i],
  ["Product", /product|leadership|management|process(?:es)?|methodolog|business|soft\s+skills|collaboration|delivery/i],
  ["Design", /design|ux|ui|creative|visual/i],
];

// Multi-word and C++/C#/R skills need exact-case checks, so keep a lower-case lookup for single words.
const SKILL_LOOKUP = new Map<string, SkillCategory>();
for (const [category, names] of SKILL_KEYWORDS) {
  for (const name of names) if (!SKILL_LOOKUP.has(name)) SKILL_LOOKUP.set(name, category);
}
const SINGLE_LETTER_SKILLS = new Set(["c", "r"]);

export function classifySkill(name: string): SkillCategory {
  const lower = name.toLowerCase().trim();
  if (!lower) return "Other";
  const exact = SKILL_LOOKUP.get(lower);
  if (exact) return exact;
  if (SINGLE_LETTER_SKILLS.has(lower)) return "Languages";
  // Try without trailing version numbers or parentheticals: "React 18" → "react".
  const base = lower.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+v?\d+(?:\.\d+)*$/, "").trim();
  const baseHit = SKILL_LOOKUP.get(base);
  if (baseHit) return baseHit;
  // Token match for phrases such as "REST APIs" or "Distributed Systems" is intentionally avoided:
  // guessing there creates more wrong categories than it fixes.
  return "Other";
}

function cleanSkillName(raw: string): string {
  return raw
    .replace(/^[\s•●▪*+\-–—]+/, "")
    .replace(/\s*\([^)]*\)\s*$/, (match) => (/^(\(?(?:expert|advanced|intermediate|beginner|proficient|basic|fluent|native|conversational|working knowledge)\)?)$/i.test(match.replace(/[()]/g, "") + ")") || /years?|yrs?/i.test(match) ? "" : match))
    .replace(/\s*[:–—-]\s*(?:expert|advanced|intermediate|beginner|proficient|basic|fluent|native|conversational|working knowledge|strong|good|some)\b.*$/i, "")
    .replace(/[.;]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseSkillsSection(lines: string[], warnings: string[]): SkillItem[] {
  const skills: SkillItem[] = [];
  const seen = new Set<string>();
  const add = (rawName: string, category: SkillCategory) => {
    const name = cleanSkillName(rawName).slice(0, 80);
    if (!name || name.length > 60 || skills.length >= LIMITS.skills) return;
    if (/^(?:and|or|etc|others?|various|strong|excellent|proficient|experience|familiar|working knowledge|knowledge|skills?)$/i.test(name)) return;
    if (/\b(?:years?|yrs?)\b/i.test(name) && name.split(" ").length > 4) return;
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    skills.push({ id: `skill-${skills.length + 1}-${makeId("s").slice(2)}`, name, category });
  };

  for (const line of lines) {
    if (/^(?:references|available upon request)/i.test(line)) continue;
    const { text } = stripBullet(line);
    if (!text) continue;
    let category: SkillCategory | null = null;
    let body = text;
    const labelled = /^([A-Za-z][A-Za-z /&+()-]{1,34}?)\s*[:—–]\s*(.+)$/.exec(text);
    if (labelled) {
      const label = labelled[1].trim();
      const hint = CATEGORY_LABEL_HINTS.find(([, re]) => re.test(label));
      const canonical = SKILL_CATEGORIES.find((cat) => cat.toLowerCase() === label.toLowerCase());
      if (hint || canonical) {
        category = canonical ?? hint![0];
        body = labelled[2];
      } else if (/&|\//.test(label) || (label.split(/\s+/).length >= 2 && label.split(/\s+/).every((word) => /^[A-Z]/.test(word) || /^(?:and|of|for|the)$/i.test(word)))) {
        // A Title Case or "A & B" group label ("Inventory & Stock Control", "Warehouse Operations") is
        // still a group label even when it is not one of the fixed categories: keep every item and
        // never turn the label text into a skill.
        category = "Other";
        body = labelled[2];
      }
    }
    const items = body
      .split(/\s*[,;|·•]\s*|\s+[–—-]\s+/)
      .map((item) => item.trim())
      .filter(Boolean);
    let added = 0;
    for (const item of items) {
      const name = cleanSkillName(item);
      if (!name) continue;
      // A comma-separated run like "React, Vue, Angular" is fine, but a full sentence is not a skill.
      if (name.split(/\s+/).length > 6 || /[.!?]$/.test(item)) continue;
      add(name, category ?? classifySkill(name));
      added += 1;
    }
    if (items.length > 0 && added === 0 && /\s/.test(body) && category) {
      // Unsplit category with sentence-like content: keep as a single skill only when short.
      if (body.length <= 40) add(body, category);
    }
  }
  if (skills.length === 0 && lines.some((line) => line.trim().length > 0)) {
    warnings.push("The skills section was found but no individual skills could be separated. Add them by hand in the editor.");
  }
  return skills;
}

/* ------------------------------ header splitting ------------------------------ */

const ROLE_RE = /\b(engineer|developer|programmer|manager|designer|analyst|director|lead|intern|internship|consultant|specialist|scientist|architect|founder|co-?founder|head|officer|coordinator|associate|assistant|president|owner|writer|editor|strategist|researcher|administrator|supervisor|technician|accountant|nurse|teacher|professor|lecturer|marketer|recruiter|paralegal|attorney|counsel|partner|principal|staff|chief|vp|vice president|product owner|scrum master|devops|sre|freelance|contractor)\b/i;
const COMPANY_RE = /\b(inc\.?|llc|ltd\.?|corp\.?|corporation|company|co\.|labs?|technologies|technology|systems|solutions|studio|group|bank|capital|partners|holdings|ventures|media|agency|foundation|institute|university|college|hospital|clinic|consulting|services|software|payments|platforms?|networks?|digital|global|industries|enterprises?|associates)\b/i;

function isLocationLike(value: string): boolean {
  const trimmed = value.trim();
  // A segment that names a job title ("Product Designer, Canopy Studio") is not a location.
  if (ROLE_RE.test(trimmed)) return false;
  if (REMOTE_RE.test(trimmed)) return true;
  return LOCATION_RE.test(trimmed);
}

const HEADER_SEPARATORS = /\s+(?:[|–—•·]|-(?=\s))\s+|\s*[|•·]\s*|\s+@\s+|\s+at\s+/;

function splitHeaderSegments(value: string): string[] {
  return value
    .split(HEADER_SEPARATORS)
    .map((part) => part.replace(/^[\s,;:–—|-]+|[\s,;:–—|-]+$/g, "").trim())
    .filter(Boolean);
}

interface RoleLike {
  role: string;
  company: string;
  location: string;
}

/** Works out which part of an experience header is the role, the company and the location. */
export function parseRoleHeader(header: string, inlineLocation: string): RoleLike {
  let segments = splitHeaderSegments(header);
  let location = inlineLocation;

  const locationIndex = segments.findIndex((segment) => isLocationLike(segment));
  if (locationIndex >= 0) {
    if (!location) location = segments[locationIndex];
    segments = segments.filter((_, index) => index !== locationIndex);
  }
  if (segments.length === 0) return { role: "", company: "", location };
  if (segments.length === 1) {
    const only = segments[0];
    // "Senior Engineer, Arcade Payments" split on the comma when both halves look meaningful.
    const comma = /^([^,]+),\s+(.+)$/.exec(only);
    if (comma && (ROLE_RE.test(comma[1]) !== ROLE_RE.test(comma[2]) || COMPANY_RE.test(comma[2]) !== COMPANY_RE.test(comma[1]))) {
      segments = [comma[1], comma[2]];
    } else if (ROLE_RE.test(only)) {
      return { role: only, company: "", location };
    } else if (COMPANY_RE.test(only)) {
      return { role: "", company: only, location };
    } else {
      return { role: only, company: "", location };
    }
  }
  const [first, second] = segments;
  const firstRole = ROLE_RE.test(first);
  const secondRole = ROLE_RE.test(second);
  const secondCompany = COMPANY_RE.test(second);
  if (firstRole && !secondRole) return { role: first, company: second, location };
  if (secondRole && !firstRole) return { role: second, company: first, location };
  if (secondCompany && !COMPANY_RE.test(first)) return { role: first, company: second, location };
  return { role: first, company: second, location };
}

/* ------------------------------ experience ------------------------------ */

interface PendingHeader {
  lines: string[];
}

function parseExperienceSection(lines: string[], warnings: string[]): ExperienceItem[] {
  const items: ExperienceItem[] = [];
  const seen = new Set<string>();
  const state: { current: ExperienceItem | null } = { current: null };
  let pending: string[] = [];

  const finish = () => {
    const entry = state.current;
    if (!entry) return;
    if (!entry.role && entry.company) {
      // The header was only a company name; keep the text so the user can fill in the role.
      entry.role = entry.company;
      entry.company = "";
      warnings.push("A role title could not be separated from its company for one experience entry; check that entry in the editor.");
    }
    items.push(entry);
    state.current = null;
  };

  const startEntry = (headerText: string, range: DateRange) => {
    finish();
    const parsed = parseRoleHeader(headerText, "");
    const entry: ExperienceItem = {
      id: uniqueId("exp", seen),
      role: clip(parsed.role, TEXT_LIMITS.short),
      company: clip(parsed.company, TEXT_LIMITS.short),
      location: clip(parsed.location, TEXT_LIMITS.short),
      startDate: clip(range.startDate, 20),
      endDate: clip(range.endDate, 20),
      current: range.current,
      bullets: [],
    };
    state.current = entry;
    if (!entry.role && !entry.company) {
      warnings.push("A dated entry had no role or company text next to it; check the experience section after importing.");
    }
  };

  const addBullet = (text: string) => {
    const entry = state.current;
    if (!entry) return;
    const last = entry.bullets[entry.bullets.length - 1];
    // A lowercase continuation with no sentence punctuation after a bullet is a wrapped line.
    if (last && !/[.!?;:]$/.test(last.text) && /^[a-z(]/.test(text)) {
      last.text = clip(`${last.text} ${text}`, TEXT_LIMITS.bullet);
      return;
    }
    if (entry.bullets.length >= LIMITS.bullets) return;
    entry.bullets.push({ id: uniqueId("b", seen), text: clip(text, TEXT_LIMITS.bullet) });
  };

  /**
   * A "Role + dates" line is often followed by a "Company | Location" line
   * ("Storekeeper Feb 2025 – Present" / "Intercat Hospitality LLC | Dubai, UAE").
   * That line completes the entry just started, so it must never be carried into
   * the next entry's header.
   */
  const completeCurrentEntry = (text: string): boolean => {
    const entry = state.current;
    if (!entry || entry.bullets.length > 0) return false;
    const parsed = parseRoleHeader(text, "");
    const company = parsed.company || parsed.role;
    if (!entry.company && !entry.location) {
      if (!company) return false;
      entry.company = clip(company, TEXT_LIMITS.short);
      if (parsed.location) entry.location = clip(parsed.location, TEXT_LIMITS.short);
      return true;
    }
    // Only the location was missing: a bare "City, Country" line completes it.
    if (!entry.location && parsed.location && !parsed.role && !parsed.company) {
      entry.location = clip(parsed.location, TEXT_LIMITS.short);
      return true;
    }
    return false;
  };

  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break; // defensive: section handlers stop at the next heading
    const { isBullet, text } = stripBullet(rawLine);
    if (!text) continue;

    const dated = !isBullet ? extractDateRange(text) : null;
    if (dated) {
      const headerBits = [...pending];
      if (dated.rest) headerBits.push(dated.rest);
      pending = [];
      startEntry(headerBits.join(" | "), dated.range);
      continue;
    }

    if (isBullet) {
      if (state.current) addBullet(text);
      else pending.push(text);
      continue;
    }

    // A short, unpunctuated line naming a role or company is the header of an undated entry.
    const looksLikeHeader =
      text.length <= 70 &&
      !/[.!?]$/.test(text) &&
      (ROLE_RE.test(text) ||
        COMPANY_RE.test(text) ||
        /[|•·]|\s[—–-]\s/.test(text) ||
        // "Data Analyst" followed by "Deliveroo": once a header is in progress, a short unpunctuated line completes it.
        (pending.length > 0 && text.length <= 50));

    if (state.current && state.current.bullets.length === 0) {
      if (looksLikeHeader && completeCurrentEntry(text)) continue;
      if (!looksLikeHeader) {
        // Plain-text resumes often drop bullet markers: description lines right under a dated header.
        addBullet(text);
        continue;
      }
    }
    if (state.current && state.current.bullets.length > 0) {
      if (looksLikeHeader) pending.push(text);
      else addBullet(text);
      continue;
    }
    pending.push(text);
    if (pending.length > 3) pending.shift();
  }

  finish();

  if (items.length === 0 && lines.some((line) => line.trim().length > 0)) {
    warnings.push("Experience content was found but no dated roles could be recognised. Add the entry dates in the editor (or in the source file) and import again.");
  }
  return items.slice(0, LIMITS.experience).map((item) => ({
    ...item,
    bullets: item.bullets.slice(0, LIMITS.bullets),
  }));
}

/* ------------------------------ education ------------------------------ */

const DEGREE_RE = /\b(b\.?\s?s\.?c?\.?|b\.?\s?a\.?|b\.?\s?eng\.?|bachelor(?:'?s)?|m\.?\s?s\.?c?\.?|m\.?\s?a\.?|m\.?\s?eng\.?|m\.?\s?b\.?\s?a\.?|master(?:'?s)?|ph\.?\s?d\.?|doctor(?:ate)?|associate(?:'?s)?|diploma|certificate|degree|b\.?tech|m\.?tech|b\.?e\.?|mba|bsc|msc)\b/i;
const SCHOOL_RE = /\b(university|college|institute|school|academy|polytechnic|conservatory|seminary)\b/i;

/** "Mahatma Gandhi University, Kochi, Kerala, India" → school + location. */
function parseSchoolLine(line: string): { school: string; location: string } | null {
  const text = line.trim();
  if (!text || text.length > 140 || /[.!?]$/.test(text) || extractDateRange(text)) return null;
  const parts = text.split(/\s*,\s*/).filter(Boolean);
  for (let index = 1; index < parts.length; index += 1) {
    const location = parts.slice(index).join(", ");
    if (!LOCATION_RE.test(location)) continue;
    const school = parts.slice(0, index).join(", ");
    if (school && (SCHOOL_RE.test(school) || school.split(/\s+/).length <= 5)) {
      return { school, location };
    }
  }
  if (SCHOOL_RE.test(text)) return { school: text, location: "" };
  return null;
}

function parseEducationSection(lines: string[], warnings: string[]): EducationItem[] {
  const items: EducationItem[] = [];
  const seen = new Set<string>();
  let current: EducationItem | null = null;
  let pending: string[] = [];

  const finish = () => {
    if (current) items.push(current);
    current = null;
  };

  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break;
    const { isBullet, text } = stripBullet(rawLine);
    if (!text) continue;
    const dated = extractDateRange(text);

    if (dated && !isBullet) {
      finish();
      const parts = [...pending, ...(dated.rest ? [dated.rest] : [])];
      pending = [];
      const segments = parts.flatMap((part) => splitHeaderSegments(part));
      let degree = "";
      let school = "";
      let location = "";
      const rest: string[] = [];
      for (const segment of segments) {
        if (!location && isLocationLike(segment)) location = segment;
        else if (!degree && DEGREE_RE.test(segment)) degree = segment;
        else if (!school && SCHOOL_RE.test(segment)) school = segment;
        else rest.push(segment);
      }
      // Fallbacks when only one side was recognised.
      const leftovers = rest.filter((value) => value !== degree && value !== school);
      if (!degree && leftovers.length) degree = leftovers.shift() as string;
      if (!school && leftovers.length) school = leftovers.shift() as string;
      current = {
        id: uniqueId("edu", seen),
        degree: clip(degree, TEXT_LIMITS.short),
        school: clip(school, TEXT_LIMITS.short),
        location: clip(location, TEXT_LIMITS.short),
        startDate: clip(dated.range.startDate, 20),
        // Education entries have no "current" flag; "Present" in the end date renders the same everywhere.
        endDate: dated.range.current ? "Present" : clip(dated.range.endDate, 20),
        details: "",
      };
      if (leftovers.length) current.details = clip(leftovers.join(" · "), TEXT_LIMITS.long);
      continue;
    }

    if (!current) {
      pending.push(text);
      if (pending.length > 3) pending.shift();
      continue;
    }
    // The school line often sits right under the "Degree + dates" line.
    if (!current.school.trim()) {
      const parsedSchool = parseSchoolLine(text);
      if (parsedSchool) {
        current.school = clip(parsedSchool.school, TEXT_LIMITS.short);
        if (!current.location && parsedSchool.location) {
          current.location = clip(parsedSchool.location, TEXT_LIMITS.short);
        }
        continue;
      }
    }
    // Bullets and plain lines after an education entry become details.
    const addition = text;
    current.details = clip(current.details ? `${current.details}${isBullet ? " · " : " "}${addition}` : addition, TEXT_LIMITS.long);
    if (isBullet) current.details = clip(`${current.details}`, TEXT_LIMITS.long);
  }
  finish();

  if (items.length === 0 && lines.some((line) => line.trim().length > 0)) {
    warnings.push("Education content was found but no dated degrees could be recognised. Add it by hand in the editor.");
  }
  return items.slice(0, LIMITS.education);
}

/* ------------------------------ projects ------------------------------ */

const LINK_RE = /(?:https?:\/\/)?(?:www\.)?(?:github\.com|gitlab\.com|bitbucket\.org|npmjs\.com|vercel\.app|netlify\.app|herokuapp\.com|[a-z0-9-]+\.(?:dev|io|com|app|tools|org|net|ai|me|co|tech))(?:\/[^\s|,;)]*)?/i;
const STACK_LABEL_RE = /^(?:stack|tech(?:nologies)?|built with|tools|made with|using)\s*[:—–-]\s*(.+)$/i;

export function parseProjectHeader(line: string): { name: string; stack: string; link: string } {
  let working = line.trim();
  let link = "";
  const linkMatch = LINK_RE.exec(working);
  if (linkMatch && linkMatch[0].toLowerCase() !== working.toLowerCase().replace(/^https?:\/\//, "")) {
    link = normalizeUrl(linkMatch[0].replace(/[.,;:]+$/, ""));
    working = `${working.slice(0, linkMatch.index)} ${working.slice(linkMatch.index + linkMatch[0].length)}`
      .replace(/[\s|·–—,;:()[\]]{2,}/g, " ")
      .replace(/^[\s|·–—,;:()[\]]+|[\s|·–—,;:()[\]]+$/g, "")
      .trim();
  } else if (linkMatch) {
    link = normalizeUrl(working);
    working = "";
  }
  let stack = "";
  const segments = splitHeaderSegments(working);
  const kept: string[] = [];
  for (const segment of segments) {
    const stackMatch = STACK_LABEL_RE.exec(segment);
    if (stackMatch) stack = stackMatch[1].trim();
    else kept.push(segment);
  }
  // "LedgerKit — Go · Kafka · PostgreSQL" style: a second segment that is not stack-labelled is treated as the stack.
  if (!stack && kept.length > 1) {
    const first = kept.shift() as string;
    stack = kept.join(" · ");
    return { name: clip(first, TEXT_LIMITS.short), stack: clip(stack, TEXT_LIMITS.medium), link };
  }
  const name = kept.join(" — ");
  return { name: clip(name, TEXT_LIMITS.short), stack: clip(stack, TEXT_LIMITS.medium), link };
}

function parseProjectsSection(lines: string[], warnings: string[]): ProjectItem[] {
  const items: ProjectItem[] = [];
  const seen = new Set<string>();
  let current: ProjectItem | null = null;
  const stackParts: string[] = [];
  const descParts: string[] = [];

  const flush = () => {
    if (!current) return;
    current.stack = clip(stackParts.join(" · "), TEXT_LIMITS.medium);
    current.description = clip(descParts.join(" "), TEXT_LIMITS.long);
    items.push(current);
    current = null;
    stackParts.length = 0;
    descParts.length = 0;
  };

  const startProject = (headerText: string) => {
    flush();
    const header = parseProjectHeader(headerText);
    current = {
      id: uniqueId("proj", seen),
      name: header.name || "Untitled project",
      stack: "",
      description: "",
      link: header.link,
    };
    if (header.stack) stackParts.push(header.stack);
  };

  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break;
    const { isBullet, text } = stripBullet(rawLine);
    if (!text) continue;

    const linkMatch = LINK_RE.exec(text);
    if (linkMatch) {
      const link = normalizeUrl(linkMatch[0].replace(/[.,;:]+$/, ""));
      const prefix = text.slice(0, linkMatch.index).replace(/[\s|·–—,;:()[\]]+$/g, "").trim();
      const prefixWords = prefix.split(/\s+/).filter(Boolean).length;
      const proseWithLink = prefixWords >= 5 || /[.!?]$/.test(prefix);
      if (proseWithLink) {
        // "Open-source ledger toolkit ... teams. github.com/x" is a description line that carries a link.
        if (!current) startProject(prefix);
        if (current && !(current as ProjectItem).link) (current as ProjectItem).link = link;
        descParts.push(text);
        continue;
      }
      const header = parseProjectHeader(text);
      if (current && !header.name && !header.stack) {
        // A line that is only a link belongs to the project above it.
        if (!(current as ProjectItem).link) (current as ProjectItem).link = link;
        continue;
      }
      startProject(text);
      continue;
    }

    const stackMatch = STACK_LABEL_RE.exec(text);
    if (stackMatch) {
      if (!current) startProject(text);
      else stackParts.push(stackMatch[1].trim());
      continue;
    }

    if (isBullet) {
      const named = /^([A-Za-z][\w.+-]*(?:\s+[A-Za-z][\w.+-]*){0,2})\s*[:—–]\s+(.+)$/.exec(text);
      if (named) {
        startProject(named[1]);
        descParts.push(named[2]);
        continue;
      }
      if (!current) startProject(text);
      else descParts.push(text);
      continue;
    }

    const hasSeparator = /\s[—–|·]\s|\s-\s/.test(text);
    const endsSentence = /[.!?]$/.test(text);
    if (!endsSentence && (hasSeparator ? text.length <= 84 : text.length <= 60 && (!current || descParts.length > 0))) {
      startProject(text);
      continue;
    }
    if (!current) startProject(text);
    else descParts.push(text);
  }
  flush();

  if (items.length === 0 && lines.some((line) => line.trim().length > 0)) {
    warnings.push("Project content was found but no project names could be recognised. Add projects by hand in the editor.");
  }
  return items.slice(0, LIMITS.projects);
}

/* ------------------------------ metrics ------------------------------ */

const METRIC_VALUE_RE = /(?:\$\s?)?\d[\d,]*(?:\.\d+)?\s?(?:%|x\b|ms\b|kb\b|mb\b|gb\b|tb\b|bn\b|mn\b|[MmKkBb]\b|\+|s\b|sec(?:onds?)?\b|min(?:utes?)?\b|hrs?\b|hours?\b|days?\b|weeks?\b|months?\b|years?\b)/g;
const METRIC_STOPWORDS = new Set([
  "by", "of", "from", "to", "and", "at", "the", "a", "an", "in", "on", "with", "for", "over", "than", "about", "nearly", "almost",
  "cut", "cutting", "lift", "lifted", "lifting", "improve", "improved", "improving", "raise", "raised", "reduce", "reduced", "reducing",
  "increase", "increased", "increasing", "boost", "boosted", "up", "down", "saved", "saving", "grew", "growing", "grow", "drove", "drive",
  "delivered", "achieved", "generated", "added", "eliminated", "decreased", "shrunk", "expanded", "accelerated", "resulting",
]);

function labelFromContext(before: string, after: string, value: string): string {
  const words = before.replace(/[^A-Za-z0-9/+\s-]/g, " ").split(/\s+/).filter(Boolean);
  const picked: string[] = [];
  for (let i = words.length - 1; i >= 0 && picked.length < 3; i -= 1) {
    const word = words[i];
    if (METRIC_STOPWORDS.has(word.toLowerCase())) {
      if (picked.length) break;
      continue;
    }
    if (/^(?:p\d+|from|to)$/i.test(word)) continue;
    picked.unshift(word);
    if (/^[A-Z][a-z]+$/.test(word) && picked.length >= 2) break;
  }
  let label = picked.join(" ").replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
  if (!label) {
    const tail = after.replace(/^[^A-Za-z]+/, "").split(/[\s,.;]+/).slice(0, 2).join(" ");
    label = tail;
  }
  if (!label) label = value.includes("%") ? "Improvement" : "Impact";
  label = label.charAt(0).toUpperCase() + label.slice(1);
  return label.slice(0, 60);
}

/** Pulls a handful of quantified achievements out of prose bullets. */
export function extractMetricsFromBullets(bullets: string[]): Array<{ value: string; label: string; detail: string }> {
  const found: Array<{ value: string; label: string; detail: string }> = [];
  const seenValues = new Set<string>();
  for (const bullet of bullets) {
    const sentence = bullet.replace(/\s+/g, " ").trim();
    if (!sentence) continue;
    METRIC_VALUE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    let addedForBullet = 0;
    while ((match = METRIC_VALUE_RE.exec(sentence)) !== null && addedForBullet < 2) {
      const value = match[0].replace(/\s+/g, " ").trim();
      const valueKey = value.toLowerCase();
      if (seenValues.has(valueKey)) continue;
      const before = sentence.slice(Math.max(0, match.index - 48), match.index);
      const after = sentence.slice(match.index + match[0].length, match.index + match[0].length + 40);
      // Skip values in "from X to Y" ranges: the end value (Y) is the one worth showing.
      if (/^\s*to\s*$/i.test(after) || /\bfrom\s*$/i.test(before)) continue;
      if (/^p\d+$/.test(before.trim().split(/\s+/).pop() ?? "")) continue;
      seenValues.add(valueKey);
      const label = labelFromContext(before, after, value);
      found.push({ value: value.slice(0, 40), label, detail: sentence.slice(0, TEXT_LIMITS.medium) });
      addedForBullet += 1;
      if (found.length >= LIMITS.metrics) return found;
    }
  }
  return found;
}

function parseMetricsSection(lines: string[], warnings: string[]): MetricItem[] {
  const metrics: MetricItem[] = [];
  const seenValues = new Set<string>();
  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break;
    const { text } = stripBullet(rawLine);
    if (!text) continue;
    // "18% — Checkout conversion lift" or "Checkout conversion lift: 18%"
    const leading = /^((?:\$\s?)?\d[\d.,]*\s?(?:%|x|ms|M|K|B|s|GB|TB|\+)?)\s*(?:[—–\-:|·•]|\s)\s*(.+)$/.exec(text);
    const trailing = /^(.{3,80}?)\s*[:—–-]\s*((?:\$\s?)?\d[\d.,]*\s?(?:%|x|ms|M|K|B|s|GB|TB|\+)?)\s*$/.exec(text);
    let value = "";
    let label = "";
    let detail = "";
    if (leading && /\d/.test(leading[1])) {
      value = leading[1].trim();
      label = leading[2].trim();
    } else if (trailing) {
      label = trailing[1].trim();
      value = trailing[2].trim();
    } else {
      continue;
    }
    const key = value.toLowerCase();
    if (!value || seenValues.has(key)) continue;
    seenValues.add(key);
    const parts = label.split(/\s*[—–|·•]\s*|\s+-\s+/);
    const main = (parts[0] ?? label).trim();
    detail = parts.slice(1).join(" · ").trim();
    metrics.push({
      id: uniqueId("metric", seenValues),
      value: clip(value, 40),
      label: clip(main.charAt(0).toUpperCase() + main.slice(1), TEXT_LIMITS.short),
      detail: clip(detail, TEXT_LIMITS.medium),
    });
    if (metrics.length >= LIMITS.metrics) break;
  }
  if (metrics.length === 0 && lines.some((line) => line.trim().length > 0)) {
    warnings.push("The impact metrics section was found but its lines could not be read as \"value — label\" pairs. Fill them in by hand.");
  }
  return metrics;
}

/* ------------------------------ languages ------------------------------ */

/**
 * Spoken languages ("English (Expert) | Hindi (Expert) | Malayalam (Native)") are
 * stored as Skills with the "Languages" category so they stay on the resume and
 * in every export. The proficiency in brackets is kept as written.
 */
function parseLanguagesSection(lines: string[]): SkillItem[] {
  const skills: SkillItem[] = [];
  const seen = new Set<string>();
  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break;
    const { text } = stripBullet(rawLine);
    if (!text) continue;
    const parts = text
      .split(/\s*[,;|·•]\s*|\s+[–—-]\s+/)
      .map((part) => part.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    for (const part of parts) {
      if (part.length > 60 || skills.length >= LIMITS.skills) continue;
      const key = part.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      skills.push({
        id: `skill-lang-${skills.length + 1}-${makeId("s").slice(2)}`,
        name: part,
        category: "Languages",
      });
    }
  }
  return skills;
}

/* ------------------------------ summary ------------------------------ */

function parseSummarySection(lines: string[]): string {
  const parts: string[] = [];
  for (const rawLine of lines) {
    if (!rawLine) continue;
    if (detectHeading(rawLine)) break;
    parts.push(stripBullet(rawLine).text);
  }
  return clip(parts.join(" "), TEXT_LIMITS.summary);
}

/* ------------------------------ name / headline ------------------------------ */

function parseNameAndHeadline(headerLines: string[], contact: Contact, warnings: string[]): { fullName: string; headline: string } {
  const candidates: string[] = [];
  for (const rawLine of headerLines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/@|https?:\/\/|www\.|linkedin\.com/i.test(line)) continue;
    const withoutContact = line
      .replace(PHONE_RE, " ")
      .replace(EMAIL_RE, " ")
      .replace(/\s*[|·•]\s*/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!withoutContact || withoutContact.length < 2) continue;
    if (withoutContact.replace(/\D/g, "").length >= 7 && !/[A-Za-z]{3}/.test(withoutContact)) continue;
    if (isLocationLike(line.trim())) continue;
    if (/^(?:resume|curriculum vitae|cv|résumé)$/i.test(withoutContact)) continue;
    const digitCount = (withoutContact.match(/\d/g) ?? []).length;
    const words = withoutContact.split(/\s+/);
    if (digitCount > 0 || words.length > 6 || withoutContact.length > 60) {
      candidates.push(withoutContact);
      continue;
    }
    // The first short, digit-free line is treated as the name.
    candidates.unshift(withoutContact);
    break;
  }

  // "PRIYA NAIR — Data Scientist": the name and the headline share the first line.
  let inlineHeadline = "";
  const first = candidates[0] ?? "";
  const inlineSplit = /^([^—–|]+?)\s+[—–|]\s+(.+)$/.exec(first);
  if (inlineSplit && inlineSplit[1].split(/\s+/).length <= 5 && ROLE_RE.test(inlineSplit[2])) {
    candidates[0] = inlineSplit[1].trim();
    inlineHeadline = inlineSplit[2].trim();
  }

  let fullName = candidates[0] ?? "";
  if (fullName && (fullName === fullName.toUpperCase() || fullName === fullName.toLowerCase())) {
    // ALL CAPS or all lowercase names look better in title case; leave mixed-case names alone.
    const titled = fullName
      .toLowerCase()
      .split(/([\s-]+)/)
      .map((part) => (/^[a-zà-ÿ]/.test(part) ? part.charAt(0).toUpperCase() + part.slice(1) : part))
      .join("");
    fullName = titled;
  }
  fullName = clip(fullName, TEXT_LIMITS.short);

  let headline = inlineHeadline ? clip(inlineHeadline, TEXT_LIMITS.medium) : "";
  const nameKey = fullName.toLowerCase();
  if (headline) {
    if (!fullName) warnings.push("A name was not found at the top of the document. Enter it in the editor after importing.");
    return { fullName, headline };
  }
  for (const rawLine of headerLines) {
    const line = rawLine.trim();
    if (!line || line.toLowerCase() === nameKey || /@|https?:\/\/|www\.|linkedin\.com/i.test(line)) continue;
    if (fullName && line.replace(/[^a-z]/gi, "").toLowerCase() === fullName.replace(/[^a-z]/gi, "").toLowerCase()) continue;
    if (LOCATION_RE.test(line) || REMOTE_RE.test(line)) continue;
    const cleaned = line.replace(EMAIL_RE, "").replace(PHONE_RE, "").replace(/\s*[|·•]\s*/g, " · ").replace(/[·\s]{2,}/g, " · ").replace(/^[·\s]+|[·\s]+$/g, "").trim();
    if (!cleaned || cleaned.length < 4 || cleaned.length > 120) continue;
    if (/^\+?[\d\s().-]+$/.test(cleaned)) continue;
    if (cleaned.toLowerCase() === contact.location.toLowerCase()) continue;
    headline = clip(cleaned, TEXT_LIMITS.medium);
    break;
  }
  if (!fullName) warnings.push("A name was not found at the top of the document. Enter it in the editor after importing.");
  else if (!contact.email) warnings.push("No email address was found. Add it in the editor after importing.");
  return { fullName, headline };
}

/* ------------------------------ main entry ------------------------------ */

export function parseResumeText(input: string): ParsedResume {
  const lines = cleanLines(input);
  if (lines.filter((line) => line.trim()).length < 2) {
    throw new ResumeTextError(
      "The extracted text is too short to be a resume. Check that the file is a resume document and not an empty or image-only file.",
    );
  }

  // Split into header zone + sections, keeping unknown pre-heading lines in the header zone.
  const sections: Array<{ key: SectionKey; lines: string[] }> = [];
  const headerLines: string[] = [];
  let currentSection: { key: SectionKey; lines: string[] } | null = null;
  const sectionByKey = new Map<SectionKey, { key: SectionKey; lines: string[] }>();

  const bucketFor = (key: SectionKey) => {
    const existing = sectionByKey.get(key);
    if (existing) return existing;
    const bucket = { key, lines: [] as string[] };
    sectionByKey.set(key, bucket);
    sections.push(bucket);
    return bucket;
  };

  for (const line of lines) {
    const heading = detectHeading(line);
    if (heading) {
      // Repeated heading of the same section (e.g. continued columns) appends to the existing bucket.
      currentSection = bucketFor(heading);
      continue;
    }
    // An inline line such as "Skills: Go, TypeScript, SQL" is a heading and its content in one line.
    const inlineSkills = /^(skills|technical skills|core skills|key skills|technologies|tech stack)\s*:\s*(.+)$/i.exec(line);
    if (inlineSkills) {
      currentSection = bucketFor("skills");
      currentSection.lines.push(inlineSkills[2]);
      continue;
    }
    if (currentSection) currentSection.lines.push(line);
    else headerLines.push(line);
  }

  const get = (key: SectionKey): string[] => sectionByKey.get(key)?.lines ?? [];
  const firstLine = lines.find((line) => line.trim().length > 0) ?? "";
  const startsLikeLetter = /^dear\b/i.test(firstLine);

  const firstHeadingIndex = lines.findIndex((line) => detectHeading(line));
  const headerZone = firstHeadingIndex > 0 ? lines.slice(0, firstHeadingIndex) : headerLines;
  const contact = extractContact(headerZone.filter((line) => line.trim()), lines.join("\n"));

  const warnings: string[] = [];
  const summary = parseSummarySection(get("summary"));
  const experience = parseExperienceSection(get("experience"), warnings);
  const education = parseEducationSection(get("education"), warnings);
  const skills = [...parseLanguagesSection(get("languages")), ...parseSkillsSection(get("skills"), warnings)];
  const projects = parseProjectsSection(get("projects"), warnings);

  let metrics = parseMetricsSection(get("metrics"), warnings);
  if (metrics.length === 0) {
    const bulletTexts = experience.flatMap((item) => item.bullets.map((bullet) => bullet.text));
    const extracted = extractMetricsFromBullets(bulletTexts);
    metrics = extracted.map((metric) => ({ ...metric, id: uniqueId("metric", new Set<string>()) }));
    if (metrics.length > 0) {
      warnings.push("No separate metrics section was found, so impact metrics were suggested from numbers mentioned in your experience bullets. Review them before relying on them.");
    }
  }

  const { fullName, headline } = parseNameAndHeadline(headerZone.filter((line) => line.trim()), contact, warnings);
  const profile: Profile = {
    photo: "",
    fullName,
    headline,
    email: clip(contact.email, TEXT_LIMITS.short),
    phone: contact.phone,
    location: contact.location,
    website: contact.website,
    linkedin: contact.linkedin,
    profiles: [],
    summary,
  };

  const hasContent =
    Boolean(fullName || contact.email || contact.phone) ||
    experience.length > 0 ||
    education.length > 0 ||
    skills.length > 0 ||
    projects.length > 0 ||
    Boolean(summary);

  if (startsLikeLetter && experience.length === 0 && skills.length === 0 && education.length === 0) {
    throw new ResumeTextError(
      "This looks like a cover letter, not a resume: it opens with “Dear …” and has no experience, education, or skills sections that could be mapped. Nothing was changed.",
    );
  }

  if (!hasContent) {
    throw new ResumeTextError(
      "No resume details could be recognised in the extracted text. The file may use a layout that is not a resume. Nothing was changed.",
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

  // Sections that were empty are reported once, at the end, in a stable order.
  const missing: string[] = [];
  if (!summary) missing.push("summary");
  if (experience.length === 0) missing.push("experience");
  if (education.length === 0) missing.push("education");
  if (skills.length === 0) missing.push("skills");
  if (projects.length === 0) missing.push("projects");
  if (missing.length > 0 && missing.length < 6) {
    warnings.push(`Nothing was found for: ${missing.join(", ")}. Those sections stay empty — fill them in in the editor.`);
  }

  return { data, warnings: Array.from(new Set(warnings)) };
}

/** Counts used by the import preview. */
export function parsedResumeSummary(parsed: ParsedResume) {
  const { data } = parsed;
  const bullets = data.experience.reduce((total, item) => total + item.bullets.length, 0);
  return {
    fullName: data.profile.fullName,
    headline: data.profile.headline,
    contacts: [data.profile.email, data.profile.phone, data.profile.location, data.profile.linkedin, data.profile.website].filter(Boolean).length +
      data.profile.profiles.filter((link) => link.url.trim().length > 0).length,
    hasSummary: data.profile.summary.length > 0,
    roles: data.experience.length,
    bullets,
    education: data.education.length,
    skills: data.skills.length,
    projects: data.projects.length,
    metrics: data.metrics.length,
  };
}
