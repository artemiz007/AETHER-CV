/**
 * Job-link reader for the ATS tab.
 *
 * AETHER // CV is a static, server-less site, so the visitor's browser reads the
 * posting itself. That works for two kinds of link:
 *
 *   1. ATS-hosted postings whose public job feeds allow cross-origin reads —
 *      Greenhouse, Lever, Ashby and SmartRecruiters. The link is recognised by
 *      its host, converted to the feed URL, and the posting is rebuilt as plain
 *      text (title, sections, bullets).
 *   2. Other pages that happen to allow cross-origin reads: fetched directly,
 *      stripped of navigation/scripts and read from the main content block.
 *
 * Big job boards (LinkedIn, Indeed, Glassdoor, ZipRecruiter, Workday, …) block
 * cross-origin reads, so those links get a clear message asking for the pasted
 * text instead — the keyword match and score work exactly the same on pasted
 * text. `parseJobLink` classifies a link before any network request is made.
 *
 * Privacy: the URL is sent only to the job site or ATS feed being read. Nothing
 * goes through AETHER, nothing is stored, and cookies/credentials are omitted.
 */

import { TEXT_LIMITS } from "@/lib/design";

export type AtsSourceId = "greenhouse" | "lever" | "ashby" | "smartrecruiters";
export type JobSourceId = AtsSourceId | "page";

export const JOB_SOURCE_LABEL: Record<JobSourceId, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  smartrecruiters: "SmartRecruiters",
  page: "the company page",
};

/** A link that points at one posting on a supported ATS. */
export interface AtsJobTarget {
  kind: "ats";
  source: AtsSourceId;
  url: URL;
  /** Greenhouse board, Lever company, Ashby org or SmartRecruiters company. */
  board: string;
  jobId: string;
  region: "us" | "eu";
}

/** A link to a portal that refuses cross-origin reads; never fetched. */
export interface BlockedJobTarget {
  kind: "blocked";
  url: URL;
  label: string;
}

/** Any other http(s) page: tried once directly, then parsed if the site allows it. */
export interface PageJobTarget {
  kind: "page";
  url: URL;
}

export type JobLinkTarget = AtsJobTarget | BlockedJobTarget | PageJobTarget;

export type JobLinkParseCode = "invalid" | "unsupported";

export type JobLinkParse =
  | { ok: true; target: JobLinkTarget }
  | { ok: false; code: JobLinkParseCode; message: string };

export type JobLinkFailureCode =
  | "invalid"
  | "unsupported"
  | "blocked"
  | "not-found"
  | "http"
  | "network"
  | "timeout"
  | "empty"
  | "too-large"
  | "aborted";

export interface JobLinkFailure {
  ok: false;
  code: JobLinkFailureCode;
  message: string;
  /** One-line next step, usually "paste the description instead". */
  hint?: string;
}

/** The posting reduced to plain text, ready to become the target job description. */
export interface JobPosting {
  source: JobSourceId;
  sourceLabel: string;
  via: "api" | "page";
  /** The link that was read (normalised to https). */
  url: string;
  title: string;
  company?: string;
  location?: string;
  text: string;
  wordCount: number;
  /** True when the posting was longer than the target-description limit and was trimmed. */
  truncated: boolean;
}

export type JobLinkResult = { ok: true; posting: JobPosting } | JobLinkFailure;

/** Shown after every failure where pasting the text is the way forward. */
const PASTE_HINT =
  "Open the job page, copy the description text, and paste it into the box below — keywords, checklist and score work the same on pasted text.";

const FETCH_TIMEOUT_MS = 12_000;
const MAX_PAGE_CHARS = 2_500_000;
const MIN_POSTING_WORDS = 25;

/* -------------------------------------------------------------------------- */
/* Link classification                                                         */
/* -------------------------------------------------------------------------- */

