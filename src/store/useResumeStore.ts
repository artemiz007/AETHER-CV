import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_DESIGN,
  DEFAULT_SECTION_ORDER,
  FONT_IDS,
  PAPER_IDS,
  PHOTO_DATA_URL_MAX,
  TEXT_LIMITS,
  VIEW_IDS,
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
import { MAX_PROFILE_LINKS } from "@/lib/resumeDisplay";
import { SAMPLE_JOB_DESCRIPTION, createEmptyData, createSampleSnapshot } from "@/lib/sampleResume";
import { parseSnapshot } from "@/lib/validation";
import { clamp, makeId } from "@/lib/utils";
import type {
  Bullet,
  DesignSettings,
  EducationItem,
  ExperienceItem,
  FontId,
  MetricItem,
  PaperSize,
  Profile,
  ProfileLink,
  ProjectItem,
  ResumeData,
  ResumeSnapshot,
  ResumeVariant,
  SectionId,
  SkillCategory,
  SkillItem,
  SnapshotDraft,
  ViewMode,
} from "@/types/resume";

const MAX_VARIANTS = 50;
const MAX_DRAFTS = 60;

/** Secondary localStorage key read as a fallback so older/newer versioned data still opens. */
const FALLBACK_STORAGE_KEY = "aether-cv-v2";

function parseViewMode(value: unknown, fallback: ViewMode): ViewMode {
  return typeof value === "string" && (VIEW_IDS as string[]).includes(value) ? (value as ViewMode) : fallback;
}

function parseFontId(value: unknown, fallback: FontId): FontId {
  return typeof value === "string" && (FONT_IDS as string[]).includes(value) ? (value as FontId) : fallback;
}

function parsePaperSize(value: unknown, fallback: PaperSize): PaperSize {
  return typeof value === "string" && (PAPER_IDS as string[]).includes(value) ? (value as PaperSize) : fallback;
}

function nowIso(): string {
  return new Date().toISOString();
}

/** Reads saved variants/drafts from storage, skipping anything that no longer validates. */
function parseSavedList<T extends { id: string; name: string; createdAt: string; snapshot: ResumeSnapshot }>(
  raw: unknown,
  limit: number,
  prefix: string,
): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  const seen = new Set<string>();
  for (const entry of raw.slice(0, limit)) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    try {
      const snapshot = parseSnapshot(record.snapshot);
      const id = typeof record.id === "string" && record.id && !seen.has(record.id) ? record.id : makeId(prefix);
      seen.add(id);
      out.push({
        id,
        name: typeof record.name === "string" && record.name.trim() ? record.name.trim().slice(0, 80) : "Untitled",
        createdAt: typeof record.createdAt === "string" ? record.createdAt : nowIso(),
        snapshot,
      } as T);
    } catch {
      // Skip a damaged entry; the rest stay usable.
    }
  }
  return out;
}

type ExperiencePatch = Partial<Omit<ExperienceItem, "id" | "bullets">>;
type EducationPatch = Partial<Omit<EducationItem, "id">>;
type ProjectPatch = Partial<Omit<ProjectItem, "id">>;
type MetricPatch = Partial<Omit<MetricItem, "id">>;

export interface ResumeState extends ResumeSnapshot {
  setProfileField: (field: keyof Profile, value: string) => void;

  /** Extra clickable profiles (GitHub, X, more LinkedIn pages, portfolios…). */
  addProfileLink: (label?: string) => void;
  updateProfileLink: (id: string, patch: Partial<Omit<ProfileLink, "id">>) => void;
  removeProfileLink: (id: string) => void;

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
  /** Drag reorder: move `id` next to `targetId` in the section order. */
  moveSectionTo: (id: SectionId, targetId: SectionId) => void;
  toggleSectionHidden: (id: SectionId) => void;

  setDesign: (patch: Partial<DesignSettings>) => void;
  resetDesign: () => void;
  setTargetJD: (text: string) => void;

