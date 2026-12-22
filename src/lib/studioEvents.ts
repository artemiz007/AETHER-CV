/** Tiny window-event bridge so the command palette can trigger canvas actions. */
export const FIT_PAGES_EVENT = "aether:fit-pages";

export function requestFitPages(pages: 1 | 2): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(FIT_PAGES_EVENT, { detail: { pages } }));
}