/** Portals that are known to refuse cross-origin reads (and/or need a login). */
const BLOCKED_PORTALS: Array<{ label: string; match: (host: string, url: URL) => boolean }> = [
  { label: "LinkedIn", match: (host) => host === "linkedin.com" || host.endsWith(".linkedin.com") },
  { label: "Indeed", match: (host) => host === "indeed.com" || host.endsWith(".indeed.com") },
  { label: "Glassdoor", match: (host) => host.includes("glassdoor.") },
  {
    label: "ZipRecruiter",
    match: (host) => host === "ziprecruiter.com" || host.endsWith(".ziprecruiter.com"),
  },
  {
    label: "Workday",
    match: (host) =>
      host.endsWith(".myworkdayjobs.com") ||
      host.endsWith(".myworkdaysite.com") ||
      host === "myworkdayjobs.com",
  },
  {
    label: "Monster",
    match: (host) => host === "monster.com" || host.includes("monster."),
  },
  { label: "Wellfound", match: (host) => host === "wellfound.com" || host.endsWith(".wellfound.com") },
  { label: "Dice", match: (host) => host === "dice.com" || host.endsWith(".dice.com") },
  {
    // Naukrigulf's edge answers non-browser reads with a reset or no response at all and sends no
    // CORS headers, so a browser fetch can never read the posting; refuse instantly instead of
    // letting the request sit until the 12 s timeout.
    label: "Naukrigulf",
    match: (host) => host === "naukrigulf.com" || host.endsWith(".naukrigulf.com"),
  },
  {
    label: "Google Careers",
    match: (host, url) =>
      host === "careers.google.com" ||
      (host === "google.com" && url.pathname.toLowerCase().startsWith("/about/careers")),
  },
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPrivateHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host.endsWith(".internal")) return true;
  // Raw IPv4 / IPv6 literals are never job-board links.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return true;
  return false;
}

function segmentsOf(url: URL): string[] {
  return url.pathname.split("/").filter(Boolean);
}

function unsupported(message: string): JobLinkParse {
  return { ok: false, code: "unsupported", message };
}

const NOT_A_SINGLE_JOB =
  "That link does not point at one specific job, so it cannot be read automatically.";

function classifyAts(host: string, url: URL): JobLinkTarget | JobLinkParse | null {
  const segments = segmentsOf(url);

  /* ---- Greenhouse: boards.greenhouse.io/<board>/jobs/<id> (also job-boards, EU hosts, embed) ---- */
  if (
    host === "boards.greenhouse.io" ||
    host === "job-boards.greenhouse.io" ||
    host === "boards.eu.greenhouse.io" ||
    host === "job-boards.eu.greenhouse.io"
  ) {
    const region: "us" | "eu" = host.includes(".eu.") ? "eu" : "us";
    const ats = (board: string, jobId: string): JobLinkTarget => ({
      kind: "ats",
      source: "greenhouse",
      url,
      board,
      jobId,
      region,
    });

    // Embed widget: /embed/job_app?for=<board>&token=<jobId>
    if (segments[0] === "embed" && segments[1] === "job_app") {
      const board = url.searchParams.get("for")?.trim() ?? "";
      const token = url.searchParams.get("token")?.trim() ?? "";
      if (/^[a-z0-9_-]+$/i.test(board) && /^\d+$/.test(token)) return ats(board, token);
      return unsupported(
        "This Greenhouse embed link does not name both the company board and the job. Open the job on its own page and copy that link, or paste the description.",
      );
    }

    const board = segments[0] ?? "";
    const jobId = segments[1] === "jobs" ? (segments[2] ?? "") : "";
    if (/^[a-z0-9_-]+$/i.test(board) && /^\d+$/.test(jobId)) return ats(board, jobId);
    return unsupported(NOT_A_SINGLE_JOB);
  }

  /* ---- Lever: jobs.lever.co/<company>/<uuid>[/apply] (and the EU host) ---- */
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") {
    const board = segments[0] ?? "";
    const jobId = segments[1] ?? "";
    if (/^[a-z0-9_.-]+$/i.test(board) && UUID_RE.test(jobId)) {
      return {
        kind: "ats",
        source: "lever",
        url,
        board,
        jobId,
        region: host === "jobs.eu.lever.co" ? "eu" : "us",
      };
    }
    return unsupported(NOT_A_SINGLE_JOB);
  }

  /* ---- Ashby: jobs.ashbyhq.com/<org>/<jobId> ---- */
  if (host === "jobs.ashbyhq.com") {
    const board = segments[0] ?? "";
    const jobId = segments[1] ?? "";
    if (/^[a-z0-9_.-]+$/i.test(board) && UUID_RE.test(jobId)) {
      return { kind: "ats", source: "ashby", url, board, jobId, region: "us" };
    }
    return unsupported(NOT_A_SINGLE_JOB);
  }

  /* ---- SmartRecruiters: jobs.smartrecruiters.com/<Company>/<numericId>-<slug> ---- */
  if (host === "jobs.smartrecruiters.com") {
    const board = segments[0] ?? "";
    const idMatch = /^(\d+)(?:-|$)/.exec(segments[1] ?? "");
    if (/^[a-z0-9_.-]+$/i.test(board) && idMatch) {
      return { kind: "ats", source: "smartrecruiters", url, board, jobId: idMatch[1], region: "us" };
    }
    return unsupported(NOT_A_SINGLE_JOB);
  }

  return null;
}

