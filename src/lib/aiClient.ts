/**
 * Optional AI calls with the visitor's own API key. Requests go directly from
 * this browser to the provider (OpenAI, OpenRouter, or any OpenAI-compatible
 * endpoint); nothing passes through an AETHER server. The local preset engine
 * in aiService.ts always stays available without a key.
 */
import { isAiConfigured, type AiSettings } from "./aiSettings";
import type { AiAtsCategory, AiAtsIssue, AiAtsResult, BulletSuggestionOption } from "@/types/resume";
import type { CoverLetterTone, EnhanceRequest, ResumeData, SectionId } from "@/types/resume";

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiError";
  }
}

interface ChatMessage {
  role: "system" | "user";
  content: string;
}

function endpointFor(settings: AiSettings): string {
  const base = settings.baseUrl.trim().replace(/\/+$/, "");
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

async function callChat(settings: AiSettings, messages: ChatMessage[], maxTokens = 800): Promise<string> {
  if (!isAiConfigured(settings)) {
    throw new AiError("Add your API key, base URL, and model in Tools → AI settings first.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  const body: Record<string, unknown> = {
    model: settings.model,
    messages,
    temperature: 0.4,
    // Google's Gemini models think before they answer and that uses part of the token limit.
    max_tokens: settings.provider === "google" ? Math.max(maxTokens * 4, 64) : maxTokens,
  };
  if (settings.provider === "google" && settings.model.toLowerCase().startsWith("gemini-helium")) {
    // Documented near-off thinking for Gemini Helium, the default Google model.
    body.reasoning_effort = "minimal";
  }
  let response: Response;
  try {
    response = await fetch(endpointFor(settings), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AiError("The AI provider did not answer in time. Try again, or use the local presets.");
    }
    throw new AiError(
      "Could not reach the AI provider. Check your connection, the base URL, and that the provider allows browser requests (CORS).",
    );
  }
  const raw = await response.text();
  clearTimeout(timeout);
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  // Some compatible endpoints (Google) wrap the error object in a one-item array.
  const unwrapped = Array.isArray(data) && data[0] && typeof data[0] === "object" ? data[0] : data;
  const record = (unwrapped && typeof unwrapped === "object" ? unwrapped : {}) as {
    choices?: Array<{ message?: { content?: unknown } }>;
    error?: { message?: unknown; code?: unknown; type?: unknown } | string;
  };
  if (!response.ok) {
    const detail =
      typeof record.error === "string"
        ? record.error
        : record.error && typeof record.error.message === "string"
          ? record.error.message
          : raw.slice(0, 160);
    if (response.status === 401 || response.status === 403) {
      throw new AiError(`The provider rejected the API key (${response.status}). Check the key in Tools → AI settings.`);
    }
    if (/api key|api_key|invalid key|unauthorized/i.test(detail)) {
      throw new AiError(`The provider rejected the API key (${response.status}). Check the key in Tools → AI settings.`);
    }
    if (response.status === 429) {
      const errorRecord = record.error && typeof record.error === "object" ? record.error : null;
      const code = errorRecord && typeof errorRecord.code === "string" ? errorRecord.code : "";
      const type = errorRecord && typeof errorRecord.type === "string" ? errorRecord.type : "";
      const quota = /quota|credit|billing|balance/i.test(`${code} ${type} ${detail}`);
      if (quota) {
        throw new AiError(
          "Your AI provider account has no credits or quota left (429). Add credits or check your plan and limits, then try again.",
        );
      }
      throw new AiError("The provider rate-limited the request (429). Wait a moment and try again.");
    }
    throw new AiError(`The AI provider returned an error (${response.status})${detail ? `: ${detail}` : "."}`);
  }
  const content = record.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new AiError("The AI provider returned an empty answer. Try again or switch models.");
  }
  return content.trim();
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const fenced = text.replace(/```(?:json)?/gi, "").trim();
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(fenced.slice(start, end + 1));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseJsonArray(text: string): unknown[] | null {
  const fenced = text.replace(/```(?:json)?/gi, "").trim();
  const start = fenced.indexOf("[");
  const end = fenced.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(fenced.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Sends a tiny prompt to confirm the key, base URL, and model work. */
export async function testAiConnection(settings: AiSettings): Promise<string> {
  return callChat(settings, [{ role: "user", content: "Reply with the single word OK." }], 8);
}

/** Short, factual view of the resume that AI prompts can use without the whole store. */
function resumeFacts(data: ResumeData) {
  return {
    name: data.profile.fullName,
    headline: data.profile.headline,
    summary: data.profile.summary,
    experience: data.experience
      .filter((exp) => !exp.hidden)
      .map((exp) => ({
        role: exp.role,
        company: exp.company,
        dates: `${exp.startDate} – ${exp.current ? "Present" : exp.endDate}`,
        bullets: exp.bullets.map((bullet) => bullet.text),
      })),
    skills: data.skills.map((skill) => skill.name),
    metrics: data.metrics.map((metric) => `${metric.value} ${metric.label}`),
  };
}

/** Turns a model reply into labelled suggestion options. Throws when the reply is unusable. */
function parseSuggestionOptions(
  content: string,
  originals: string[],
  limit: number,
): BulletSuggestionOption[] {
  const items = parseJsonArray(content);
  if (!items) throw new AiError("The model's answer could not be read as a list of suggestions.");
  const out: BulletSuggestionOption[] = [];
  const seen = new Set<string>(
    originals.map((text) => text.trim().toLowerCase()).filter(Boolean),
  );
  items.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text.trim().slice(0, 1200) : "";
    if (!text) return;
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const label =
      typeof record.label === "string" && record.label.trim()
        ? record.label.trim().slice(0, 40)
        : `AI option ${index + 1}`;
    const rationale =
      typeof record.rationale === "string" && record.rationale.trim()
        ? record.rationale.trim().slice(0, 240)
        : "Suggested by your AI provider. Check that every fact is accurate before applying.";
    out.push({
      id: `ai-${index}`,
      label: `AI · ${label}`,
      text,
      rationale,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      ai: true,
    });
  });
  if (out.length === 0) throw new AiError("The model did not return a usable suggestion. Try again.");
  return out.slice(0, limit);
}

/**
 * Asks the visitor's own model for rewrite options for one bullet. When the
 * bullet is empty, it drafts new bullets from the role and its other bullets.
 */
export async function aiEnhanceBullet(
  request: EnhanceRequest,
  settings: AiSettings,
): Promise<BulletSuggestionOption[]> {
  const existing = request.bulletText.trim();
  const isDraft = existing.length === 0;
  const roleBullets = (request.roleBullets ?? [])
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, 10);
  const content = await callChat(settings, [
    {
      role: "system",
      content: isDraft
        ? "You are a careful resume editor. The candidate is writing a new resume bullet for the role below and has not typed it yet. Draft three different bullets they could use. Use ONLY facts found in the role, company, and other bullets provided; never invent numbers, tools, employers, degrees, or claims. If the facts are thin, write careful bullets about the responsibilities of this role and do not invent metrics. Start each bullet with a strong past-tense action verb, keep each bullet under 28 words, and return ONLY a JSON array of objects with keys label, text, rationale. In rationale, say which facts the draft is based on."
        : "You are a careful resume editor. Rewrite one resume bullet into three options: one tighter, one outcome-first, one stronger-verb version. Rules: keep every fact and metric from the original; never invent numbers, tools, or claims; start each bullet with a strong past-tense action verb; keep each bullet under 28 words; return ONLY a JSON array of objects with keys label, text, rationale.",
    },
    {
      role: "user",
      content: isDraft
        ? `Role: ${request.role.trim() || "(not set)"} at ${request.company.trim() || "(not set)"}\nOther bullets for this role (the only facts you may use):\n${roleBullets.length ? roleBullets.map((text) => `- ${text}`).join("\n") : "(none yet)"}`
        : `Role: ${request.role} at ${request.company}\nBullet: ${existing}`,
    },
  ]);
  return parseSuggestionOptions(content, existing ? [existing] : [], isDraft ? 3 : 4);
}

