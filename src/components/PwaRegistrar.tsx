"use client";

import { useEffect } from "react";
import { captureInstallPrompt } from "@/lib/installPrompt";

/**
 * PwaRegistrar — registers the app-shell service worker (`public/sw.js`)
 * and starts capturing Chromium's `beforeinstallprompt` event.
 *
 * - Capture starts on mount (not on first render) so a prompt that fires
 *   while the boot curtain is still up is held for the "Install App" button
 *   in the top bar, which only mounts afterwards. `captureInstallPrompt()` is
 *   idempotent and shared with the `useInstallPrompt` hook.
 * - Only in production builds: registering in `next dev` could keep stale dev
 *   chunks around, and the exported site is what gets installed.
 * - The worker URL carries the GitHub Pages base path when one is configured,
 *   so the exported `/AETHER-CV/` site registers `/AETHER-CV/sw.js` with
 *   scope `/AETHER-CV/` and the worker caches files under that scope.
 * - The worker only stores static app-shell files (HTML shell, icons, hashed
 *   JS/CSS/fonts). Resume data lives in localStorage and never passes through
 *   or is cached by the worker.
 * - Registration happens after the page `load` event so it never competes
 *   with the boot curtain, and failures (private mode, unsupported browser,
 *   plain-http origins) are ignored — the app keeps working without it.
 */
export function PwaRegistrar() {
  useEffect(() => {
    captureInstallPrompt();
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
    const scope = `${basePath}/`;
    const workerUrl = `${basePath}/sw.js`;

    const register = () => {
      navigator.serviceWorker
        .register(workerUrl, { scope, updateViaCache: "none" })
        .catch(() => undefined);
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