/**
 * Classifies a pasted job link without making any network request.
 * Accepts links with or without `https://`, upgrades http to https, and rejects
 * anything that is not a public web address.
 */
export function parseJobLink(raw: string): JobLinkParse {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, code: "invalid", message: "Paste a job link first." };

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, code: "invalid", message: "That does not look like a web link. It should look like https://jobs.lever.co/company/…" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, code: "invalid", message: "Only http and https links can be read." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, code: "invalid", message: "Links that carry a username or password cannot be read. Use the plain job link." };
  }
  parsed.protocol = "https:";
  parsed.hash = "";

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!host || !host.includes(".")) {
    return { ok: false, code: "invalid", message: "That link does not include a site address." };
  }
  if (isPrivateHost(host)) {
    return {
      ok: false,
      code: "invalid",
      message: "That looks like a local or private address. Job links live on public sites — or paste the description text instead.",
    };
  }

  const ats = classifyAts(host, parsed);
  if (ats) {
    if ("ok" in ats) return ats;
    return { ok: true, target: ats };
  }

  for (const portal of BLOCKED_PORTALS) {
    if (portal.match(host, parsed)) {
      return { ok: true, target: { kind: "blocked", url: parsed, label: portal.label } };
    }
  }

  return { ok: true, target: { kind: "page", url: parsed } };
}

/* -------------------------------------------------------------------------- */
/* HTML → text                                                                 */
/* -------------------------------------------------------------------------- */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "\u2019",
  lsquo: "\u2018",
  ldquo: "\u201c",
  rdquo: "\u201d",
  mdash: "\u2014",
  ndash: "\u2013",
  hellip: "\u2026",
  bull: "\u2022",
  middot: "\u00b7",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  eacute: "\u00e9",
  egrave: "\u00e8",
  aacute: "\u00e1",
  oacute: "\u00f3",
  uacute: "\u00fa",
  ntilde: "\u00f1",
  uuml: "\u00fc",
  ouml: "\u00f6",
  auml: "\u00e4",
  ccedil: "\u00e7",
};

/** Decodes named and numeric HTML entities (one pass; `&amp;lt;` becomes `&lt;`). */
export function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code < 32 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named ?? whole;
  });
}

/**
 * Converts an HTML fragment (or a plain-text fragment that still contains
 * entity-escaped markup, as Greenhouse returns) into readable plain text with
 * one block per line. No DOM needed, so it behaves the same in any browser.
 */
