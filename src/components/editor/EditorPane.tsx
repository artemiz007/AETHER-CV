"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  RefreshCw,
  Rows3,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AtsPanel } from "@/components/editor/AtsPanel";
import { DesignDeck } from "@/components/editor/DesignDeck";
import { EducationForm } from "@/components/editor/EducationForm";
import { ExperienceForm } from "@/components/editor/ExperienceForm";
import { IdentityForm } from "@/components/editor/IdentityForm";
import { MetricsForm } from "@/components/editor/MetricsForm";
import { ProjectsForm } from "@/components/editor/ProjectsForm";
import { SkillsForm } from "@/components/editor/SkillsForm";
import { SummaryForm } from "@/components/editor/SummaryForm";
import type { DeleteRequest } from "@/components/editor/deleteRequest";
import { SECTION_META } from "@/lib/design";
import { countWords, isSectionEmpty } from "@/lib/resumeDisplay";
import { cn, truncate } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type {
  AnalyzerIssue,
  AtsReport,
  EnhanceRequest,
  ResumeData,
  SectionId,
  ToastTone,
} from "@/types/resume";

const SPRING = { type: "spring" as const, stiffness: 380, damping: 32, mass: 0.8 };

type AccordionId = "identity" | SectionId;
export type EditorTab = "content" | "ats";

const SECTION_ACCORDION_ORDER: AccordionId[] = [
  "summary",
  "metrics",
  "experience",
  "projects",
  "education",
  "skills",
];

function sectionMeta(data: ResumeData, id: AccordionId): { index: string; title: string; meta: string } {
  if (id === "identity") {
    return {
      index: "00",
      title: "Identity",
      meta: data.profile.fullName.trim() || "Name, contact & links",
    };
  }
  const base = SECTION_META[id];
  let meta = "";
  let count = 0;
  switch (id) {
    case "summary":
      count = countWords(data.profile.summary);
      meta = count > 0 ? `${count} words` : "Empty";
      break;
    case "metrics":
      count = data.metrics.length;
      meta = count > 0 ? `${count} metric${count === 1 ? "" : "s"}` : "Empty";
      break;
    case "experience":
      count = data.experience.reduce((sum, item) => sum + item.bullets.length, 0);
      meta = `${data.experience.length} role${data.experience.length === 1 ? "" : "s"} · ${count} bullet${count === 1 ? "" : "s"}`;
      break;
    case "projects":
      count = data.projects.length;
      meta = count > 0 ? `${count} project${count === 1 ? "" : "s"}` : "Empty";
      break;
    case "education":
      count = data.education.length;
      meta = count > 0 ? `${count} ${count === 1 ? "entry" : "entries"}` : "Empty";
      break;
    case "skills":
      count = data.skills.length;
      meta = count > 0 ? `${count} skill${count === 1 ? "" : "s"}` : "Empty";
      break;
  }
  return { index: base.index, title: base.label, meta };
}

