import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_DESIGN,
  DEFAULT_SECTION_ORDER,
  PHOTO_DATA_URL_MAX,
  TEXT_LIMITS,
} from "@/lib/design";
import {
  DEFAULT_APP_ACCENT,
  DEFAULT_APP_THEME,
  parseAppAccent,
  parseAppTheme,
  type AppAccentId,
  type AppThemeMode,
} from "@/lib/appTheme";
import {
  DEFAULT_APP_MOTION_PREF,
  parseAppMotionPref,
  type AppMotionPref,
} from "@/lib/motion/motionPref";
import { SAMPLE_JOB_DESCRIPTION, createEmptyData, createSampleSnapshot } from "@/lib/sampleResume";
import { parseSnapshot } from "@/lib/validation";
import { clamp, makeId } from "@/lib/utils";
import type {
  DesignSettings,
  EducationItem,
  ExperienceItem,
  MetricItem,
  Profile,
  ProjectItem,
  ResumeData,
  ResumeSnapshot,
  SectionId,
  SkillCategory,
  SkillItem,
} from "@/types/resume";

type ExperiencePatch = Partial<Omit<ExperienceItem, "id" | "bullets">>;
type EducationPatch = Partial<Omit<EducationItem, "id">>;
type ProjectPatch = Partial<Omit<ProjectItem, "id">>;
type MetricPatch = Partial<Omit<MetricItem, "id">>;

export interface ResumeState extends ResumeSnapshot {
  setProfileField: (field: keyof Profile, value: string) => void;

  addExperience: () => void;
  updateExperience: (id: string, patch: ExperiencePatch) => void;
  removeExperience: (id: string) => void;
  moveExperience: (id: string, direction: -1 | 1) => void;
  addBullet: (experienceId: string) => void;
  updateBullet: (experienceId: string, bulletId: string, text: string) => void;
  removeBullet: (experienceId: string, bulletId: string) => void;

  addEducation: () => void;
  updateEducation: (id: string, patch: EducationPatch) => void;
  removeEducation: (id: string) => void;

  addSkill: (name: string, category: SkillCategory) => void;
  updateSkillCategory: (id: string, category: SkillCategory) => void;
  removeSkill: (id: string) => void;
  moveSkill: (id: string, direction: -1 | 1) => void;

  addProject: () => void;
  updateProject: (id: string, patch: ProjectPatch) => void;
  removeProject: (id: string) => void;

  addMetric: () => void;
  updateMetric: (id: string, patch: MetricPatch) => void;
  removeMetric: (id: string) => void;

  moveSection: (id: SectionId, direction: -1 | 1) => void;
  toggleSectionHidden: (id: SectionId) => void;

  setDesign: (patch: Partial<DesignSettings>) => void;
  resetDesign: () => void;
  setTargetJD: (text: string) => void;

  /** App appearance: light (daylight paper glass, default) | black (OLED). A local preference, not part of the resume snapshot. */
  themeMode: AppThemeMode;
  setThemeMode: (mode: AppThemeMode) => void;
  /** App accent for the chrome: sky (default) | violet | emerald | amber | rose. Local preference, not part of the resume snapshot. */
  appAccent: AppAccentId;
  setAppAccent: (accent: AppAccentId) => void;
  /**
   * Motion preference: "auto" (default: reduced on low-end devices or when the OS asks for it),
   * "full" or "reduced" (explicit visitor choice). Local preference, never exported with the resume.
   */
  motionPref: AppMotionPref;
  setMotionPref: (pref: AppMotionPref) => void;

  loadSample: () => void;
  clearAll: () => void;
  importSnapshot: (snapshot: ResumeSnapshot) => void;
}

function moveByIndex<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function moveById<T extends { id: string }>(
  list: T[],
  id: string,
  direction: -1 | 1,
): T[] {
  const index = list.findIndex((item) => item.id === id);
  return moveByIndex(list, index, direction);
}

const bootSnapshot = createSampleSnapshot();