export function htmlToText(html: string): string {
  let source = html ?? "";

  // Greenhouse's content field is HTML that has been entity-escaped once:
  // "&lt;p&gt;Text&lt;/p&gt;". Decode that layer first so the tags are stripped below.
  if (!/<[a-z!/]/i.test(source) && /&lt;|&#60;|&#x3c;/i.test(source)) {
    source = decodeEntities(source);
  }

  source = source
    // Whole elements that never carry job-description text.
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|object|canvas)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|hr)\b[^>]*>/gi, "\n")
    // Block boundaries become line breaks; list items get a bullet.
    .replace(/<li\b[^>]*>/gi, "\n\u2022 ")
    .replace(/<\/(p|div|section|article|header|footer|main|aside|ul|ol|li|h[1-6]|tr|table|blockquote|pre|dl|dt|dd|figure|figcaption)\s*>/gi, "\n")
    .replace(/<(td|th)\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, " ");

  return normalizeJobText(decodeEntities(source));
}

/** Collapses runs of whitespace, trims each line, and keeps at most one blank line between blocks. */
export function normalizeJobText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[ \t\f\v\u00a0]+/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+$/, "").replace(/^\s+/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* -------------------------------------------------------------------------- */
/* Fetching                                                                    */
/* -------------------------------------------------------------------------- */

class LinkReadError extends Error {
  constructor(
    readonly kind: "aborted" | "timeout" | "network",
    readonly status = 0,
  ) {
    super(kind);
  }
}

/**
 * Plain CORS fetch with a timeout. No custom headers are sent on purpose: a
 * custom `Accept` would turn every request into a preflighted CORS request,
 * and the public ATS feeds only allow simple requests. Cookies are omitted.
 */
async function fetchWithTimeout(url: string, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    return await fetch(url, {
      signal: controller.signal,
      credentials: "omit",
      redirect: "follow",
      cache: "no-store",
    });
  } catch {
    if (signal?.aborted) throw new LinkReadError("aborted");
    if (timedOut) throw new LinkReadError("timeout");
    throw new LinkReadError("network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Statuses that mean "this posting is gone" rather than "the feed is unhappy". */
function isMissing(status: number): boolean {
  return status === 404 || status === 410;
}

function failureFor(error: LinkReadError, label: string, via: "api" | "page"): JobLinkFailure {
  switch (error.kind) {
    case "aborted":
      return { ok: false, code: "aborted", message: "The read was cancelled." };
    case "timeout":
      return {
        ok: false,
        code: "timeout",
        message: `${label} took too long to answer.`,
        hint: "Try again, or paste the description text below.",
      };
    case "network":
    default: {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      if (offline) {
        return {
          ok: false,
          code: "network",
          message: "You appear to be offline, so the job link cannot be read right now.",
          hint: "Reconnect and try again, or paste the description text below.",
        };
      }
      if (via === "api") {
        return {
          ok: false,
          code: "network",
          message: `Could not reach the ${label} job feed. A network filter or browser extension may be blocking it.`,
          hint: "Try again, or paste the description text below.",
        };
      }
      return {
        ok: false,
        code: "network",
        message:
          "That site does not allow its pages to be read from another site (CORS), or it could not be reached.",
        hint: PASTE_HINT,
      };
    }
  }
}

function httpFailure(status: number, label: string): JobLinkFailure {
  if (isMissing(status)) {
    return {
      ok: false,
      code: "not-found",
      message: `That job is not published on ${label} any more — it may have been filled or removed.`,
      hint: "Check the link, or paste the description text below.",
    };
  }
  return {
    ok: false,
    code: "http",
    message: `The ${label} feed answered with an error (HTTP ${status}).`,
    hint: "Try again in a moment, or paste the description text below.",
  };
}

/* -------------------------------------------------------------------------- */
/* Adapters: one per supported ATS                                             */
/* -------------------------------------------------------------------------- */

interface RawPosting {
  title: string;
  company?: string;
  location?: string;
  body: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** boards.greenhouse.io/<board>/jobs/<id> → Greenhouse Job Board API. */
async function readGreenhouse(target: AtsJobTarget, signal?: AbortSignal): Promise<RawPosting | null> {
  const apiHost = target.region === "eu" ? "boards-api.eu.greenhouse.io" : "boards-api.greenhouse.io";
  const api = `https://${apiHost}/v1/boards/${encodeURIComponent(target.board)}/jobs/${encodeURIComponent(target.jobId)}`;
  const response = await fetchWithTimeout(api, signal);
  if (!response.ok) throw new LinkReadError("network", response.status);
  const json = asRecord(await readJson(response));
  if (!json) throw new LinkReadError("network", response.status);
  return {
    title: str(json.title),
    company: str(json.company_name) || undefined,
    location: str(asRecord(json.location)?.name) || undefined,
    // `content` is entity-escaped HTML; htmlToText decodes and strips it.
    body: htmlToText(str(json.content)),
  };
}

/** jobs.lever.co/<company>/<uuid> → Lever Postings API. */
async function readLever(target: AtsJobTarget, signal?: AbortSignal): Promise<RawPosting | null> {
  const apiHost = target.region === "eu" ? "api.eu.lever.co" : "api.lever.co";
  const api = `https://${apiHost}/v0/postings/${encodeURIComponent(target.board)}/${encodeURIComponent(target.jobId)}?mode=json`;
  const response = await fetchWithTimeout(api, signal);
  if (!response.ok) throw new LinkReadError("network", response.status);
  const json = asRecord(await readJson(response));
  if (!json) throw new LinkReadError("network", response.status);

  const categories = asRecord(json.categories);
  const lists = Array.isArray(json.lists) ? json.lists : [];
  const sections: string[] = [];
  const intro = str(json.descriptionPlain).trim() || htmlToText(str(json.description));
  if (intro) sections.push(intro);
  for (const item of lists) {
    const list = asRecord(item);
    if (!list) continue;
    const heading = str(list.text).trim();
    const content = htmlToText(str(list.content));
    if (!content) continue;
    sections.push(heading ? `${heading}\n${content}` : content);
  }
  const additional = str(json.additionalPlain).trim();
  if (additional) sections.push(additional);

  return {
    title: str(json.text),
    // Lever's feed has no company display name; the slug in the link is the closest thing.
    company: humanizeSlug(target.board),
    location: str(categories?.location) || undefined,
    body: sections.join("\n\n"),
  };
}

/** jobs.ashbyhq.com/<org>/<jobId> → Ashby public job board API (the whole board, then one job). */
async function readAshby(target: AtsJobTarget, signal?: AbortSignal): Promise<RawPosting | null> {
  const api = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(target.board)}?includeCompensation=true`;
  const response = await fetchWithTimeout(api, signal);
  if (!response.ok) throw new LinkReadError("network", response.status);
  const json = asRecord(await readJson(response));
  if (!json) throw new LinkReadError("network", response.status);
  const jobs = Array.isArray(json.jobs) ? json.jobs : [];

  const wanted = target.jobId.toLowerCase();
  let found: Record<string, unknown> | null = null;
  for (const item of jobs) {
    const job = asRecord(item);
    if (!job) continue;
    const id = str(job.id).toLowerCase();
    const jobUrl = str(job.jobUrl).toLowerCase();
    if (id === wanted || jobUrl.endsWith(`/${wanted}`)) {
      found = job;
      break;
    }
  }
  if (!found) return null;

  const plain = str(found.descriptionPlain).trim();
  return {
    title: str(found.title),
    company: humanizeSlug(target.board),
    location: str(found.location) || undefined,
    body: plain || htmlToText(str(found.descriptionHtml)),
  };
}

/** jobs.smartrecruiters.com/<Company>/<id> → SmartRecruiters Postings API. */
async function readSmartRecruiters(target: AtsJobTarget, signal?: AbortSignal): Promise<RawPosting | null> {
  const api = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(target.board)}/postings/${encodeURIComponent(target.jobId)}`;
  const response = await fetchWithTimeout(api, signal);
  if (!response.ok) throw new LinkReadError("network", response.status);
  const json = asRecord(await readJson(response));
  if (!json) throw new LinkReadError("network", response.status);

  const sections = asRecord(asRecord(json.jobAd)?.sections) ?? {};
  // The company blurb is marketing copy, not requirements, so it is left out on purpose.
  const parts = ["jobDescription", "qualifications", "additionalInformation"]
    .map((key) => htmlToText(str(asRecord(sections[key])?.text)))
    .filter(Boolean);
  const location = asRecord(json.location);
  // `region` is often just a two-letter country code while `country` holds a readable name.
  const region = str(location?.region);
  const locationText = [str(location?.city), region.length > 2 ? region : str(location?.country)]
    .filter(Boolean)
    .join(", ");

  return {
    title: str(json.name),
    company: str(asRecord(json.company)?.name) || undefined,
    location: locationText || undefined,
    body: parts.join("\n\n"),
  };
}

const ATS_READERS: Record<AtsSourceId, (target: AtsJobTarget, signal?: AbortSignal) => Promise<RawPosting | null>> = {
  greenhouse: readGreenhouse,
  lever: readLever,
  ashby: readAshby,
  smartrecruiters: readSmartRecruiters,
};

function humanizeSlug(slug: string): string {
  const words = slug.replace(/[-_.]+/g, " ").trim();
  if (!words) return slug;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* -------------------------------------------------------------------------- */
/* Generic page fallback                                                       */
/* -------------------------------------------------------------------------- */

/** Containers job sites commonly wrap the description in; the longest match wins. */
const CONTENT_SELECTORS = [
  "main",
  "article",
  '[role="main"]',
  '[itemprop="description"]',
  '[class*="job-description"]',
  '[class*="jobDescription"]',
  '[class*="job_description"]',
  '[id*="job-description"]',
  '[id*="jobDescription"]',
  '[class*="job-detail"]',
  '[class*="jobDetail"]',
].join(", ");

function textLength(element: Element): number {
  return (element.textContent ?? "").trim().length;
}

/** Reads a normal web page when the site permits cross-origin reads. */
async function readPage(url: URL, signal?: AbortSignal): Promise<{ title: string; body: string } | null> {
  const response = await fetchWithTimeout(url.href, signal);
  if (!response.ok) throw new LinkReadError("network", response.status);
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType && !contentType.includes("html") && !contentType.includes("text/plain")) {
    return null;
  }
  const raw = await response.text();
  if (raw.length > MAX_PAGE_CHARS) throw new LinkReadError("network", 413);
  if (contentType.includes("text/plain")) return { title: "", body: normalizeJobText(raw) };

  // The DOM is available in every browser that runs the studio; without it (tests),
  // fall back to the regex cleaner, which still strips scripts, styles and chrome.
  if (typeof DOMParser === "undefined") {
    return { title: "", body: htmlToText(raw) };
  }
  const doc = new DOMParser().parseFromString(raw, "text/html");
  const title = normalizeJobText(doc.title ?? "");
  doc
    .querySelectorAll("script, style, noscript, svg, template, iframe, nav, header, footer, aside, form, button, select")
    .forEach((node) => node.remove());

  // Pick the largest plausible content block so navigation and cookie banners stay out.
  let best: Element | null = null;
  let bestLength = 0;
  doc.querySelectorAll(CONTENT_SELECTORS).forEach((candidate) => {
    const length = textLength(candidate);
    if (length > bestLength) {
      best = candidate;
      bestLength = length;
    }
  });
  const bodyElement = doc.body;
  if (best && bodyElement && bestLength >= textLength(bodyElement) * 0.35) {
    return { title, body: htmlToText((best as Element).innerHTML) };
  }
  return { title, body: htmlToText(bodyElement ? bodyElement.innerHTML : raw) };
}

/* -------------------------------------------------------------------------- */
/* Public entry point                                                          */
/* -------------------------------------------------------------------------- */

function buildPosting(
  target: Extract<JobLinkTarget, { kind: "ats" | "page" }>,
  raw: { title: string; company?: string; location?: string; body: string },
): JobLinkResult {
  const label = JOB_SOURCE_LABEL[target.kind === "ats" ? target.source : "page"];
  const title = normalizeJobText(raw.title).replace(/\s+/g, " ").slice(0, 160);
  const body = normalizeJobText(raw.body);

  // The role title goes first so its words (for example "Senior Product Engineer") are part of
  // the keyword picture; the company and location stay out of the text and are shown separately.
  const full = normalizeJobText(title ? `${title}\n\n${body}` : body);
  const wordCount = full ? full.split(/\s+/).length : 0;
  if (wordCount < MIN_POSTING_WORDS) {
    return {
      ok: false,
      code: "empty",
      message:
        target.kind === "page"
          ? "No job description text was found at that link. The page may need a sign-in, or it may draw its content with JavaScript."
          : `The ${label} feed for this job did not include a readable description.`,
      hint: PASTE_HINT,
    };
  }

  const limit = TEXT_LIMITS.jd;
  const truncated = full.length > limit;
  const text = truncated ? full.slice(0, limit).trimEnd() : full;

  return {
    ok: true,
    posting: {
      source: target.kind === "ats" ? target.source : "page",
      sourceLabel: label,
      via: target.kind === "ats" ? "api" : "page",
      url: target.url.href,
      title: title || humanizeSlug(target.kind === "ats" ? target.board : target.url.hostname),
      company: raw.company ? normalizeJobText(raw.company).replace(/\s+/g, " ").slice(0, 120) : undefined,
      location: raw.location ? normalizeJobText(raw.location).replace(/\s+/g, " ").slice(0, 120) : undefined,
      text,
      wordCount,
      truncated,
    },
  };
}

/**
 * Reads a job posting from a pasted link and returns it as plain text.
 * Never throws: every outcome, including cancellation, is a `JobLinkResult`.
 *
 * @param raw     The link as pasted by the visitor.
 * @param options `signal` cancels an in-flight read (for example when the panel unmounts).
 */
export async function fetchJobFromLink(
  raw: string,
  options: { signal?: AbortSignal } = {},
): Promise<JobLinkResult> {
  const { signal } = options;
  const parsed = parseJobLink(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      code: parsed.code,
      message: parsed.message,
      hint: parsed.code === "unsupported" ? PASTE_HINT : undefined,
    };
  }
  const { target } = parsed;

  if (target.kind === "blocked") {
    return {
      ok: false,
      code: "blocked",
      message: `${target.label} blocks other sites from reading its job pages, so this link cannot be imported directly.`,
      hint: PASTE_HINT,
    };
  }

  const label = JOB_SOURCE_LABEL[target.kind === "ats" ? target.source : "page"];

  try {
    if (target.kind === "ats") {
      const posting = await ATS_READERS[target.source](target, signal);
      if (!posting) {
        return {
          ok: false,
          code: "not-found",
          message: `That job is not listed on ${label} any more — it may have been filled or removed.`,
          hint: "Check the link, or paste the description text below.",
        };
      }
      return buildPosting(target, posting);
    }

    const page = await readPage(target.url, signal);
    if (!page) {
      return {
        ok: false,
        code: "empty",
        message: "That link did not return a web page that can be read as a job description.",
        hint: PASTE_HINT,
      };
    }
    return buildPosting(target, { title: page.title, body: page.body });
  } catch (error) {
    if (error instanceof LinkReadError) {
      if (error.status === 413) {
        return {
          ok: false,
          code: "too-large",
          message: "That page is too large to read (more than 2.5 MB of HTML).",
          hint: PASTE_HINT,
        };
      }
      // A non-2xx answer arrives as a "network" error carrying the HTTP status.
      if (error.kind === "network" && error.status > 0) {
        if (target.kind === "ats") return httpFailure(error.status, label);
        return {
          ok: false,
          code: isMissing(error.status) ? "not-found" : "http",
          message: isMissing(error.status)
            ? "That job page could not be found — it may have been taken down or moved."
            : `That page answered with an error (HTTP ${error.status}).`,
          hint: "Check the link, or paste the description text below.",
        };
      }
      return failureFor(error, target.kind === "ats" ? `the ${label}` : "The site", target.kind === "ats" ? "api" : "page");
    }
    return {
      ok: false,
      code: "network",
      message: "The job link could not be read.",
      hint: PASTE_HINT,
    };
  }
}
