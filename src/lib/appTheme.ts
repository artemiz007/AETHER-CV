/**
 * App appearance — the Liquid Glass theme and accent colour applied through
 * `data-theme` / `data-accent` on <html>. They are separate from the resume
 * paper themes and accents in `design.ts` / `resume.css` (which only style the
 * printed CV sheet) and are never exported with resume data.
 *
 * Themes: Light (daylight paper glass, default) and Black (true OLED).
 * Accents: five choices for the chrome (buttons, pills, focus rings, glows);
 * the resume sheet keeps its own accent.
 */
export type AppThemeMode = "light" | "black";

/** Segmented-switch order, left to right. */
export const APP_THEMES: readonly AppThemeMode[] = ["light", "black"];

export const DEFAULT_APP_THEME: AppThemeMode = "light";

export interface AppThemeMeta {
  id: AppThemeMode;
  label: string;
  /** One line describing the surface, used as tooltip, aria description and toast copy. */
  hint: string;
  /** Kept in sync with `<meta name="theme-color">` so browser chrome matches the mode. */
  themeColor: string;
}

export const APP_THEME_META: Record<AppThemeMode, AppThemeMeta> = {
  light: {
    id: "light",
    label: "Light",
    hint: "Daylight paper glass with crisp ink contrast",
    themeColor: "#eef2f9",
  },
  black: {
    id: "black",
    label: "Black",
    hint: "True OLED black with crisp hairline glass",
    themeColor: "#000000",
  },
};

/**
 * Anything other than "black" falls back to "light" (default). The retired
 * "night" and "dark" modes are not migrated: a visitor who still has one stored
 * simply lands on the default Light theme.
 */
export function parseAppTheme(value: unknown): AppThemeMode {
  return value === "black" ? "black" : "light";
}

export function appThemeColor(mode: AppThemeMode): string {
  return APP_THEME_META[parseAppTheme(mode)].themeColor;
}

/* -------------------------------------------------------------------------- */
/* Accent colour                                                              */
/* -------------------------------------------------------------------------- */

export type AppAccentId = "sky" | "violet" | "emerald" | "amber" | "rose";

/** Swatch order in the top-bar accent control, left to right. */
export const APP_ACCENTS: readonly AppAccentId[] = ["sky", "violet", "emerald", "amber", "rose"];

export const DEFAULT_APP_ACCENT: AppAccentId = "sky";

export interface AppAccentMeta {
  id: AppAccentId;
  label: string;
  /** One line describing the colour, used as tooltip, aria description and toast copy. */
  hint: string;
  /** Dot colour shown on the switch key (chosen to read on both Light and Black). */
  swatch: string;
}

export const APP_ACCENT_META: Record<AppAccentId, AppAccentMeta> = {
  sky: { id: "sky", label: "Sky", hint: "Cool cyan-blue accent", swatch: "#38bdf8" },
  violet: { id: "violet", label: "Violet", hint: "Deep violet accent", swatch: "#a78bfa" },
  emerald: { id: "emerald", label: "Emerald", hint: "Fresh green accent", swatch: "#34d399" },
  amber: { id: "amber", label: "Amber", hint: "Warm amber accent", swatch: "#fbbf24" },
  rose: { id: "rose", label: "Rose", hint: "Bold rose-pink accent", swatch: "#fb7185" },
};

/** Anything unknown falls back to the default Sky accent. */
export function parseAppAccent(value: unknown): AppAccentId {
  return value === "violet" || value === "emerald" || value === "amber" || value === "rose"
    ? value
    : "sky";
}

/** LocalStorage key of the persisted Zustand store; the boot script in layout.tsx reads themeMode/appAccent from it. */
export const STORE_STORAGE_KEY = "aether-cv-v1";
