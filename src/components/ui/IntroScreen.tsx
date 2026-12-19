"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Info, Layers, ScanSearch, ShieldCheck, Upload } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { APP_NAME, APP_VERSION } from "@/lib/design";
import { DEPTH, DURATIONS, EASINGS, SPRINGS, STAGGER } from "@/lib/motion/motion-tokens";

const HIGHLIGHTS = [
  { icon: Layers, title: "Three live layouts", copy: "Editorial, timeline, and matrix views of the same resume." },
  { icon: ScanSearch, title: "ATS analyzer", copy: "Keyword and readability scoring against a target role." },
  { icon: Upload, title: "Bring your resume", copy: "Import JSON, PDF, Word .docx, or plain text." },
  { icon: ShieldCheck, title: "Private by default", copy: "No account, no upload — saved in this browser." },
];

export function IntroScreen({
  open,
  instant = false,
  onEnter,
  onOpenAbout,
}: {
  open: boolean;
  /**
   * First open right after the boot curtain: the backdrop starts fully opaque so the
   * greeting takes over the screen immediately, while the card and highlights still
   * spring in. Replays from the brand or About fade the backdrop in over the studio.
   */
  instant?: boolean;
  onEnter: () => void;
  onOpenAbout: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEnter();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onEnter]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="intro-screen"
          role="dialog"
          aria-modal="true"
          aria-labelledby="intro-title"
          initial={{ opacity: instant ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DURATIONS.exit - 0.02, ease: EASINGS.in } }}
          transition={{ duration: DURATIONS.base }}
        >
          <div className="intro-grid" aria-hidden="true" />
          <div className="intro-glow" aria-hidden="true" />
          <div className="intro-floor" aria-hidden="true" />

          <motion.div
            className="intro-card"
            style={{ transformPerspective: DEPTH.perspective.overlay, transformOrigin: "50% 100%" }}
            initial={{ opacity: 0, y: 36, rotateX: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, rotateX: 6, scale: 0.97, transition: { duration: 0.2, ease: EASINGS.in } }}
            transition={SPRINGS.studio}
          >
            <div className="intro-brand">
              <BrandMark size={52} />
              <div className="intro-brand-copy">
                <span className="intro-eyebrow">
                  {APP_NAME} · v{APP_VERSION}
                </span>
                <h1 id="intro-title" className="intro-title">
                  Your career, rendered in <span className="intro-accent">real time.</span>
                </h1>
              </div>
            </div>

            <p className="intro-lede">
              A telemetry-driven resume studio. Edit on the left, watch the resume redraw on the right, score it
              against your target role, and export an ATS-friendly PDF — all in your browser, with nothing sent to a
              server.
            </p>

            <ul className="intro-highlights">
              {HIGHLIGHTS.map(({ icon: Icon, title, copy }, index) => (
                <motion.li
                  key={title}
                  className="intro-highlight"
                  style={{ transformPerspective: DEPTH.perspective.card, transformOrigin: "50% 100%" }}
                  initial={{ opacity: 0, y: 10, rotateX: 26, z: -30 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0, z: 0 }}
                  transition={{ delay: 0.16 + index * STAGGER.tight, duration: DURATIONS.slow, ease: EASINGS.out }}
                >
                  <span className="intro-highlight-icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  <span className="intro-highlight-copy">
                    <strong>{title}</strong>
                    <span>{copy}</span>
                  </span>
                </motion.li>
              ))}
            </ul>

            <div className="intro-actions">
              <button type="button" className="btn btn-primary intro-enter" onClick={onEnter} data-autofocus autoFocus>
                Enter the studio
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-ghost" onClick={onOpenAbout}>
                <Info size={15} aria-hidden="true" />
                About this project
              </button>
            </div>

            <p className="intro-foot">No account · No uploads · Saved in this browser</p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
