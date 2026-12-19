/**
 * First-visit intro flag. Kept outside the Zustand snapshot so it never travels
 * in a JSON export and "Clear all" never brings the greeting back.
 */

/** localStorage key that records the intro greeting has been dismissed once. */
export const INTRO_STORAGE_KEY = "aether-cv-intro-v1";

/**
 * True when the intro greeting has not been dismissed in this browser yet.
 * Any value other than "seen", or storage that throws (private mode, blocked
 * site data), counts as a first visit so the greeting is shown.
 */
export function shouldShowIntro(): boolean {
  try {
    return window.localStorage.getItem(INTRO_STORAGE_KEY) !== "seen";
  } catch {
    return true;
  }
}

/** Remembers that the greeting was dismissed. No-op when storage is unavailable. */
export function markIntroSeen(): void {
  try {
    window.localStorage.setItem(INTRO_STORAGE_KEY, "seen");
  } catch {
    /* storage unavailable (private mode): the intro simply shows again next time */
  }
}
