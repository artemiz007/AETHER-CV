/**
 * App appearance themes — three dark-family Liquid Glass modes applied through
 * `data-theme` on <html>. They are separate from the resume paper themes in
 * `design.ts` / `resume.css` (which only style the printed CV sheet) and are
 * never exported with resume data.
 */
export type AppThemeMode = "night" | "dark" | "black";

/** Segmented-switch order, left to right. */
export const APP_THEMES: readonly AppThemeMode[] = ["night", "dark", "black"];

export const DEFAULT_APP_THEME: AppThemeMode = "night";

export interface AppThemeMeta {
  id: AppThemeMode;
  label: string;
  /** One line describing the surface, used as tooltip, aria description and toast copy. */
  hint: string;
  /** Kept in sync with `<meta name="theme-color">` so browser chrome matches the mode. */
  themeColor: string;
}

export const APP_THEME_META: Record<AppThemeMode, AppThemeMeta> = {
  night: {
    id: "night",
    label: "Night",
    hint: "Indigo-slate glass with cool cyan highlights",
    themeColor: "#0b1020",
  },
  dark: {
    id: "dark",
    label: "Dark",
    hint: "Neutral slate-charcoal glass balanced for long edits",
    themeColor: "#121316",
  },
  black: {
    id: "black",
    label: "Black",
    hint: "True OLED black with crisp hairline glass",
    themeColor: "#000000",
  },
};

/** Anything other than the two stored words falls back to "night" (default). */
export function parseAppTheme(value: unknown): AppThemeMode {
  return value === "dark" || value === "black" ? value : "night";
}

export function appThemeColor(mode: AppThemeMode): string {
  return APP_THEME_META[parseAppTheme(mode)].themeColor;
}

/** LocalStorage key of the persisted Zustand store; the boot script in layout.tsx reads themeMode from it. */
export const STORE_STORAGE_KEY = "aether-cv-v1";
