/**
 * First-visit studio tour flag. Kept outside the Zustand snapshot so it never
 * travels in a JSON export and "Clear all" never brings the tour back.
 */

/** localStorage key that records the studio tour was finished or skipped once. */
export const TOUR_STORAGE_KEY = "aether-cv-tour-v1";

/** True when the studio tour has not been seen in this browser yet. */
export function shouldShowTour(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) !== "seen";
  } catch {
    return true;
  }
}

/** Remembers that the tour was finished or skipped. No-op when storage is unavailable. */
export function markTourSeen(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "seen");
  } catch {
    /* storage unavailable: the tour simply shows again next time */
  }
}
