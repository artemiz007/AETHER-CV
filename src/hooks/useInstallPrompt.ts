"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  captureInstallPrompt,
  getInstallPromptSnapshot,
  getInstalledSnapshot,
  getServerInstallPromptSnapshot,
  promptInstall,
  subscribeInstallPrompt,
  type InstallOutcome,
} from "@/lib/installPrompt";

export type { BeforeInstallPromptEvent, InstallOutcome } from "@/lib/installPrompt";

/**
 * useInstallPrompt — exposes Chromium's install prompt to a quiet "Install App"
 * button.
 *
 * - The `beforeinstallprompt` event is captured by `src/lib/installPrompt.ts`
 *   as soon as the app root mounts (see PwaRegistrar), so it cannot be missed
 *   while the 2.5 s boot curtain is up. This hook only subscribes to that
 *   store through `useSyncExternalStore`, whose server snapshot is `false`, so
 *   server-rendered HTML and the first client render always match (no button
 *   until a prompt has actually been captured).
 * - `canInstall` is true only while a prompt is captured and the app is not
 *   already running installed (`display-mode: standalone` or `appinstalled`).
 * - `promptInstall()` shows the browser's dialog and resolves with the
 *   visitor's choice ("accepted" | "dismissed" | "unavailable"). The captured
 *   event is single-use and is dropped after one call.
 * - Nothing here talks to the network or stores anything.
 */
export function useInstallPrompt() {
  // Listen for the prompt from the moment this hook is used (idempotent with PwaRegistrar).
  useEffect(() => {
    captureInstallPrompt();
  }, []);

  const canInstall = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstallPromptSnapshot,
    getServerInstallPromptSnapshot,
  );
  const isInstalled = useSyncExternalStore(
    subscribeInstallPrompt,
    getInstalledSnapshot,
    getServerInstallPromptSnapshot,
  );

  return { canInstall, isInstalled, promptInstall };
}
