/**
 * Workspace layout preferences that are not part of the resume snapshot, so
 * they never travel in a JSON export or get wiped by Clear all.
 */

/** Which side of the workspace the editor pane sits on. */
export type EditorSide = "left" | "right";

/** localStorage key for the left/right hand preference. */
export const HAND_STORAGE_KEY = "aether-cv-hand-v1";

/** Anything other than the stored word "right" falls back to the default left-handed layout. */
export function parseEditorSide(value: unknown): EditorSide {
  return value === "right" ? "right" : "left";
}

/** Reads the saved hand preference. Returns "left" on a first visit or when storage is unavailable. */
export function readEditorSide(): EditorSide {
  try {
    return parseEditorSide(window.localStorage.getItem(HAND_STORAGE_KEY));
  } catch {
    return "left";
  }
}

/** Saves the hand preference. Storage failures (private mode) are ignored: the switch still works for this visit. */
export function writeEditorSide(side: EditorSide): void {
  try {
    window.localStorage.setItem(HAND_STORAGE_KEY, side);
  } catch {
    /* storage unavailable: the layout change still applies until reload */
  }
}