  /* ---- Onboarding (persisted in the versioned store schema) ---- */
  /** True once the guided onboarding wizard was finished or skipped. */
  onboardingCompleted: boolean;
  setOnboardingCompleted: (completed: boolean) => void;
  /** Template picked on the onboarding Template step (mirrors design.template). */
  selectedTemplateId: ViewMode;
  setSelectedTemplate: (id: ViewMode) => void;
  /** Typeface picked on the onboarding Typography step (mirrors design.fontFamily). */
  selectedFontId: FontId;
  setSelectedFont: (id: FontId) => void;
  /** Paper size picked on the onboarding Starter step (mirrors design.paperSize). */
  paperSize: PaperSize;
  setPaperSize: (size: PaperSize) => void;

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

  /* ---- Variants (named copies, usually one per job) ---- */
  variants: ResumeVariant[];
  activeVariantId: string | null;
  saveVariant: (name: string) => string;
  updateActiveVariant: () => void;
  applyVariant: (id: string) => void;
  deleteVariant: (id: string) => void;
  renameVariant: (id: string, name: string) => void;
  leaveVariant: () => void;

  /* ---- Draft snapshots (history + compare) ---- */
  snapshots: SnapshotDraft[];
  saveDraft: (name: string) => string;
  restoreDraft: (id: string) => void;
  deleteDraft: (id: string) => void;

  /* ---- Cover letter ---- */
  coverLetter: string;
  setCoverLetter: (text: string) => void;

  /* ---- Tailoring helpers ---- */
  setExperienceOrder: (ids: string[]) => void;
  setExperienceList: (experience: ExperienceItem[]) => void;
  setBulletOrder: (experienceId: string, ids: string[]) => void;
  setExperienceHidden: (id: string, hidden: boolean) => void;
  splitBullet: (experienceId: string, bulletId: string, parts: string[]) => void;

