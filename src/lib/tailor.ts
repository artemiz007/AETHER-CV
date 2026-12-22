/**
 * "Tailor to this job": ranks existing roles and bullets by how many target-job
 * keywords they already contain. It never rewrites or invents text — it only
 * suggests an order and which weak roles could be hidden for this application.
 */
import { extractKeywords, tokenize } from "./atsAnalyzer";
import type { ExperienceItem, ResumeData } from "@/types/resume";

export interface TailorBullet {
  id: string;
  text: string;
  /** Share of target keywords found in this bullet, 0–100. */
  score: number;
  matched: string[];
}

export interface TailorRole {
  experienceId: string;
  role: string;
  company: string;
  score: number;
  matched: string[];
  missing: string[];
  bullets: TailorBullet[];
  hidden: boolean;
}

export interface TailorPlan {
  keywords: string[];
  hasJobDescription: boolean;
  roles: TailorRole[];
}

function keywordSet(text: string): Set<string> {
  return new Set(tokenize(text));
}

function matchKeywords(text: string, keywords: string[]): string[] {
  const tokens = keywordSet(text);
  return keywords.filter((keyword) => {
    if (tokens.has(keyword)) return true;
    if (keyword.endsWith("s") && tokens.has(keyword.slice(0, -1))) return true;
    if (!keyword.endsWith("s") && tokens.has(`${keyword}s`)) return true;
    return false;
  });
}

function percent(part: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((part / total) * 100);
}

export function buildTailorPlan(data: ResumeData, targetJD: string): TailorPlan {
  const jd = targetJD.trim();
  const keywords = jd.length >= 30 ? extractKeywords(jd) : [];
  const hasJobDescription = keywords.length > 0;
  if (!hasJobDescription) {
    return { keywords: [], hasJobDescription: false, roles: [] };
  }

  const roles: TailorRole[] = data.experience.map((exp) => {
    const bullets: TailorBullet[] = exp.bullets.map((bullet) => {
      const matched = matchKeywords(bullet.text, keywords);
      return {
        id: bullet.id,
        text: bullet.text,
        score: percent(matched.length, keywords.length),
        matched,
      };
    });
    const roleText = [exp.role, exp.company, ...exp.bullets.map((bullet) => bullet.text)].join(" ");
    const matched = matchKeywords(roleText, keywords);
    return {
      experienceId: exp.id,
      role: exp.role,
      company: exp.company,
      score: percent(matched.length, keywords.length),
      matched,
      missing: keywords.filter((keyword) => !matched.includes(keyword)),
      bullets,
      hidden: exp.hidden === true,
    };
  });

  return { keywords, hasJobDescription, roles };
}

/** Stable sort: highest role score first, original order kept for ties. */
export function sortExperienceByMatch(experience: ExperienceItem[], plan: TailorPlan): ExperienceItem[] {
  const scores = new Map(plan.roles.map((role) => [role.experienceId, role.score]));
  return experience
    .map((item, index) => ({ item, index, score: scores.get(item.id) ?? 0 }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}

/** Stable sort: highest bullet score first, original order kept for ties. */
export function sortBulletsByMatch(experience: ExperienceItem[], experienceId: string, plan: TailorPlan): ExperienceItem[] {
  const role = plan.roles.find((item) => item.experienceId === experienceId);
  const scores = new Map((role?.bullets ?? []).map((bullet) => [bullet.id, bullet.score]));
  return experience.map((item) => {
    if (item.id !== experienceId) return item;
    return {
      ...item,
      bullets: item.bullets
        .map((bullet, index) => ({ bullet, index, score: scores.get(bullet.id) ?? 0 }))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(({ bullet }) => bullet),
    };
  });
}