/** Asks the visitor's own model for three professional-summary options built from resume facts. */
export async function aiSuggestSummary(
  data: ResumeData,
  settings: AiSettings,
): Promise<BulletSuggestionOption[]> {
  const current = data.profile.summary.trim();
  const content = await callChat(
    settings,
    [
      {
        role: "system",
        content:
          "You are a careful resume editor. Write three alternative professional-summary options for this candidate: one tighter, one that leads with measurable impact, and one that highlights scope and leadership. Each option must be 40–90 words and start with the candidate's professional identity. Use only facts from the resume JSON; never invent numbers, tools, employers, degrees, or claims. If the current summary is empty, write three drafts from the headline, roles, bullets, and metrics. Return ONLY a JSON array of objects with keys label, text, rationale.",
      },
      {
        role: "user",
        content: `Current summary: ${current || "(empty)"}\n\nRESUME (JSON):\n${JSON.stringify(resumeFacts(data)).slice(0, 6000)}`,
      },
    ],
    900,
  );
  return parseSuggestionOptions(content, current ? [current] : [], 3);
}

const ATS_CATEGORY_IDS: Array<AiAtsCategory["id"]> = ["metrics", "verbs", "contact", "keywords", "clarity"];
const ATS_SECTIONS: SectionId[] = ["summary", "metrics", "experience", "projects", "education", "skills"];

function clampScore(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(100, Math.round(number)));
}

/**
 * Asks the visitor's own model to check ATS friendliness, score the resume and
 * write concrete fixes. `factsJson` is the resume text the caller built.
 */
