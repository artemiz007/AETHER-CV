/**
 * Install-prompt capture store (Chromium only).
 *
 * `beforeinstallprompt` usually fires shortly after the page loads — and in
 * AETHER // CV the top bar (which owns the "Install App" button) is not
 * mounted until the 2.5 s boot curtain lifts, so a listener inside the button
 * could miss the event. This module listens from the moment the app root
 * mounts (`captureInstallPrompt()` is called by PwaRegistrar) and keeps the
 * captured event in a module-level variable until the button asks for it.
 *
 * Pure browser API wiring: no network, no storage, nothing sent anywhere.
 */

/** Chromium's `beforeinstallprompt` event (not in the DOM lib yet). */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
/** True once the app is running as an installed app or was installed in this tab. */
let installed = false;
let capturing = false;

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/**
 * Starts listening for the install prompt and for the display-mode signal.
 * Idempotent: calling it from several components attaches the listeners once.
 */
export function captureInstallPrompt(): void {
  if (capturing || typeof window === "undefined") return;
  capturing = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    // Hold the event so our own button can call prompt() later; without this
    // the browser shows its mini-infobar and the event can only be used once.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    emit();
  });

  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    emit();
  });

  const displayMode = window.matchMedia("(display-mode: standalone)");
  const syncDisplayMode = () => {
    if (displayMode.matches) {
      installed = true;
      deferredPrompt = null;
      emit();
    }
  };
  displayMode.addEventListener("change", syncDisplayMode);

  // When the root mounts while the boot curtain is still showing and the page
  // is loaded as an installed app, the capture effect only runs after
  // hydration — reading the media query there (never during render) is enough.
  if (displayMode.matches) {
    installed = true;
    deferredPrompt = null;
  }
}

/** Whether an install prompt is currently captured and the app is not installed yet. */
export function getInstallPromptSnapshot(): boolean {
  return deferredPrompt !== null && !installed;
}

/** Whether the app is already installed / running standalone. */
export function getInstalledSnapshot(): boolean {
  return installed;
}

/** Server render and first client render: nothing captured yet. */
export function getServerInstallPromptSnapshot(): boolean {
  return false;
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Shows Chromium's install dialog for the captured prompt and resolves with
 * the visitor's choice. The event is single-use, so it is dropped either way.
 */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  try {
    await event.prompt();
    const choice = await event.userChoice;
    deferredPrompt = null;
    emit();
    return choice.outcome;
  } catch {
    deferredPrompt = null;
    emit();
    return "unavailable";
  }
}

/** Test hook: resets module state (used by logic checks only). */
export function resetInstallPromptForTests(): void {
  deferredPrompt = null;
  installed = false;
  capturing = false;
  listeners.clear();
}
