"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Info, Layers, ScanSearch, ShieldCheck, Upload } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { APP_NAME, APP_VERSION } from "@/lib/design";
import { DEPTH, DURATIONS, EASINGS, SPRINGS, STAGGER } from "@/lib/motion/motion-tokens";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Seven live layouts",
    copy: "Editorial, chronicle, matrix, spotlight, ledger, meridian, and atelier views of the same resume.",
  },
  { icon: ScanSearch, title: "ATS analyzer", copy: "Keyword and readability scoring against a target role." },
  { icon: Upload, title: "Bring your resume", copy: "Import JSON, PDF, Word .docx, or plain text." },
  { icon: ShieldCheck, title: "Private by default", copy: "No account, no upload — saved in this browser." },
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const cardRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;

  // Capture the invoking element before autoFocus lands on the Enter button.
  if (open && !wasOpenRef.current) {
    wasOpenRef.current = true;
    openerRef.current =
      typeof document !== "undefined" && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  } else if (!open && wasOpenRef.current) {
    wasOpenRef.current = false;
  }

  useEffect(() => {
    if (!open) return;
    // autoFocus can be undone by StrictMode's mount/cleanup replay (and by a closing About
    // dialog returning focus), so land focus on the primary action after the commit settles.
    const focusTimer = window.setTimeout(() => {
      const currentCard = cardRef.current;
      if (!currentCard) return;
      if (document.activeElement instanceof HTMLElement && currentCard.contains(document.activeElement)) return;
      const preferred =
        currentCard.querySelector<HTMLElement>("[data-autofocus]") ??
        currentCard.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      preferred?.focus({ preventScroll: true });
    }, 0);

    const onKey = (event: KeyboardEvent) => {
      // While a modal is present (for example during its exit animation) it owns Tab and Escape;
      // otherwise the intro would pull focus back behind the dialog or close both layers at once.
      if (document.querySelector(".modal-backdrop")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onEnter();
        return;
      }
      if (event.key !== "Tab") return;
      const currentCard = cardRef.current;
      if (!currentCard) return;
      const items = Array.from(currentCard.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !currentCard.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      // StrictMode replays effects while the intro is still open; do not move focus then.
      if (openRef.current) return;
      // A modal closing above the intro (e.g. About → Replay intro) returns focus to its own opener.
      if (document.querySelector(".modal-backdrop")) return;
      // Return focus to the opener, or the brand button when the intro took over a fresh page.
      const opener = openerRef.current;
      const fallback = document.querySelector<HTMLElement>(".brand-btn");
      const target =
        opener && opener !== document.body && document.contains(opener) && !opener.closest(".intro-screen")
          ? opener
          : fallback;
      target?.focus({ preventScroll: true });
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
          <div className="intro-backdrop" aria-hidden="true">
            <div className="intro-grid" />
            <div className="intro-glow" />
            <div className="intro-floor" />
          </div>

          <motion.div
            ref={cardRef}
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
              A telemetry-driven resume studio. Write in the editor, watch the resume redraw beside it, score it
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
