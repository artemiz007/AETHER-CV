"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileUp,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { useAppReducedMotion } from "@/components/motion/MotionProvider";
import { Switch } from "@/components/ui/FormControls";
import { BrandMark } from "./BrandMark";
import { ViewThumb } from "@/components/editor/DesignDeck";
import { readBackupPrefs, setBackupAuto } from "@/lib/backupPrefs";
import { APP_NAME, FONT_OPTIONS, PAPER_IDS, PAPER_OPTIONS, fontStack } from "@/lib/design";
import { IMPORT_ACCEPT } from "@/lib/importResume";
import { DURATIONS, EASINGS, SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { FontId, PaperSize, ViewMode } from "@/types/resume";

export type OnboardingStep = "welcome" | "template" | "typography" | "starter";

export const ONBOARDING_STEPS: Array<{ id: OnboardingStep; label: string }> = [
  { id: "welcome", label: "Welcome" },
  { id: "template", label: "Template" },
  { id: "typography", label: "Typography" },
  { id: "starter", label: "Starter Data" },
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type TemplateAts = "safe" | "visual";

const TEMPLATE_CARDS: Array<{
  id: ViewMode;
  name: string;
  blurb: string;
  ats: TemplateAts;
  badge: string;
  tags: string[];
}> = [
  {
    id: "editorial",
    name: "ATS Strict Single-Column",
    blurb: "Clear headings, one reading column, no tables. The safest pick for parsers.",
    ats: "safe",
    badge: "ATS 100% Safe",
    tags: ["Single column", "Parser-safe", "Classic"],
  },
  {
    id: "ledger",
    name: "Executive Clean",
    blurb: "Ruled header, centred name and steady rhythm for senior and leadership roles.",
    ats: "safe",
    badge: "ATS 100% Safe",
    tags: ["Single column", "Executive", "Ruled"],
  },
  {
    id: "chronicle",
    name: "Modern Technical",
    blurb: "A role timeline with crisp dates for engineering, data and product careers.",
    ats: "safe",
    badge: "ATS 100% Safe",
    tags: ["Timeline", "Technical", "Mono dates"],
  },
  {
    id: "spotlight",
    name: "Compact Two-Column",
    blurb: "Photo-led sidebar with skills and contacts beside the main story.",
    ats: "visual",
    badge: "Visual / Low-ATS Risk",
    tags: ["Two column", "Photo sidebar", "Visual"],
  },
  {
    id: "matrix",
    name: "Creative Accent",
    blurb: "Bento grid built around outcomes and headline numbers.",
    ats: "visual",
    badge: "Visual / Low-ATS Risk",
    tags: ["Grid", "Creative", "Accent"],
  },
];

const CURATED_FONTS: Array<{ id: FontId; note: string; ats: string; role: string }> = [
  { id: "inter", note: "Neutral modern sans. Crisp on screen and in PDF.", ats: "Print-safe · ATS plain text", role: "Primary sans" },
  { id: "manrope", note: "Clean humanist sans for a warmer, friendlier tone.", ats: "Print-safe · ATS plain text", role: "Humanist sans" },
  { id: "plex", note: "IBM Plex Sans: technical humanist sans with clear numerals.", ats: "Print-safe · ATS plain text", role: "Technical sans" },
  { id: "sourceserif", note: "Source Serif 4: readable editorial serif for leaders and researchers.", ats: "Print-safe · embedded serif", role: "Editorial serif" },
  { id: "lora", note: "Lora: warm editorial serif with strong paragraph texture.", ats: "Print-safe · embedded serif", role: "Warm serif" },
  { id: "mono", note: "JetBrains Mono: use for dates, labels and metadata accents.", ats: "Print-safe · accents & metadata", role: "Mono accent" },
  { id: "grotesk", note: "Space Grotesk: geometric display sans with personality.", ats: "Print-safe · ATS plain text", role: "Display sans" },
  { id: "fraunces", note: "Fraunces: expressive display serif for creative fields.", ats: "Print-safe · embedded serif", role: "Display serif" },
  { id: "georgia", note: "Georgia: classic system serif with no font download needed.", ats: "Print-safe · system serif", role: "System serif" },
];

const FONT_LABEL = new Map(FONT_OPTIONS.map((option) => [option.id, option.label]));

const DEMO = {
  name: "Maya Chen",
  role: "Senior Product Engineer · Payments & Platform",
  contacts: ["maya.chen@example.dev", "+1 (415) 555-0148", "mayachen.dev", "linkedin.com/in/mayachen"],
  bullets: [
    "Led the rebuild of the merchant checkout in TypeScript and React, lifting conversion 18% and cutting p95 latency from 1.4s to 420ms.",
    "Architected an event-driven ledger service in Go and Kafka that processes 2.4M transactions per day at 99.98% uptime.",
  ],
  skills: ["TypeScript", "Go", "React", "AWS", "Kubernetes", "PostgreSQL"],
};

const HERO_WORDS = "A sharper CV. ATS-safe by design.".split(" ");

const HERO_CALLOUTS = [
  {
    icon: ShieldCheck,
    title: "ATS accuracy first",
    copy: "Real headings, selectable text, and print-safe layouts that parsers can read.",
  },
  {
    icon: Sparkles,
    title: "Four short steps",
    copy: "Pick a template, a font, and starter content. The live studio opens with your choices applied.",
  },
  {
    icon: Lock,
    title: "Local-first & private",
    copy: "No account and no upload. Everything is stored in this browser.",
  },
];

const STEP_ORDER: OnboardingStep[] = ["welcome", "template", "typography", "starter"];

type StarterKind = "sample" | "blank" | "upload";

/**
 * Guided multi-step onboarding wizard: Welcome -> Template -> Typography -> Starter Data -> Editor.
 * The studio is the fifth step; finishing or skipping hands over to it. Everything is local.
 */
export function OnboardingWizard({
  open,
  step,
  onStepChange,
  onFinish,
  onSkip,
  onUploadFile,
  onPasteText,
}: {
  open: boolean;
  step: OnboardingStep;
  onStepChange: (step: OnboardingStep) => void;
  onFinish: () => void;
  onSkip: (reason: "skip" | "resume") => void;
  onUploadFile: (file: File) => Promise<void> | void;
  onPasteText: (text: string) => void;
}) {
  const design = useResumeStore((state) => state.design);
  const onboardingCompleted = useResumeStore((state) => state.onboardingCompleted);
  const setSelectedTemplate = useResumeStore((state) => state.setSelectedTemplate);
  const setSelectedFont = useResumeStore((state) => state.setSelectedFont);
  const setPaperSize = useResumeStore((state) => state.setPaperSize);
  const loadSample = useResumeStore((state) => state.loadSample);
  const clearAll = useResumeStore((state) => state.clearAll);

  const reduceMotion = useAppReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stepIndex = STEP_ORDER.indexOf(step);

  const [filter, setFilter] = useState<"all" | TemplateAts>("all");
  const [previewFont, setPreviewFont] = useState<FontId>(design.fontFamily);
  const [demoMode, setDemoMode] = useState<"screen" | "print">("screen");
  const [starter, setStarter] = useState<StarterKind>("sample");
  const [pasteText, setPasteText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [autoBackup, setAutoBackup] = useState(false);
  const [autoBackupReady, setAutoBackupReady] = useState(false);

  useEffect(() => {
    setPreviewFont(design.fontFamily);
  }, [design.fontFamily]);

  useEffect(() => {
    if (!open) return;
    const prefs = readBackupPrefs();
    setAutoBackup(prefs.auto);
    setAutoBackupReady(true);
  }, [open]);

  const visibleTemplates = useMemo(
    () => (filter === "all" ? TEMPLATE_CARDS : TEMPLATE_CARDS.filter((card) => card.ats === filter)),
    [filter],
  );

  const goNext = useCallback(() => {
    if (step === "welcome") onStepChange("template");
    else if (step === "template") onStepChange("typography");
    else if (step === "typography") onStepChange("starter");
    else onFinish();
  }, [step, onStepChange, onFinish]);

  const goBack = useCallback(() => {
    if (stepIndex > 0) onStepChange(STEP_ORDER[stepIndex - 1]);
  }, [stepIndex, onStepChange]);

  // Focus the primary action for the current step, lock page scroll and keep Tab inside the overlay.
  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const preferred =
        panel.querySelector<HTMLElement>("[data-autofocus]") ?? panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      preferred?.focus({ preventScroll: true });
    }, 40);

    const isTyping = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    };

    const onKey = (event: KeyboardEvent) => {
      // A modal (for example the import review dialog) above the wizard owns keys while open.
      if (document.querySelector(".modal-backdrop")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onSkip(onboardingCompleted ? "resume" : "skip");
        return;
      }
      if (event.key === "ArrowLeft" && !isTyping(event.target)) {
        event.preventDefault();
        if (stepIndex > 0) onStepChange(STEP_ORDER[stepIndex - 1]);
        return;
      }
      if (event.key === "ArrowRight" && !isTyping(event.target)) {
        event.preventDefault();
        if (step === "starter") return;
        onStepChange(STEP_ORDER[Math.min(stepIndex + 1, STEP_ORDER.length - 1)]);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.offsetParent !== null,
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !panel.contains(active)) {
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
    };
  }, [open, step, stepIndex, onboardingCompleted, onSkip, onStepChange]);

  const handleUpload = async (file: File | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    setUploadName(file.name);
    setStarter("upload");
    try {
      await onUploadFile(file);
    } finally {
      setUploading(false);
    }
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    void handleUpload(file);
  };

  const handlePasteImport = () => {
    if (!pasteText.trim()) return;
    onPasteText(pasteText);
  };

  const handlePaper = (paper: PaperSize) => setPaperSize(paper);

  const handleAutoBackup = (checked: boolean) => {
    setAutoBackup(checked);
    setBackupAuto(checked);
  };

  if (!open) return null;

  const skipLabel = onboardingCompleted ? "Back to editor" : "Skip setup";

  return (
    <motion.div
      className="onb-screen"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : DURATIONS.base }}
    >
      <div className="onb-ambient" aria-hidden="true">
        <span className="onb-mesh onb-mesh-a" />
        <span className="onb-mesh onb-mesh-b" />
        <span className="onb-mesh onb-mesh-c" />
      </div>

      <motion.div
        ref={panelRef}
        className="onb-panel"
        tabIndex={-1}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={reduceMotion ? { duration: 0.01 } : SPRINGS.studio}
      >
        <header className="onb-head">
          <div className="onb-brand">
            <BrandMark size={32} />
            <span className="onb-eyebrow">{APP_NAME} · Setup</span>
          </div>

          <nav className="onb-stepper" aria-label="Onboarding steps">
            {ONBOARDING_STEPS.map((item, index) => {
              const active = step === item.id;
              const done = index < stepIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={cn("onb-step", active && "is-active", done && "is-done")}
                  aria-current={active ? "step" : undefined}
                  onClick={() => onStepChange(item.id)}
                >
                  {active ? (
                    <motion.span
                      layoutId="onb-step-pill"
                      className="onb-step-pill"
                      transition={reduceMotion ? { duration: 0 } : SPRINGS.studio}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="onb-step-num" aria-hidden="true">
                    {done ? <Check size={11} /> : index + 1}
                  </span>
                  <span className="onb-step-label">{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="onb-step onb-step-final"
              title="Go to the editor"
              onClick={onFinish}
            >
              <span className="onb-step-num" aria-hidden="true">
                <ArrowRight size={11} />
              </span>
              <span className="onb-step-label">Editor</span>
            </button>
          </nav>
        </header>

        <div className="onb-body">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              className={cn("onb-view", `onb-view-${step}`)}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 22 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
              transition={{ duration: reduceMotion ? 0.01 : DURATIONS.base, ease: EASINGS.out }}
            >
              {step === "welcome" ? (
                <div className="onb-welcome">
                  <span className="onb-private-badge">
                    <Lock size={13} aria-hidden="true" />
                    Local-first &amp; private — stored only in this browser
                  </span>
                  <h1 id="onboarding-title" className="onb-hero-title">
                    {HERO_WORDS.map((word, index) => (
                      <motion.span
                        key={`${word}-${index}`}
                        className="onb-word"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: reduceMotion ? 0 : 0.08 + index * 0.05,
                          duration: reduceMotion ? 0.01 : DURATIONS.slow,
                          ease: EASINGS.out,
                        }}
                      >
                        {word}{" "}
                      </motion.span>
                    ))}
                  </h1>
                  <motion.p
                    className="onb-hero-lede"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduceMotion ? 0 : 0.3, duration: reduceMotion ? 0.01 : DURATIONS.slow, ease: EASINGS.out }}
                  >
                    Answer four quick questions, then edit in the live studio. Your template, typeface, paper size and
                    starter content are ready the moment the editor opens.
                  </motion.p>

                  <ul className="onb-callouts">
                    {HERO_CALLOUTS.map(({ icon: Icon, title, copy }, index) => (
                      <motion.li
                        key={title}
                        className="onb-callout"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          delay: reduceMotion ? 0 : 0.38 + index * 0.07,
                          duration: reduceMotion ? 0.01 : DURATIONS.slow,
                          ease: EASINGS.out,
                        }}
                      >
                        <span className="onb-callout-icon" aria-hidden="true">
                          <Icon size={16} />
                        </span>
                        <span className="onb-callout-copy">
                          <strong>{title}</strong>
                          <span>{copy}</span>
                        </span>
                      </motion.li>
                    ))}
                  </ul>

                  <div className="onb-hero-actions">
                    {onboardingCompleted ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary onb-cta"
                          onClick={() => onSkip("resume")}
                          data-autofocus
                        >
                          Resume Editing
                          <ArrowRight size={16} aria-hidden="true" />
                        </button>
                        <button type="button" className="btn btn-outline" onClick={() => onStepChange("template")}>
                          Change Template / Font
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary onb-cta"
                          onClick={() => onStepChange("template")}
                          data-autofocus
                        >
                          Start Building
                          <ArrowRight size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline onb-cta"
                          onClick={() => {
                            setStarter("upload");
                            onStepChange("starter");
                          }}
                        >
                          <Upload size={15} aria-hidden="true" />
                          Import Existing CV
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : null}

              {step === "template" ? (
                <div className="onb-template">
                  <div className="onb-step-head">
                    <span className="onb-step-eyebrow">Step 2 · Template style</span>
                    <h1 id="onboarding-title" className="onb-title">
                      Pick the layout you want to start from
                    </h1>
                    <p className="onb-hint">
                      Badges mark the layout&apos;s ATS risk. Single-column templates keep every heading and bullet in
                      a parser-friendly order.
                    </p>
                  </div>

                  <div className="onb-filters" role="group" aria-label="Filter templates by ATS compatibility">
                    {(
                      [
                        ["all", "All templates"],
                        ["safe", "ATS 100% Safe"],
                        ["visual", "Visual / Low-ATS Risk"],
                      ] as Array<[typeof filter, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={cn("onb-filter", filter === id && "is-active")}
                        aria-pressed={filter === id}
                        onClick={() => setFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="onb-template-grid" role="group" aria-label="Template cards">
                    {visibleTemplates.map((card) => {
                      const active = design.template === card.id;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          className={cn("onb-template-card", active && "is-active")}
                          aria-pressed={active}
                          onClick={() => setSelectedTemplate(card.id)}
                          data-autofocus={active ? true : undefined}
                        >
                          <span className="onb-template-preview">
                            <ViewThumb view={card.id} />
                          </span>
                          <span className="onb-template-copy">
                            <span className={cn("onb-ats-badge", card.ats === "safe" ? "is-safe" : "is-risk")}>
                              {card.ats === "safe" ? (
                                <ShieldCheck size={11} aria-hidden="true" />
                              ) : (
                                <AlertTriangle size={11} aria-hidden="true" />
                              )}
                              {card.badge}
                            </span>
                            <span className="onb-template-name">{card.name}</span>
                            <span className="onb-template-blurb">{card.blurb}</span>
                            <span className="onb-template-tags">
                              {card.tags.map((tag) => (
                                <span key={tag} className="onb-tag">
                                  {tag}
                                </span>
                              ))}
                            </span>
                          </span>
                          {active ? (
                            <motion.span
                              layoutId="onb-choice-check"
                              className="onb-check"
                              transition={reduceMotion ? { duration: 0 } : SPRINGS.studio}
                              aria-hidden="true"
                            >
                              <Check size={12} />
                            </motion.span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  <p className="onb-note">
                    Two more layouts (Meridian, Atelier) are in Style → Layout inside the editor. You can switch any time.
                  </p>
                </div>
              ) : null}

              {step === "typography" ? (
                <div className="onb-typography">
                  <div className="onb-step-head">
                    <span className="onb-step-eyebrow">Step 3 · Typography</span>
                    <h1 id="onboarding-title" className="onb-title">
                      Choose a typeface and see it on a real snippet
                    </h1>
                    <p className="onb-hint">
                      Hover or focus a font to preview it instantly. Click to keep it for the resume.
                    </p>
                  </div>

                  <div className="onb-type-layout">
                    <div className="onb-font-list" role="group" aria-label="Typeface choices">
                      {CURATED_FONTS.map((font) => {
                        const option = FONT_OPTIONS.find((item) => item.id === font.id);
                        const label = FONT_LABEL.get(font.id) ?? font.id;
                        const active = design.fontFamily === font.id;
                        const previewing = previewFont === font.id;
                        return (
                          <button
                            key={font.id}
                            type="button"
                            className={cn("onb-font-card", active && "is-active", previewing && "is-previewing")}
                            aria-pressed={active}
                            onClick={() => setSelectedFont(font.id)}
                            onMouseEnter={() => setPreviewFont(font.id)}
                            onMouseLeave={() => setPreviewFont(design.fontFamily)}
                            onFocus={() => setPreviewFont(font.id)}
                            onBlur={() => setPreviewFont(design.fontFamily)}
                            data-autofocus={active ? true : undefined}
                          >
                            <span
                              className="onb-font-sample"
                              style={{ fontFamily: option ? fontStack(option.id) : undefined }}
                              aria-hidden="true"
                            >
                              Aa
                            </span>
                            <span className="onb-font-copy">
                              <span className="onb-font-name">{label}</span>
                              <span className="onb-font-note">{font.note}</span>
                              <span className="onb-font-ats">
                                <ShieldCheck size={11} aria-hidden="true" />
                                {font.ats}
                              </span>
                            </span>
                            <span className="onb-font-role">{font.role}</span>
                            {active ? (
                              <span className="onb-check" aria-hidden="true">
                                <Check size={12} />
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    <div className="onb-type-preview">
                      <div className="onb-preview-head">
                        <span className="onb-preview-caption" aria-live="polite">
                          Previewing · {FONT_LABEL.get(previewFont) ?? previewFont}
                        </span>
                        <div className="segmented seg-2 onb-demo-toggle" role="group" aria-label="Preview mode">
                          {(["screen", "print"] as const).map((mode) => {
                            const active = demoMode === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                className={cn("segmented-btn", active && "is-active")}
                                aria-pressed={active}
                                onClick={() => setDemoMode(mode)}
                              >
                                {active ? <span className="segmented-pill" aria-hidden="true" /> : null}
                                <span>{mode === "screen" ? "Screen View" : "Print/PDF Preview"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div
                        className={cn("onb-demo", demoMode === "print" ? "is-print" : "is-screen")}
                        style={{ fontFamily: fontStack(previewFont) }}
                      >
                        <div className="onb-demo-name">{DEMO.name}</div>
                        <div className="onb-demo-role">{DEMO.role}</div>
                        <div className="onb-demo-contacts">
                          {DEMO.contacts.map((contact) => (
                            <span key={contact}>{contact}</span>
                          ))}
                        </div>
                        <div className="onb-demo-section">
                          <span className="onb-demo-section-title">Experience</span>
                          <ul className="onb-demo-bullets">
                            {DEMO.bullets.map((bullet) => (
                              <li key={bullet}>{bullet}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="onb-demo-section">
                          <span className="onb-demo-section-title">Skills</span>
                          <div className="onb-demo-skills">
                            {DEMO.skills.map((skill) => (
                              <span key={skill}>{skill}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <p className="onb-note">
                        Both views use the same real text and font. The Print/PDF preview shows the white page with print
                        margins.
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              {step === "starter" ? (
                <div className="onb-starter">
                  <div className="onb-step-head">
                    <span className="onb-step-eyebrow">Step 4 · Starter &amp; automation (optional)</span>
                    <h1 id="onboarding-title" className="onb-title">
                      Start from a blank page, a sample role, or your own CV
                    </h1>
                    <p className="onb-hint">
                      You can change any of this later in the editor. Files are read in this browser only.
                    </p>
                  </div>

                  <div className="onb-starter-grid" role="group" aria-label="Starter content">
                    <button
                      type="button"
                      className={cn("onb-starter-card", starter === "blank" && "is-active")}
                      aria-pressed={starter === "blank"}
                      onClick={() => {
                        setStarter("blank");
                        clearAll();
                      }}
                    >
                      <span className="onb-starter-title">Blank Resume</span>
                      <span className="onb-starter-copy">Empty sections and no target job. Write from scratch.</span>
                      {starter === "blank" ? (
                        <span className="onb-check" aria-hidden="true">
                          <Check size={12} />
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className={cn("onb-starter-card", starter === "sample" && "is-active")}
                      aria-pressed={starter === "sample"}
                      onClick={() => {
                        setStarter("sample");
                        loadSample();
                      }}
                    >
                      <span className="onb-starter-title">Sample Role Preset</span>
                      <span className="onb-starter-copy">
                        A filled product-engineer example with metrics, roles, projects and a target job.
                      </span>
                      {starter === "sample" ? (
                        <span className="onb-check" aria-hidden="true">
                          <Check size={12} />
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className={cn("onb-starter-card", starter === "upload" && "is-active")}
                      aria-pressed={starter === "upload"}
                      onClick={() => setStarter("upload")}
                    >
                      <span className="onb-starter-title">Upload / Paste File</span>
                      <span className="onb-starter-copy">
                        PDF, Word .docx, JSON, Markdown, text, HTML, or an image (OCR).
                      </span>
                      {starter === "upload" ? (
                        <span className="onb-check" aria-hidden="true">
                          <Check size={12} />
                        </span>
                      ) : null}
                    </button>
                  </div>

                  {starter === "upload" ? (
                    <div className="onb-upload-panel">
                      <div className="onb-upload-row">
                        <input
                          ref={fileInputRef}
                          id="onboarding-import-input"
                          type="file"
                          accept={IMPORT_ACCEPT}
                          className="visually-hidden"
                          tabIndex={-1}
                          onChange={handleFileInput}
                        />
                        <button
                          type="button"
                          className="btn btn-outline"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <FileUp size={15} aria-hidden="true" />
                          {uploading ? "Reading file…" : "Choose a file"}
                        </button>
                        <span className="onb-upload-hint">
                          {uploadName
                            ? uploading
                              ? `Reading ${uploadName}…`
                              : `${uploadName} sent to the import review (check the dialog, then finish here).`
                            : ".pdf, .docx, .json, .md, .txt, .html, or .png/.jpg/.webp (OCR)"}
                        </span>
                      </div>
                      <div className="onb-paste">
                        <label className="visually-hidden" htmlFor="onboarding-paste">
                          Paste resume text
                        </label>
                        <textarea
                          id="onboarding-paste"
                          className="textarea"
                          rows={4}
                          value={pasteText}
                          placeholder="Or paste your resume text here…"
                          onChange={(event) => setPasteText(event.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={!pasteText.trim()}
                          onClick={handlePasteImport}
                        >
                          Import pasted text
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="onb-starter-options">
                    <div className="onb-option-block">
                      <div className="onb-option-head">
                        <span className="onb-option-title" id="onb-paper-label">
                          Paper size
                        </span>
                        <span className="onb-option-hint">Used by the preview and the printed PDF.</span>
                      </div>
                      <div className="segmented seg-2" role="group" aria-labelledby="onb-paper-label">
                        {PAPER_IDS.map((id) => {
                          const active = design.paperSize === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              className={cn("segmented-btn", active && "is-active")}
                              aria-pressed={active}
                              onClick={() => handlePaper(id)}
                            >
                              {active ? <span className="segmented-pill" aria-hidden="true" /> : null}
                              <span>
                                {PAPER_OPTIONS[id].label}
                                {id === "a4" ? " · 210 × 297 mm" : " · 8.5 × 11 in"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="onb-option-block">
                      <div className="onb-option-head">
                        <span className="onb-option-title" id="onb-auto-backup-label">
                          Automation
                        </span>
                        <span className="onb-option-hint">Optional. Keep a weekly JSON backup on this device.</span>
                      </div>
                      <div className="toggle-row toggle-row-compact">
                        <div>
                          <span className="toggle-title">Auto-backup on open</span>
                          <span className="toggle-hint">
                            Download a JSON backup when the last one is 7 or more days old.
                          </span>
                        </div>
                        <Switch
                          checked={autoBackupReady ? autoBackup : false}
                          onChange={handleAutoBackup}
                          label="Download a JSON backup automatically every 7 days"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="onb-actions">
          <div className="onb-actions-left">
            {stepIndex > 0 ? (
              <button type="button" className="btn btn-ghost" onClick={goBack}>
                <ArrowLeft size={15} aria-hidden="true" />
                Back
              </button>
            ) : null}
          </div>
          <div className="onb-actions-right">
            <button type="button" className="btn btn-ghost" onClick={() => onSkip(onboardingCompleted ? "resume" : "skip")}>
              {skipLabel}
            </button>
            {step !== "welcome" ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={step === "starter" ? onFinish : goNext}
                data-autofocus
              >
                {step === "starter" ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    Enter the editor
                  </>
                ) : (
                  <>
                    {step === "template" ? "Continue to typography" : "Continue to starter data"}
                    <ArrowRight size={15} aria-hidden="true" />
                  </>
                )}
              </button>
            ) : null}
          </div>
        </footer>
      </motion.div>
    </motion.div>
  );
}