export function EditorPane({
  activeTab,
  onTabChange,
  report,
  onOpenEnhancer,
  onLoadSample,
  onRequestClear,
  onNotify,
}: {
  activeTab: EditorTab;
  onTabChange: (tab: EditorTab) => void;
  report: AtsReport;
  onOpenEnhancer: (request: EnhanceRequest) => void;
  onLoadSample: () => void;
  onRequestClear: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const data = useResumeStore((state) => state.data);
  const moveSection = useResumeStore((state) => state.moveSection);
  const toggleSectionHidden = useResumeStore((state) => state.toggleSectionHidden);

  const [openSections, setOpenSections] = useState<Set<AccordionId>>(
    () => new Set<AccordionId>(["summary"]),
  );
  const [pendingDelete, setPendingDelete] = useState<DeleteRequest | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentTabRef = useRef<HTMLButtonElement>(null);
  const atsTabRef = useRef<HTMLButtonElement>(null);

  const orderedAccordions: AccordionId[] = ["identity", ...data.sectionOrder];

  const toggleAccordion = useCallback((id: AccordionId) => {
    setOpenSections((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [activeTab]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    let nextTab: EditorTab = activeTab;
    if (event.key === "ArrowLeft" || event.key === "Home") nextTab = "content";
    if (event.key === "ArrowRight" || event.key === "End") nextTab = "ats";
    onTabChange(nextTab);
    (nextTab === "content" ? contentTabRef : atsTabRef).current?.focus();
  };

  const handleNavigateIssue = (target: NonNullable<AnalyzerIssue["target"]>) => {
    const state = useResumeStore.getState();
    if (target.section !== "experience" && state.data.hiddenSections.includes(target.section)) {
      state.toggleSectionHidden(target.section);
      onNotify("Section shown again so you can edit it.", "info");
    }
    setOpenSections((previous) => new Set(previous).add(target.section));
    onTabChange("content");

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      let element: HTMLElement | null = null;
      if (target.bulletId) element = document.getElementById(`bullet-${target.bulletId}`);
      if (!element) element = document.getElementById(`section-panel-${target.section}`);
      if (!element) return;
      element.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "center",
      });
      if (target.bulletId && (element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement)) {
        window.setTimeout(() => element?.focus({ preventScroll: true }), prefersReduced ? 0 : 280);
      }
    }, 180);
  };

  const confirmPendingDelete = () => {
    if (!pendingDelete) return;
    const action = pendingDelete.onConfirm;
    setPendingDelete(null);
    action();
    onNotify("Removed from the resume.", "info");
  };

  const hiddenSections = data.hiddenSections;

  const renderAccordionBody = (id: AccordionId) => {
    switch (id) {
      case "identity":
        return <IdentityForm />;
      case "summary":
        return <SummaryForm />;
      case "experience":
        return (
          <ExperienceForm
            onRequestDelete={setPendingDelete}
            onEnhance={onOpenEnhancer}
          />
        );
      case "education":
        return <EducationForm onRequestDelete={setPendingDelete} />;
      case "skills":
        return <SkillsForm onRequestDelete={setPendingDelete} onNotify={onNotify} />;
      case "projects":
        return <ProjectsForm onRequestDelete={setPendingDelete} />;
      case "metrics":
        return <MetricsForm onRequestDelete={setPendingDelete} />;
    }
  };

  return (
    <div className="editor-pane">
      <div className="editor-tabs" role="tablist" aria-label="Editor views" onKeyDown={handleTabKeyDown}>
        <button
          ref={contentTabRef}
          type="button"
          role="tab"
          id="editor-tab-content"
          className={cn("editor-tab", activeTab === "content" && "is-active")}
          aria-selected={activeTab === "content"}
          aria-controls="editor-panel-content"
          tabIndex={activeTab === "content" ? 0 : -1}
          onClick={() => onTabChange("content")}
        >
          {activeTab === "content" ? (
            <motion.span
              layoutId="editor-tab-pill"
              className="editor-tab-pill"
              transition={SPRING}
              aria-hidden="true"
            />
          ) : null}
          <Rows3 size={14} aria-hidden="true" />
          <span className="editor-tab-text">Content</span>
        </button>
        <button
          ref={atsTabRef}
          type="button"
          role="tab"
          id="editor-tab-ats"
          className={cn("editor-tab", activeTab === "ats" && "is-active")}
          aria-selected={activeTab === "ats"}
          aria-controls="editor-panel-ats"
          tabIndex={activeTab === "ats" ? 0 : -1}
          onClick={() => onTabChange("ats")}
        >
          {activeTab === "ats" ? (
            <motion.span
              layoutId="editor-tab-pill"
              className="editor-tab-pill"
              transition={SPRING}
              aria-hidden="true"
            />
          ) : null}
          <ShieldCheck size={14} aria-hidden="true" />
          <span className="editor-tab-text">ATS match</span>
          <span className="tab-score" aria-label={`ATS readiness ${report.overall} out of 100`}>
            {report.overall}
          </span>
        </button>
      </div>

      <div className="editor-scroll" ref={scrollRef}>
        {activeTab === "content" ? (
          <motion.div
            key="content"
            id="editor-panel-content"
            role="tabpanel"
            aria-labelledby="editor-tab-content"
            className="editor-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <DesignDeck />

            <div className="section-list-head">
              <div>
                <h2 className="section-list-title">Resume sections</h2>
                <p className="section-list-hint">
                  Arrows set reading order. The eye hides a section on the canvas.
                </p>
              </div>
              {openSections.size > 0 ? (
                <button
                  type="button"
                  className="ats-text-btn"
                  onClick={() => setOpenSections(new Set())}
                >
                  Collapse all
                </button>
              ) : (
                <button
                  type="button"
                  className="ats-text-btn"
                  onClick={() => setOpenSections(new Set(orderedAccordions))}
                >
                  Expand all
                </button>
              )}
            </div>

            <div className="section-list">
              {orderedAccordions.map((id, position) => {
                const open = openSections.has(id);
                const isIdentity = id === "identity";
                const sectionIndex = isIdentity ? -1 : data.sectionOrder.indexOf(id);
                const hidden = !isIdentity && id !== "experience" && hiddenSections.includes(id);
                const empty = !isIdentity && isSectionEmpty(data, id);
                const meta = sectionMeta(data, id);
                const triggerId = `section-trigger-${id}`;
                const panelId = `section-panel-${id}`;
                const label = meta.title;
                const canMoveUp = !isIdentity && sectionIndex > 0;
                const canMoveDown = !isIdentity && sectionIndex < data.sectionOrder.length - 1;

                return (
                  <motion.section
                    key={id}
                    layout="position"
                    className={cn(
                      "accordion",
                      open && "is-open",
                      hidden && "is-hidden",
                      empty && "is-empty",
                    )}
                    transition={SPRING}
                  >
                    <div className="accordion-head">
                      <button
                        type="button"
                        id={triggerId}
                        className="accordion-toggle"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => toggleAccordion(id)}
                      >
                        <span className="accordion-index">{meta.index}</span>
                        <span className="accordion-title-wrap">
                          <span className="accordion-title">{meta.title}</span>
                          <span className="accordion-meta">
                            {hidden ? "Hidden · " : ""}
                            {meta.meta}
                          </span>
                        </span>
                        <motion.span
                          className="accordion-chevron"
                          animate={{ rotate: open ? 180 : 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          aria-hidden="true"
                        >
                          <ChevronDown size={15} />
                        </motion.span>
                      </button>

                      {!isIdentity ? (
                        <div className="accordion-actions" role="group" aria-label={`${label} section controls`}>
                          <button
                            type="button"
                            className="icon-btn icon-btn-xs"
                            disabled={!canMoveUp}
                            onClick={() => moveSection(id, -1)}
                            aria-label={`Move ${label} section up`}
                            title="Move section up"
                          >
                            <ArrowUp size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn-xs"
                            disabled={!canMoveDown}
                            onClick={() => moveSection(id, 1)}
                            aria-label={`Move ${label} section down`}
                            title="Move section down"
                          >
                            <ArrowDown size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className={cn("icon-btn icon-btn-xs", hidden && "is-toggled")}
                            disabled={id === "experience"}
                            aria-pressed={hidden}
                            onClick={() => toggleSectionHidden(id)}
                            aria-label={
                              id === "experience"
                                ? "Experience is always visible in every layout"
                                : hidden
                                  ? `Show ${label} on the resume`
                                  : `Hide ${label} from the resume`
                            }
                            title={
                              id === "experience"
                                ? "Experience stays visible in every layout"
                                : hidden
                                  ? "Show section on resume"
                                  : "Hide section on resume"
                            }
                          >
                            {hidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <AnimatePresence initial={false}>
                      {open ? (
                        <motion.div
                          key="body"
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className="accordion-body"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{
                            height: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
                            opacity: { duration: 0.2 },
                          }}
                        >
                          <div className="accordion-inner">{renderAccordionBody(id)}</div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </motion.section>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="ats"
            id="editor-panel-ats"
            role="tabpanel"
            aria-labelledby="editor-tab-ats"
            className="editor-panel"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <AtsPanel report={report} onNavigate={handleNavigateIssue} onNotify={onNotify} />
          </motion.div>
        )}
      </div>

      <footer className="editor-footer">
        <span className="local-status" title="Changes are saved in this browser automatically">
          <span className="local-dot" aria-hidden="true" />
          Saved locally
        </span>
        <div className="footer-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLoadSample}>
            <RefreshCw size={13} aria-hidden="true" />
            Load sample
          </button>
          <button type="button" className="btn btn-ghost btn-sm footer-danger" onClick={onRequestClear}>
            <Trash2 size={13} aria-hidden="true" />
            Clear all
          </button>
        </div>
      </footer>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.title ?? "Remove this item?"}
        description={pendingDelete?.description ?? ""}
        confirmLabel={pendingDelete?.confirmLabel ?? "Remove"}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmPendingDelete}
      />
    </div>
  );
}
