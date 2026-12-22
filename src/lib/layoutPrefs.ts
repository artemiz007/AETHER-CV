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

/** Editor column width in px (the preview takes the rest of the workspace). */
export const DEFAULT_EDITOR_WIDTH = 440;
export const MIN_EDITOR_WIDTH = 360;
/** The preview keeps at least 38% of the workspace: the editor column caps at 62%. */
export const MAX_EDITOR_WIDTH_PCT = 0.62;
export const SPLIT_STORAGE_KEY = "aether-cv-split-v1";

/** Parses a stored editor width. Returns null when missing or not a usable number. */
export function parseEditorWidth(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(Math.min(Math.max(num, MIN_EDITOR_WIDTH), 1600));
}

/** Reads the saved editor width. Returns null (use the default split) on a first visit or when storage fails. */
export function readEditorWidth(): number | null {
  try {
    return parseEditorWidth(window.localStorage.getItem(SPLIT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Saves the editor width. Storage failures are ignored: the split still works for this visit. */
export function writeEditorWidth(width: number): void {
  const safe = parseEditorWidth(width);
  if (safe === null) return;
  try {
    window.localStorage.setItem(SPLIT_STORAGE_KEY, String(safe));
  } catch {
    /* storage unavailable: the layout change still applies until reload */
  }
}