export async function aiReviewAts(
  factsJson: string,
  targetJD: string,
  settings: AiSettings,
): Promise<AiAtsResult> {
  const content = await callChat(
    settings,
    [
      {
        role: "system",
        content:
          "You are a strict ATS (applicant tracking system) reviewer and resume coach. Check the resume for ATS friendliness and score it. Judge: keyword match with the target job description, quantified impact, strong past-tense action verbs, complete contact details and links, clear and conventional section headings, plain parseable text (flag tables, columns or graphics-heavy layouts only when the chosen print layout makes them risky), concise bullets, and spelling. Use only the resume and job description given; never invent facts, numbers, tools, employers or degrees. Return ONLY one JSON object with these keys: overall (integer 0-100), summary (one or two short sentences: the verdict and the single most useful improvement), categories (array of exactly five objects with keys id, score, detail; id must be one of metrics, verbs, contact, keywords, clarity; score 0-100; detail is one short sentence of at most 18 words explaining the score), issues (array of 3 to 6 objects, most important first, with keys severity (high, medium or low), category (short label such as Keywords, Metrics, Action verbs, Contact, Clarity or Format), message (what is wrong, specific to this resume, at most 30 words), suggestion (a concrete rewrite or action the candidate can do, at most 35 words; do not invent facts or numbers), section (one of summary, metrics, experience, projects, education, skills, or null)). If no target job description is given, do not penalise missing keywords: say so in the keywords detail and score skills clarity instead.",
      },
      {
        role: "user",
        content: `RESUME (JSON):\n${factsJson.slice(0, 7000)}\n\nTARGET JOB DESCRIPTION:\n${targetJD.slice(0, 6000) || "(none provided)"}`,
      },
    ],
    1200,
  );
  const record = parseJsonObject(content);
  if (!record) throw new AiError("The model's answer could not be read as an ATS review. Try again.");
  const overall = clampScore(record.overall);
  if (overall === null) throw new AiError("The model's review did not include a score. Try again.");
  const summary =
    typeof record.summary === "string" && record.summary.trim()
      ? record.summary.trim().slice(0, 360)
      : "";

  const categories: AiAtsCategory[] = [];
  const rawCategories = Array.isArray(record.categories) ? record.categories : [];
  for (const item of rawCategories) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    const id = ATS_CATEGORY_IDS.find((candidate) => candidate === entry.id);
    const score = clampScore(entry.score);
    if (!id || score === null) continue;
    if (categories.some((category) => category.id === id)) continue;
    const detail = typeof entry.detail === "string" ? entry.detail.trim().slice(0, 180) : "";
    categories.push({ id, score, detail });
  }
  if (categories.length === 0) throw new AiError("The model's review did not include category scores. Try again.");

  const issues: AiAtsIssue[] = [];
  const rawIssues = Array.isArray(record.issues) ? record.issues : [];
  for (const item of rawIssues) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    const message = typeof entry.message === "string" ? entry.message.trim().slice(0, 320) : "";
    if (!message) continue;
    const rawSuggestion = entry.suggestion ?? entry.fix ?? entry.advice;
    const suggestion =
      typeof rawSuggestion === "string" && rawSuggestion.trim()
        ? rawSuggestion.trim().slice(0, 400)
        : "Adjust this point in your CV.";
    const severity = entry.severity === "high" || entry.severity === "medium" || entry.severity === "low" ? entry.severity : "medium";
    const category = typeof entry.category === "string" && entry.category.trim() ? entry.category.trim().slice(0, 40) : "Improve";
    const section = ATS_SECTIONS.find((candidate) => candidate === entry.section);
    issues.push({ severity, category, message, suggestion, section });
    if (issues.length >= 6) break;
  }
  if (issues.length === 0) throw new AiError("The model's review did not include any fixes. Try again.");

  return { overall, summary, categories, issues };
}

/** Asks the visitor's own model for a cover letter draft. */
export async function aiWriteCoverLetter(
  data: ResumeData,
  targetJD: string,
  tone: CoverLetterTone,
  settings: AiSettings,
): Promise<string> {
  const resumeSummary = resumeFacts(data);
  const content = await callChat(
    settings,
    [
      {
        role: "system",
        content:
          "You write short, honest cover letters. Use only facts from the resume. Never invent numbers, employers, or skills. 180–260 words, three or four short paragraphs, no placeholders like [Company] — if the company name is unknown, write 'your team'. Start with the date line, a 'Dear Hiring Manager,' greeting, then the letter, then a sign-off with the candidate's name. Return plain text only.",
      },
      {
        role: "user",
        content: `Tone: ${tone}.\n\nRESUME (JSON):\n${JSON.stringify(resumeSummary).slice(0, 6000)}\n\nTARGET JOB DESCRIPTION:\n${targetJD.slice(0, 6000) || "(none provided)"}`,
      },
    ],
    900,
  );
  return content.slice(0, 12000);
}
