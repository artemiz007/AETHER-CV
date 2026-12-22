/** JSON Resume (jsonresume.org, schema v1.0.0) export. Mirrors jsonResume.ts import. */
import { dateRange, externalHref, profileLabel, splitStack, visibleExperience } from "./resumeDisplay";
import type { ResumeData } from "@/types/resume";

interface JsonResumeLocation {
  address?: string;
}

export function toJsonResume(data: ResumeData) {
  const profile = data.profile;
  const profiles = [];
  if (profile.linkedin.trim()) {
    profiles.push({
      network: "LinkedIn",
      username: profile.linkedin.trim().replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//i, "").replace(/\/+$/, ""),
      url: externalHref(profile.linkedin.trim()) || `https://${profile.linkedin.trim()}`,
    });
  }
  for (const link of profile.profiles ?? []) {
    const raw = link.url.trim();
    const href = externalHref(raw);
    if (!raw || !href) continue;
    profiles.push({
      network: profileLabel(raw, link.label),
      url: href,
    });
  }
  const location: JsonResumeLocation | undefined = profile.location.trim()
    ? { address: profile.location.trim() }
    : undefined;

  const basics = {
    name: profile.fullName.trim(),
    ...(profile.headline.trim() ? { label: profile.headline.trim() } : {}),
    ...(profile.email.trim() ? { email: profile.email.trim() } : {}),
    ...(profile.phone.trim() ? { phone: profile.phone.trim() } : {}),
    ...(profile.website.trim() ? { url: profile.website.trim() } : {}),
    ...(location ? { location } : {}),
    ...(profile.summary.trim() ? { summary: profile.summary.trim() } : {}),
    ...(profiles.length ? { profiles } : {}),
  };

  const work = visibleExperience(data).map((exp) => ({
    name: exp.company.trim(),
    position: exp.role.trim(),
    ...(exp.startDate.trim() ? { startDate: exp.startDate.trim().length === 7 ? `${exp.startDate.trim()}-01` : exp.startDate.trim() } : {}),
    ...(exp.current ? {} : exp.endDate.trim() ? { endDate: exp.endDate.trim().length === 7 ? `${exp.endDate.trim()}-01` : exp.endDate.trim() } : {}),
    ...(exp.location.trim() ? { location: exp.location.trim() } : {}),
    highlights: exp.bullets.map((bullet) => bullet.text.trim()).filter(Boolean),
  }));

  const education = data.education.map((item) => {
    const [studyType, ...areaParts] = item.degree.split(/\s+—\s+/);
    return {
      institution: item.school.trim(),
      ...(areaParts.length ? { studyType: studyType.trim(), area: areaParts.join(" — ").trim() } : { area: studyType.trim() }),
      ...(item.startDate.trim() ? { startDate: item.startDate.trim() } : {}),
      ...(item.endDate.trim() ? { endDate: item.endDate.trim() } : {}),
      ...(item.details.trim() ? { courses: [item.details.trim()] } : {}),
    };
  });

  const skillsMap = new Map<string, string[]>();
  for (const skill of data.skills) {
    if (!skill.name.trim()) continue;
    const list = skillsMap.get(skill.category) ?? [];
    list.push(skill.name.trim());
    skillsMap.set(skill.category, list);
  }
  const skills = Array.from(skillsMap.entries()).map(([name, keywords]) => ({ name, keywords }));

  const projects = data.projects.map((project) => ({
    name: project.name.trim(),
    ...(project.description.trim() ? { description: project.description.trim() } : {}),
    ...(project.link.trim() ? { url: /^https?:\/\//i.test(project.link.trim()) ? project.link.trim() : `https://${project.link.trim()}` } : {}),
    ...(splitStack(project.stack).length ? { keywords: splitStack(project.stack) } : {}),
  }));

  void dateRange;
  return {
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics,
    work,
    education,
    skills,
    projects,
    meta: {
      version: "v1.0.0",
      generator: "AETHER // CV",
    },
  };
}
