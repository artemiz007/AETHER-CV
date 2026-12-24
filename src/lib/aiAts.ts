/**
 * Optional AI ATS review with the visitor's own API key. When a key is set in
 * Tools → AI settings, AtsPanel asks the model to check ATS friendliness, score
 * the CV and write the improvement suggestions. Without a key the local
 * analyzer in atsAnalyzer.ts stays in charge. Nothing goes through a server.
 */
import { aiReviewAts } from "./aiClient";
import type { AiSettings } from "./aiSettings";
import { contactItems, displayName } from "./resumeDisplay";
import type {
  AiAtsResult,
  AnalyzerIssue,
  CategoryScore,
  DesignSettings,
  LevelBand,
  ResumeData,
} from "@/types/resume";

export interface AiAtsReview extends AiAtsResult {
  /** Hash of the resume facts, target job description and model the review was made for. */
  signature: string;
  model: string;
  reviewedAt: string;
}

type DesignFacts = Pick<DesignSettings, "template" | "printLayout">;

/** Plain facts sent to the model (and hashed into the signature). */
export function atsFacts(data: ResumeData, design: DesignFacts) {
  return {
    contact: contactItems(data.profile).map((item) => `${item.label}: ${item.value}`),
    name: displayName(data.profile),
    headline: data.profile.headline,
    summary: data.profile.summary,
    layout: design.template,
    printLayout: design.printLayout,
    metrics: data.metrics.map((metric) => `${metric.value} ${metric.label}${metric.detail ? ` — ${metric.detail}` : ""}`),
    experience: data.experience
      .filter((exp) => !exp.hidden)
      .map((exp) => ({
        role: exp.role,
        company: exp.company,
        location: exp.location,
        dates: `${exp.startDate} – ${exp.current ? "Present" : exp.endDate}`,
        bullets: exp.bullets.map((bullet) => bullet.text.trim()).filter(Boolean),
      })),
    projects: data.projects.map((project) => ({
      name: project.name,
      stack: project.stack,
      link: project.link,
      description: project.description,
    })),
    education: data.education.map((item) => ({
      degree: item.degree,
      school: item.school,
      location: item.location,
      dates: `${item.startDate} – ${item.endDate}`,
      details: item.details,
    })),
    skills: data.skills.map((skill) => `${skill.category}: ${skill.name}`),
  };
}

/** Small stable hash: same resume + target job + model ⇒ same signature. */
export function atsSignature(
  data: ResumeData,
  design: DesignFacts,
  targetJD: string,
  settings: Pick<AiSettings, "provider" | "model">,
): string {
  const payload = JSON.stringify({
    facts: atsFacts(data, design),
    jd: targetJD.trim(),
    provider: settings.provider,
    model: settings.model,
  });
  let hash = 5381;
  for (let index = 0; index < payload.length; index += 1) {
    hash = ((hash << 5) + hash + payload.charCodeAt(index)) | 0;
  }
  return `ai-ats-${(hash >>> 0).toString(36)}-${payload.length}`;
}

/** Same thresholds as bandForScore in atsAnalyzer.ts. */
export function bandForAtsScore(score: number): LevelBand {
  if (score >= 85) return "Elite";
  if (score >= 70) return "Strong";
  if (score >= 50) return "Developing";
  return "Entry";
}

/** AI category scores replace the local ones; any id the model skipped keeps the local score. */
export function aiAtsCategories(review: AiAtsReview, local: CategoryScore[]): CategoryScore[] {
  return local.map((category) => {
    const ai = review.categories.find((item) => item.id === category.id);
    return ai && ai.detail ? { ...category, score: ai.score, detail: ai.detail } : ai ? { ...category, score: ai.score } : category;
  });
}

/** AI fixes as analyzer issues (no automatic local fix; an optional section target opens it). */
export function aiAtsIssues(review: AiAtsReview): AnalyzerIssue[] {
  return review.issues.map((issue, index) => ({
    id: `ai-fix-${index}`,
    severity: issue.severity,
    category: issue.category,
    message: issue.message,
    suggestion: issue.suggestion,
    source: "ai",
    target: issue.section ? { section: issue.section } : undefined,
  }));
}

/* ------------------------- last review (in-memory) ------------------------- */

let cached: AiAtsReview | null = null;
const listeners = new Set<() => void>();

export function getAiAtsReviewSnapshot(): AiAtsReview | null {
  return cached;
}

export function getServerAiAtsReviewSnapshot(): AiAtsReview | null {
  return null;
}

export function subscribeAiAtsReview(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs the AI ATS review with the visitor's key and keeps the result for this session. */
export async function runAiAtsReview(
  data: ResumeData,
  design: DesignFacts,
  targetJD: string,
  settings: AiSettings,
): Promise<AiAtsReview> {
  const signature = atsSignature(data, design, targetJD, settings);
  const result = await aiReviewAts(JSON.stringify(atsFacts(data, design)), targetJD, settings);
  const review: AiAtsReview = {
    ...result,
    signature,
    model: settings.model,
    reviewedAt: new Date().toISOString(),
  };
  cached = review;
  for (const listener of listeners) listener();
  return review;
}
