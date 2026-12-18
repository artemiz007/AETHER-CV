"use client";

import { motion } from "framer-motion";
import { MonitorDown } from "lucide-react";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import type { ToastTone } from "@/types/resume";

/**
 * InstallAppButton — a quiet "Install App" glass button in the top bar that
 * only exists when Chromium has offered an install prompt (desktop Chrome,
 * Edge, Chrome for Android) and the app is not already installed. It calls
 * the captured `beforeinstallprompt` event and reports the visitor's choice
 * as a toast. Renders nothing in browsers without install support.
 */
export function InstallAppButton({
  onNotify,
}: {
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const { canInstall, promptInstall } = useInstallPrompt();

  if (!canInstall) return null;

  const handleClick = async () => {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      onNotify(
        "AETHER // CV is installing. It opens in its own window and keeps working offline.",
        "success",
      );
    } else if (outcome === "dismissed") {
      onNotify("Install dismissed. You can install it later from your browser's address bar.", "info");
    }
  };

  return (
    <motion.button
      type="button"
      className="btn btn-ghost top-icon-btn install-btn"
      onClick={handleClick}
      whileHover={DETENTS.hoverSubtle}
      whileTap={DETENTS.press}
      transition={SPRINGS.detent}
      aria-label="Install AETHER // CV as an app"
      title="Install AETHER // CV as an app — opens in its own window and works offline"
    >
      <MonitorDown size={15} aria-hidden="true" />
      <span className="top-btn-label">Install App</span>
    </motion.button>
  );
}