export const useResumeStore = create<ResumeState>()(
  persist(
    (set) => ({
      data: bootSnapshot.data,
      design: bootSnapshot.design,
      targetJD: bootSnapshot.targetJD,
      themeMode: DEFAULT_APP_THEME,
      appAccent: DEFAULT_APP_ACCENT,
      motionPref: DEFAULT_APP_MOTION_PREF,

      setProfileField: (field, value) =>
        set((state) => {
          const limit =
            field === "photo"
              ? PHOTO_DATA_URL_MAX
              : field === "summary"
                ? TEXT_LIMITS.summary
                : field === "headline" || field === "website" || field === "linkedin"
                  ? TEXT_LIMITS.medium
                  : TEXT_LIMITS.short;
          return {
            data: {
              ...state.data,
              profile: {
                ...state.data.profile,
                [field]: value.slice(0, limit),
              },
            },
          };
        }),

      addExperience: () =>
        set((state) => ({
          data: {
            ...state.data,
            hiddenSections: state.data.hiddenSections.filter((id) => id !== "experience"),
            experience: [
              ...state.data.experience,
              {
                id: makeId("exp"),
                role: "New role",
                company: "",
                location: "",
                startDate: "",
                endDate: "",
                current: false,
                bullets: [{ id: makeId("b"), text: "" }],
              },
            ],
          },
        })),

      updateExperience: (id, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) =>
              item.id === id ? { ...item, ...patch } : item,
            ),
          },
        })),

      removeExperience: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.filter((item) => item.id !== id),
          },
        })),

      moveExperience: (id, direction) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: moveById(state.data.experience, id, direction),
          },
        })),

      addBullet: (experienceId) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) =>
              item.id === experienceId
                ? {
                    ...item,
                    bullets: [...item.bullets, { id: makeId("b"), text: "" }],
                  }
                : item,
            ),
          },
        })),

      updateBullet: (experienceId, bulletId, text) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) =>
              item.id === experienceId
                ? {
                    ...item,
                    bullets: item.bullets.map((bullet) =>
                      bullet.id === bulletId
                        ? { ...bullet, text: text.slice(0, TEXT_LIMITS.bullet) }
                        : bullet,
                    ),
                  }
                : item,
            ),
          },
        })),

      removeBullet: (experienceId, bulletId) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) =>
              item.id === experienceId
                ? {
                    ...item,
                    bullets: item.bullets.filter((bullet) => bullet.id !== bulletId),
                  }
                : item,
            ),
          },
        })),

      addEducation: () =>
        set((state) => ({
          data: {
            ...state.data,
            hiddenSections: state.data.hiddenSections.filter((id) => id !== "education"),
            education: [
              ...state.data.education,
              {
                id: makeId("edu"),
                degree: "Degree or program",
                school: "",
                location: "",
                startDate: "",
                endDate: "",
                details: "",
              },
            ],
          },
        })),

      updateEducation: (id, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            education: state.data.education.map((item) =>
              item.id === id ? { ...item, ...patch } : item,
            ),
          },
        })),

      removeEducation: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            education: state.data.education.filter((item) => item.id !== id),
          },
        })),

      addSkill: (name, category) =>
        set((state) => {
          const clean = name.trim().slice(0, 80);
          if (!clean) return state;
          const exists = state.data.skills.some(
            (skill) => skill.name.toLowerCase() === clean.toLowerCase(),
          );
          if (exists || state.data.skills.length >= 150) return state;
          return {
            data: {
              ...state.data,
              hiddenSections: state.data.hiddenSections.filter((id) => id !== "skills"),
              skills: [...state.data.skills, { id: makeId("skill"), name: clean, category }],
            },
          };
        }),

      updateSkillCategory: (id, category) =>
        set((state) => ({
          data: {
            ...state.data,
            skills: state.data.skills.map((skill) =>
              skill.id === id ? { ...skill, category } : skill,
            ),
          },
        })),

      removeSkill: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            skills: state.data.skills.filter((skill) => skill.id !== id),
          },
        })),

      moveSkill: (id, direction) =>
        set((state) => ({
          data: {
            ...state.data,
            skills: moveById(state.data.skills, id, direction),
          },
        })),

      addProject: () =>
        set((state) => ({
          data: {
            ...state.data,
            hiddenSections: state.data.hiddenSections.filter((id) => id !== "projects"),
            projects: [
              ...state.data.projects,
              {
                id: makeId("proj"),
                name: "New project",
                stack: "",
                description: "",
                link: "",
              },
            ],
          },
        })),

      updateProject: (id, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            projects: state.data.projects.map((item) =>
              item.id === id ? { ...item, ...patch } : item,
            ),
          },
        })),

      removeProject: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            projects: state.data.projects.filter((item) => item.id !== id),
          },
        })),

      addMetric: () =>
        set((state) => ({
          data: {
            ...state.data,
            hiddenSections: state.data.hiddenSections.filter((id) => id !== "metrics"),
            metrics: [
              ...state.data.metrics,
              { id: makeId("metric"), value: "00%", label: "New metric", detail: "" },
            ],
          },
        })),

      updateMetric: (id, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            metrics: state.data.metrics.map((item) =>
              item.id === id ? { ...item, ...patch } : item,
            ),
          },
        })),

      removeMetric: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            metrics: state.data.metrics.filter((item) => item.id !== id),
          },
        })),

      moveSection: (id, direction) =>
        set((state) => ({
          data: {
            ...state.data,
            sectionOrder: moveByIndex(
              state.data.sectionOrder,
              state.data.sectionOrder.indexOf(id),
              direction,
            ),
          },
        })),

      toggleSectionHidden: (id) =>
        set((state) => {
          if (id === "experience") return state;
          const hidden = state.data.hiddenSections.includes(id);
          return {
            data: {
              ...state.data,
              hiddenSections: hidden
                ? state.data.hiddenSections.filter((item) => item !== id)
                : [...state.data.hiddenSections, id],
            },
          };
        }),

      setDesign: (patch) =>
        set((state) => ({ design: { ...state.design, ...patch } })),

      resetDesign: () => set({ design: { ...DEFAULT_DESIGN } }),

      setTargetJD: (text) => set({ targetJD: text.slice(0, TEXT_LIMITS.jd) }),

      setThemeMode: (mode) => set({ themeMode: parseAppTheme(mode) }),

      setAppAccent: (accent) => set({ appAccent: parseAppAccent(accent) }),

      setMotionPref: (pref) => set({ motionPref: parseAppMotionPref(pref) }),

      loadSample: () =>
        set((state) => ({
          data: { ...createSampleSnapshot().data },
          targetJD: SAMPLE_JOB_DESCRIPTION,
          design: state.design,
        })),

      clearAll: () =>
        set((state) => ({
          data: { ...createEmptyData(), sectionOrder: [...DEFAULT_SECTION_ORDER] },
          targetJD: "",
          design: state.design,
        })),

      importSnapshot: (snapshot) =>
        set({
          data: snapshot.data,
          design: snapshot.design,
          targetJD: snapshot.targetJD,
        }),
    }),
    {
      name: "aether-cv-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        data: state.data,
        design: state.design,
        targetJD: state.targetJD,
        themeMode: state.themeMode,
        appAccent: state.appAccent,
        motionPref: state.motionPref,
      }),
      merge: (persisted, current) => {
        try {
          if (!persisted || typeof persisted !== "object" || !("data" in persisted)) {
            return current;
          }
          const raw = persisted as Partial<ResumeSnapshot> & {
            themeMode?: unknown;
            appAccent?: unknown;
            motionPref?: unknown;
          };
          const parsed = parseSnapshot({
            data: raw.data,
            design: raw.design,
            targetJD: raw.targetJD,
          });
          // App theme and accent are workspace preferences: unknown or missing values fall back
          // to the defaults (Light, Sky); a retired "night"/"dark" theme lands on Light.
          return {
            ...current,
            ...parsed,
            themeMode: parseAppTheme(raw.themeMode),
            appAccent: parseAppAccent(raw.appAccent),
            motionPref: parseAppMotionPref(raw.motionPref),
          };
        } catch {
          // Corrupt or older local data: fall back to the in-memory sample.
          return current;
        }
      },
    },
  ),
);

/** Pure helper for non-reactive snapshots (e.g. export). */
export function selectSnapshot(state: ResumeState): ResumeSnapshot {
  return { data: state.data, design: state.design, targetJD: state.targetJD };
}

/** Clamp zoom values shared by the canvas. */
export function normalizeZoom(value: number): number {
  return clamp(Math.round(value * 100) / 100, 0.4, 1.6);
}