  /* ---- Undo / redo (in memory only, never persisted) ---- */
  past: ResumeSnapshot[];
  future: ResumeSnapshot[];
  undo: () => void;
  redo: () => void;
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

/** Undo stack: how many snapshots are kept, and how long edits are grouped into one step. */
const HISTORY_LIMIT = 60;
const HISTORY_COALESCE_MS = 700;
let lastHistoryAt = 0;
let historyApplying = false;

function historySnapshot(state: ResumeState): ResumeSnapshot {
  return { data: state.data, design: state.design, targetJD: state.targetJD };
}

export const useResumeStore = create<ResumeState>()(
  persist(
    (setRaw, get) => {
      // Every action calls `set`. Changes to the resume content, design, or target job are
      // recorded on an undo stack first; rapid edits (typing, dragging a slider) merge into one step.
      const set: typeof setRaw = ((partial, replace) => {
        if (historyApplying) {
          setRaw(partial as never, replace as never);
          return;
        }
        const prev = get();
        const patch =
          typeof partial === "function"
            ? (partial as (state: ResumeState) => Partial<ResumeState> | ResumeState)(prev)
            : partial;
        if (patch && typeof patch === "object") {
          const next = patch as Partial<ResumeState>;
          const tracked =
            (next.data !== undefined && next.data !== prev.data) ||
            (next.design !== undefined && next.design !== prev.design) ||
            (next.targetJD !== undefined && next.targetJD !== prev.targetJD);
          if (tracked) {
            const now = Date.now();
            const coalesce = now - lastHistoryAt <= HISTORY_COALESCE_MS && prev.past.length > 0;
            const before = historySnapshot(prev);
            setRaw(
              ((state: ResumeState) => ({
                ...(typeof next === "function" ? {} : next),
                past: coalesce
                  ? state.past
                  : [...state.past.slice(-(HISTORY_LIMIT - 1)), before],
                future: [],
              })) as never,
              replace as never,
            );
            lastHistoryAt = now;
            return;
          }
        }
        setRaw(partial as never, replace as never);
      }) as typeof setRaw;

      return {
      data: bootSnapshot.data,
      design: bootSnapshot.design,
      targetJD: bootSnapshot.targetJD,
      themeMode: DEFAULT_APP_THEME,
      appAccent: DEFAULT_APP_ACCENT,
      motionPref: DEFAULT_APP_MOTION_PREF,
      onboardingCompleted: false,
      selectedTemplateId: bootSnapshot.design.template,
      selectedFontId: bootSnapshot.design.fontFamily,
      paperSize: bootSnapshot.design.paperSize,
      variants: [],
      activeVariantId: null,
      snapshots: [],
      coverLetter: "",
      past: [],
      future: [],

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

      addProfileLink: (label = "") =>
        set((state) => {
          const profiles = state.data.profile.profiles ?? [];
          if (profiles.length >= MAX_PROFILE_LINKS) return state;
          const next: ProfileLink = {
            id: makeId("link"),
            label: label.trim().slice(0, TEXT_LIMITS.short),
            url: "",
          };
          return {
            data: {
              ...state.data,
              profile: { ...state.data.profile, profiles: [...profiles, next] },
            },
          };
        }),

      updateProfileLink: (id, patch) =>
        set((state) => ({
          data: {
            ...state.data,
            profile: {
              ...state.data.profile,
              profiles: (state.data.profile.profiles ?? []).map((link) =>
                link.id === id
                  ? {
                      ...link,
                      label: (patch.label ?? link.label).slice(0, TEXT_LIMITS.short),
                      url: (patch.url ?? link.url).slice(0, TEXT_LIMITS.medium),
                    }
                  : link,
              ),
            },
          },
        })),

      removeProfileLink: (id) =>
        set((state) => ({
          data: {
            ...state.data,
            profile: {
              ...state.data.profile,
              profiles: (state.data.profile.profiles ?? []).filter((link) => link.id !== id),
            },
          },
        })),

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

      moveSectionTo: (id, targetId) =>
        set((state) => {
          const order = state.data.sectionOrder;
          const from = order.indexOf(id);
          const to = order.indexOf(targetId);
          if (from < 0 || to < 0 || from === to) return state;
          const next = order.filter((section) => section !== id);
          const targetIndex = next.indexOf(targetId);
          if (targetIndex < 0) return state;
          next.splice(from < to ? targetIndex + 1 : targetIndex, 0, id);
          return { data: { ...state.data, sectionOrder: next } };
        }),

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
        set((state) => {
          const design = { ...state.design, ...patch };
          return {
            design,
            selectedTemplateId: design.template,
            selectedFontId: design.fontFamily,
            paperSize: design.paperSize,
          };
        }),

      resetDesign: () =>
        set({
          design: { ...DEFAULT_DESIGN },
          selectedTemplateId: DEFAULT_DESIGN.template,
          selectedFontId: DEFAULT_DESIGN.fontFamily,
          paperSize: DEFAULT_DESIGN.paperSize,
        }),

      setTargetJD: (text) => set({ targetJD: text.slice(0, TEXT_LIMITS.jd) }),

      setOnboardingCompleted: (completed) => set({ onboardingCompleted: completed }),

      setSelectedTemplate: (id) =>
        set((state) => {
          const template = parseViewMode(id, state.design.template);
          return { selectedTemplateId: template, design: { ...state.design, template } };
        }),

      setSelectedFont: (id) =>
        set((state) => {
          const fontFamily = parseFontId(id, state.design.fontFamily);
          return { selectedFontId: fontFamily, design: { ...state.design, fontFamily } };
        }),

      setPaperSize: (size) =>
        set((state) => {
          const paperSize = parsePaperSize(size, state.design.paperSize);
          return { paperSize, design: { ...state.design, paperSize } };
        }),

      setThemeMode: (mode) => set({ themeMode: parseAppTheme(mode) }),

      setAppAccent: (accent) => set({ appAccent: parseAppAccent(accent) }),

      setMotionPref: (pref) => set({ motionPref: parseAppMotionPref(pref) }),

      loadSample: () =>
        set((state) => ({
          data: { ...createSampleSnapshot().data },
          targetJD: SAMPLE_JOB_DESCRIPTION,
          design: state.design,
          selectedTemplateId: state.design.template,
          selectedFontId: state.design.fontFamily,
          paperSize: state.design.paperSize,
          activeVariantId: null,
        })),

      clearAll: () =>
        set((state) => ({
          data: { ...createEmptyData(), sectionOrder: [...DEFAULT_SECTION_ORDER] },
          targetJD: "",
          design: state.design,
          selectedTemplateId: state.design.template,
          selectedFontId: state.design.fontFamily,
          paperSize: state.design.paperSize,
          coverLetter: "",
          activeVariantId: null,
        })),

      importSnapshot: (snapshot) =>
        set({
          data: snapshot.data,
          design: snapshot.design,
          targetJD: snapshot.targetJD,
          selectedTemplateId: snapshot.design.template,
          selectedFontId: snapshot.design.fontFamily,
          paperSize: snapshot.design.paperSize,
          activeVariantId: null,
        }),

      saveVariant: (name) => {
        const state = get();
        const clean = name.trim().slice(0, 80) || state.data.profile.fullName.trim() || "Untitled variant";
        const id = makeId("variant");
        const variant: ResumeVariant = {
          id,
          name: clean,
          createdAt: nowIso(),
          snapshot: { data: structuredClone(state.data), design: structuredClone(state.design), targetJD: state.targetJD },
        };
        set((current) => ({
          variants: [variant, ...current.variants].slice(0, MAX_VARIANTS),
          activeVariantId: id,
        }));
        return id;
      },

      updateActiveVariant: () => {
        const state = get();
        if (!state.activeVariantId) return;
        const snapshot: ResumeSnapshot = {
          data: structuredClone(state.data),
          design: structuredClone(state.design),
          targetJD: state.targetJD,
        };
        set({
          variants: state.variants.map((variant) =>
            variant.id === state.activeVariantId ? { ...variant, snapshot, createdAt: nowIso() } : variant,
          ),
        });
      },

      applyVariant: (id) =>
        set((state) => {
          const variant = state.variants.find((item) => item.id === id);
          if (!variant) return state;
          const design = structuredClone(variant.snapshot.design);
          return {
            data: structuredClone(variant.snapshot.data),
            design,
            targetJD: variant.snapshot.targetJD,
            selectedTemplateId: design.template,
            selectedFontId: design.fontFamily,
            paperSize: design.paperSize,
            activeVariantId: id,
          };
        }),

      deleteVariant: (id) =>
        set((state) => ({
          variants: state.variants.filter((variant) => variant.id !== id),
          activeVariantId: state.activeVariantId === id ? null : state.activeVariantId,
        })),

      renameVariant: (id, name) =>
        set((state) => ({
          variants: state.variants.map((variant) =>
            variant.id === id ? { ...variant, name: name.trim().slice(0, 80) || variant.name } : variant,
          ),
        })),

      leaveVariant: () => set({ activeVariantId: null }),

      saveDraft: (name) => {
        const state = get();
        const count = state.snapshots.length + 1;
        const clean = name.trim().slice(0, 80) || `Draft ${count}`;
        const id = makeId("draft");
        const draft: SnapshotDraft = {
          id,
          name: clean,
          createdAt: nowIso(),
          snapshot: { data: structuredClone(state.data), design: structuredClone(state.design), targetJD: state.targetJD },
        };
        set((current) => ({ snapshots: [draft, ...current.snapshots].slice(0, MAX_DRAFTS) }));
        return id;
      },

      restoreDraft: (id) =>
        set((state) => {
          const draft = state.snapshots.find((item) => item.id === id);
          if (!draft) return state;
          const design = structuredClone(draft.snapshot.design);
          return {
            data: structuredClone(draft.snapshot.data),
            design,
            targetJD: draft.snapshot.targetJD,
            selectedTemplateId: design.template,
            selectedFontId: design.fontFamily,
            paperSize: design.paperSize,
          };
        }),

      deleteDraft: (id) =>
        set((state) => ({ snapshots: state.snapshots.filter((draft) => draft.id !== id) })),

      setCoverLetter: (text) => set({ coverLetter: text.slice(0, 12000) }),

      setExperienceOrder: (ids) =>
        set((state) => {
          const byId = new Map(state.data.experience.map((item) => [item.id, item]));
          const ordered = ids.map((id) => byId.get(id)).filter((item): item is ExperienceItem => Boolean(item));
          for (const item of state.data.experience) if (!ordered.includes(item)) ordered.push(item);
          return { data: { ...state.data, experience: ordered } };
        }),

      setExperienceList: (experience) =>
        set((state) => ({ data: { ...state.data, experience } })),

      setBulletOrder: (experienceId, ids) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) => {
              if (item.id !== experienceId) return item;
              const byId = new Map(item.bullets.map((bullet) => [bullet.id, bullet]));
              const ordered = ids.map((id) => byId.get(id)).filter((bullet): bullet is Bullet => Boolean(bullet));
              for (const bullet of item.bullets) if (!ordered.includes(bullet)) ordered.push(bullet);
              return { ...item, bullets: ordered };
            }),
          },
        })),

      setExperienceHidden: (id, hidden) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) => {
              if (item.id !== id) return item;
              if (hidden) return { ...item, hidden: true };
              const { hidden: _hidden, ...rest } = item;
              void _hidden;
              return rest;
            }),
          },
        })),

      splitBullet: (experienceId, bulletId, parts) =>
        set((state) => ({
          data: {
            ...state.data,
            experience: state.data.experience.map((item) => {
              if (item.id !== experienceId) return item;
              const index = item.bullets.findIndex((bullet) => bullet.id === bulletId);
              if (index < 0 || parts.length < 2) return item;
              const created: Bullet[] = parts.map((text, partIndex) => ({
                id: partIndex === 0 ? item.bullets[index].id : makeId("b"),
                text: text.slice(0, TEXT_LIMITS.bullet),
              }));
              const next = [...item.bullets];
              next.splice(index, 1, ...created);
              return { ...item, bullets: next };
            }),
          },
        })),

      undo: () => {
        const state = get();
        const previous = state.past[state.past.length - 1];
        if (!previous) return;
        const current = historySnapshot(state);
        historyApplying = true;
        set({
          data: previous.data,
          design: previous.design,
          targetJD: previous.targetJD,
          selectedTemplateId: previous.design.template,
          selectedFontId: previous.design.fontFamily,
          paperSize: previous.design.paperSize,
          past: state.past.slice(0, -1),
          future: [...state.future.slice(-(HISTORY_LIMIT - 1)), current],
        });
        historyApplying = false;
        lastHistoryAt = 0;
      },

      redo: () => {
        const state = get();
        const next = state.future[state.future.length - 1];
        if (!next) return;
        const current = historySnapshot(state);
        historyApplying = true;
        set({
          data: next.data,
          design: next.design,
          targetJD: next.targetJD,
          selectedTemplateId: next.design.template,
          selectedFontId: next.design.fontFamily,
          paperSize: next.design.paperSize,
          past: [...state.past.slice(-(HISTORY_LIMIT - 1)), current],
          future: state.future.slice(0, -1),
        });
        historyApplying = false;
        lastHistoryAt = 0;
      },
      };
    },
    {
      // The storage key stays "aether-cv-v1" (existing visits and the boot script read it),
      // while `version: 2` marks the schema that stores the onboarding fields. Data saved
      // under the other key ("aether-cv-v2") is read as a fallback so both layouts open.
      name: "aether-cv-v1",
      version: 2,
      storage: createJSONStorage(() => ({
        getItem: (name: string) => {
          try {
            return localStorage.getItem(name) ?? localStorage.getItem(FALLBACK_STORAGE_KEY);
          } catch {
            return null;
          }
        },
        setItem: (name: string, value: string) => {
          localStorage.setItem(name, value);
        },
        removeItem: (name: string) => {
          localStorage.removeItem(name);
          localStorage.removeItem(FALLBACK_STORAGE_KEY);
        },
      })),
      partialize: (state) => ({
        data: state.data,
        design: state.design,
        targetJD: state.targetJD,
        themeMode: state.themeMode,
        appAccent: state.appAccent,
        motionPref: state.motionPref,
        onboardingCompleted: state.onboardingCompleted,
        selectedTemplateId: state.selectedTemplateId,
        selectedFontId: state.selectedFontId,
        paperSize: state.paperSize,
        variants: state.variants,
        activeVariantId: state.activeVariantId,
        snapshots: state.snapshots,
        coverLetter: state.coverLetter,
      }),
      // Version 1 data came from a visitor who was already inside the studio, so they are
      // treated as onboarded (no wizard) and their design choices seed the onboarding fields.
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== "object") return persisted;
        if (version >= 2) return persisted;
        const raw = persisted as Record<string, unknown>;
        const design = raw.design && typeof raw.design === "object" ? (raw.design as Partial<DesignSettings>) : {};
        return {
          ...raw,
          onboardingCompleted: typeof raw.onboardingCompleted === "boolean" ? raw.onboardingCompleted : true,
          selectedTemplateId: parseViewMode(raw.selectedTemplateId, parseViewMode(design.template, DEFAULT_DESIGN.template)),
          selectedFontId: parseFontId(raw.selectedFontId, parseFontId(design.fontFamily, DEFAULT_DESIGN.fontFamily)),
          paperSize: parsePaperSize(raw.paperSize, parsePaperSize(design.paperSize, DEFAULT_DESIGN.paperSize)),
        } as never;
      },
      merge: (persisted, current) => {
        try {
          if (!persisted || typeof persisted !== "object" || !("data" in persisted)) {
            return current;
          }
          const raw = persisted as Partial<ResumeSnapshot> & {
            themeMode?: unknown;
            appAccent?: unknown;
            motionPref?: unknown;
            onboardingCompleted?: unknown;
            selectedTemplateId?: unknown;
            selectedFontId?: unknown;
            paperSize?: unknown;
            variants?: unknown;
            activeVariantId?: unknown;
            snapshots?: unknown;
            coverLetter?: unknown;
          };
          const parsed = parseSnapshot({
            data: raw.data,
            design: raw.design,
            targetJD: raw.targetJD,
          });
          // Onboarding fields: missing values in a stored snapshot seed from its design,
          // and a stored snapshot that predates onboarding counts as completed.
          const selectedTemplateId = parseViewMode(raw.selectedTemplateId, parsed.design.template);
          const selectedFontId = parseFontId(raw.selectedFontId, parsed.design.fontFamily);
          const paperSize = parsePaperSize(raw.paperSize, parsed.design.paperSize);
          const design: DesignSettings = {
            ...parsed.design,
            template: selectedTemplateId,
            fontFamily: selectedFontId,
            paperSize,
          };
          // App theme and accent are workspace preferences: unknown or missing values fall back
          // to the defaults (Light, Sky); a retired "night"/"dark" theme lands on Light.
          const variants = parseSavedList<ResumeVariant>(raw.variants, MAX_VARIANTS, "variant");
          const activeVariantId =
            typeof raw.activeVariantId === "string" && variants.some((variant) => variant.id === raw.activeVariantId)
              ? raw.activeVariantId
              : null;
          return {
            ...current,
            ...parsed,
            design,
            themeMode: parseAppTheme(raw.themeMode),
            appAccent: parseAppAccent(raw.appAccent),
            motionPref: parseAppMotionPref(raw.motionPref),
            onboardingCompleted:
              typeof raw.onboardingCompleted === "boolean" ? raw.onboardingCompleted : true,
            selectedTemplateId,
            selectedFontId,
            paperSize,
            variants,
            activeVariantId,
            snapshots: parseSavedList<SnapshotDraft>(raw.snapshots, MAX_DRAFTS, "draft"),
            coverLetter: typeof raw.coverLetter === "string" ? raw.coverLetter.slice(0, 12000) : "",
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
