"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";

const STEPS: Array<{ target: string; fallback?: string; title: string; copy: string }> = [
  {
    target: ".view-switch",
    // On a phone the preview is behind the Live preview tab, so point at that switch instead.
    fallback: ".mobile-switch",
    title: "Pick a layout",
    copy: "Choose one of seven layouts in the Live preview toolbar (open Live preview on a phone). The resume redraws instantly, and Print uses the layout you pick in Style.",
  },
  {
    target: ".editor-pane",
    title: "Write your content",
    copy: "Fill the sections in the Content tab. Drag a section header to reorder it, or press Alt + ↑ / ↓ on the active section. Every edit shows on the preview at once.",
  },
  {
    target: ".top-export-btn",
    title: "Export your CV",
    copy: "Open Export for PDF, Word, HTML, Markdown, plain text, or a JSON backup. A cover letter sits under the CV and prints on the next page in the same style. Use the Template button in the top bar to change layout or font at any time.",
  },
];

const CARD_GAP = 14;
const CARD_MAX_WIDTH = 330;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

function clampToViewport(box: Box, cardHeight: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(CARD_MAX_WIDTH, vw - 24);
  const anchorBottom = box.top + box.height + CARD_GAP;
  const anchorTop = box.top - CARD_GAP - cardHeight;
  const fitsBelow = anchorBottom + cardHeight <= vh - 12;
  const fitsAbove = anchorTop >= 12;
  let top = fitsBelow ? anchorBottom : fitsAbove ? anchorTop : Math.max(12, vh - cardHeight - 12);
  top = Math.min(Math.max(12, top), Math.max(12, vh - cardHeight - 12));
  const left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), Math.max(12, vw - width - 12));
  return { top, left };
}

/**
 * First-visit studio tour: three steps that point at the layout switcher, the
 * editor, and the Print button. Finishes or skips into localStorage so it runs once.
 * Sits outside the transformed workspace (fixed overlay with no transform on its root).
 */
export function OnboardingTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = STEPS[Math.min(step, STEPS.length - 1)];
  const last = step === STEPS.length - 1;

  const measure = useCallback(() => {
    if (!open) return;
    const selector = [current.target, current.fallback].filter(Boolean).join(", ");
    const target = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
      (element) => element.offsetParent !== null && element.getBoundingClientRect().width > 0,
    );
    if (!target) {
      setBox(null);
      setCardPos(null);
      return;
    }
    const rect = target.getBoundingClientRect();
    const pad = 6;
    const nextBox: Box = {
      top: Math.max(4, rect.top - pad),
      left: Math.max(4, rect.left - pad),
      width: Math.min(window.innerWidth - 8, rect.width + pad * 2),
      height: Math.min(window.innerHeight - 8, rect.height + pad * 2),
    };
    setBox(nextBox);
    const cardHeight = cardRef.current?.offsetHeight ?? 168;
    setCardPos(clampToViewport(nextBox, cardHeight));
  }, [open, current.target, current.fallback]);

  // Reset to the first step each time the tour opens.
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    const frame = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(frame);
  }, [open, measure, step]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    nextRef.current?.focus({ preventScroll: true });
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="tour-layer">
      {box ? (
        <div
          className="tour-ring"
          aria-hidden="true"
          style={{
            top: box.top,
            left: box.left,
            width: box.width,
            height: box.height,
          }}
        />
      ) : (
        <div className="tour-scrim" aria-hidden="true" />
      )}

      <div
        ref={cardRef}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-copy"
        style={cardPos ? { top: cardPos.top, left: cardPos.left } : undefined}
      >
        <div className="tour-head">
          <span className="tour-step">
            Step {step + 1} of {STEPS.length}
          </span>
          <button type="button" className="icon-btn icon-btn-xs tour-close" onClick={onClose} aria-label="Skip the studio tour">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <h2 id="tour-title" className="tour-title">
          {current.title}
        </h2>
        <p id="tour-copy" className="tour-copy">
          {current.copy}
        </p>
        <div className="tour-actions">
          <div className="tour-dots" aria-hidden="true">
            {STEPS.map((_, index) => (
              <span key={index} className={index === step ? "tour-dot is-active" : "tour-dot"} />
            ))}
          </div>
          {step > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeft size={13} aria-hidden="true" />
              Back
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
              Skip tour
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => (last ? onClose() : setStep((value) => value + 1))}
          >
            {last ? (
              <>
                Start editing
                <Check size={13} aria-hidden="true" />
              </>
            ) : (
              <>
                Next
                <ArrowRight size={13} aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
