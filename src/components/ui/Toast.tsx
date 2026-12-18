"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { DEPTH, OVERLAY_3D, SPRINGS } from "@/lib/motion/motion-tokens";
import type { ToastMessage } from "@/types/resume";

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  const Icon = toast?.tone === "error" ? AlertTriangle : toast?.tone === "success" ? CheckCircle2 : Info;
  return (
    <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            layout
            className={`toast toast-${toast.tone}`}
            role={toast.tone === "error" ? "alert" : "status"}
            style={{ transformPerspective: DEPTH.perspective.key, transformOrigin: "50% 100%" }}
            initial={OVERLAY_3D.toast.initial}
            animate={OVERLAY_3D.toast.animate}
            exit={OVERLAY_3D.toast.exit}
            transition={SPRINGS.studio}
          >
            <Icon size={17} className="toast-icon" aria-hidden="true" />
            <span className="toast-message">{toast.message}</span>
            <motion.button
              type="button"
              className="toast-close"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              whileTap={{ scale: 0.9 }}
              transition={SPRINGS.detent}
            >
              <X size={14} aria-hidden="true" />
            </motion.button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
