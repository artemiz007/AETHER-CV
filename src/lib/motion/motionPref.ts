/**
 * Motion preference — how much animation the interface plays.
 *
 * The workspace preference is three-valued but the switch only shows two keys:
 *   - "auto"    (default)  Reduced when the OS asks for reduced motion OR when
 *                          the device looks low-end (few cores / little memory /
 *                          Save-Data). Otherwise full motion.
 *   - "full"               The visitor explicitly chose Full motion.
 *   - "reduced"            The visitor explicitly chose Reduced motion.
 *
 * The OS "prefers-reduced-motion: reduce" setting always wins, even over an
 * explicit "full": reduced motion is an accessibility need, so the switch
 * shows Full as unavailable (locked) in that case.
 *
 * Stored in the same localStorage record as the theme and accent
 * (`motionPref` in "aether-cv-v1"); never part of the exported resume.
 */
import { STORE_STORAGE_KEY } from "@/lib/appTheme";

export type AppMotionPref = "auto" | "full" | "reduced";

/** The two keys shown in the Motion switch, left to right. */
export type AppMotionChoice = "full" | "reduced";

export const APP_MOTION_CHOICES: readonly AppMotionChoice[] = ["full", "reduced"];

export const DEFAULT_APP_MOTION_PREF: AppMotionPref = "auto";

export interface AppMotionMeta {
  id: AppMotionChoice;
  label: string;
  /** One line describing the setting, used as tooltip, aria description and toast copy. */
  hint: string;
}

export const APP_MOTION_META: Record<AppMotionChoice, AppMotionMeta> = {
  full: {
    id: "full",
    label: "Full",
    hint: "All 3D depth, springs and transitions",
  },
  reduced: {
    id: "reduced",
    label: "Reduced",
    hint: "Fades only, with no 3D tilt, drift or page turns",
  },
};

/** Anything other than "full" or "reduced" falls back to "auto". */
export function parseAppMotionPref(value: unknown): AppMotionPref {
  return value === "full" || value === "reduced" ? value : "auto";
}

/** True when the operating system asks for reduced motion ("reduce", not "no-preference"). */
export function systemPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

interface NetworkHints {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Cheap hardware heuristic for low-end phones and PCs. Every signal is optional
 * (Safari/Firefox expose fewer than Chromium), so we only ever say "low-end"
 * when a signal we can read is clearly weak:
 *   - Save-Data is on (the visitor asked to save data → likely a slow/limited device),
 *   - 1–2 logical cores (very old or entry-level hardware),
 *   - ≤ 2 GB device memory (Chromium reports RAM in coarse buckets),
 *   - ≤ 4 cores AND ≤ 4 GB (typical budget phones, tablets and netbooks).
 * Desktops that do not report memory need 2 cores or fewer to be flagged.
 */
export function isLowEndDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: NetworkHints };
  const connection = nav.connection;
  if (connection?.saveData) return true;

  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 0;
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 0;

  if (cores > 0 && cores <= 2) return true;
  if (memory > 0 && memory <= 2) return true;
  if (cores > 0 && memory > 0 && cores <= 4 && memory <= 4) return true;
  return false;
}

/**
 * Resolve the effective reduced-motion flag from the stored preference, the OS
 * setting and the hardware hint. Mirrored by the inline boot script in
 * layout.tsx, which sets `data-motion="reduce"` before first paint.
 */
export function resolveReducedMotion(
  pref: AppMotionPref,
  context: { system: boolean; lowEnd: boolean },
): boolean {
  if (context.system) return true;
  if (pref === "reduced") return true;
  if (pref === "full") return false;
  return context.lowEnd;
}

/**
 * Read the persisted motion preference straight from localStorage. Only the
 * boot curtain uses this (it runs before Zustand has rehydrated the store);
 * everything else reads the store through `useAppReducedMotion()`.
 */
export function readStoredMotionPref(): AppMotionPref {
  if (typeof window === "undefined") return DEFAULT_APP_MOTION_PREF;
  try {
    const raw = window.localStorage.getItem(STORE_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_MOTION_PREF;
    const state = (JSON.parse(raw) as { state?: { motionPref?: unknown } }).state;
    return parseAppMotionPref(state?.motionPref);
  } catch {
    return DEFAULT_APP_MOTION_PREF;
  }
}
