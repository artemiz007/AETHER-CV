"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Command,
  Eye,
  EyeOff,
  GripVertical,
  Palette,
  RefreshCw,
  Rows3,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";
import { StudioPanel, StudioTransition } from "@/components/motion/StudioTransition";
import { TiltCard3D } from "@/components/motion/TiltCard3D";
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
import { ToolsPanel } from "@/components/editor/ToolsPanel";
import type { DeleteRequest } from "@/components/editor/deleteRequest";
import { SECTION_META } from "@/lib/design";
import { DEPTH, DURATIONS, DETENTS, EASINGS, SPRINGS, TILT } from "@/lib/motion/motion-tokens";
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

const SPRING = SPRINGS.studio;
const TAP = DETENTS.press;

type AccordionId = "identity" | SectionId;
/**
 * Editor tabs: Content = resume sections, Style = design deck (layout, theme,
 * type), ATS match = analyzer + checklist. Only Content maps to preview sections.
 */
export type EditorTab = "content" | "style" | "ats" | "tools";
const TAB_ORDER: EditorTab[] = ["content", "style", "ats", "tools"];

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
  activeSection,
  onActiveSectionChange,
  onOpenPalette,
}: {
  activeTab: EditorTab;
  onTabChange: (tab: EditorTab) => void;
  report: AtsReport;
  onOpenEnhancer: (request: EnhanceRequest) => void;
  onLoadSample: () => void;
  onRequestClear: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  /** Section highlighted on the live preview (owned by the workspace). */
  activeSection: SectionId | null;
  onActiveSectionChange: (section: SectionId | null) => void;
  /** Opens the command palette (Ctrl/⌘ K). */
  onOpenPalette: () => void;
}) {
  const data = useResumeStore((state) => state.data);
  const moveSection = useResumeStore((state) => state.moveSection);
  const moveSectionTo = useResumeStore((state) => state.moveSectionTo);
  const toggleSectionHidden = useResumeStore((state) => state.toggleSectionHidden);

  // Drag reorder of the summary accordions: dragging a section header onto another
  // section moves it there. The ↑ / ↓ buttons stay as the keyboard path.
  const [dragSection, setDragSection] = useState<AccordionId | null>(null);
  const dragSectionRef = useRef<SectionId | null>(null);
  const handleSectionDragStart = (event: DragEvent<HTMLDivElement>, id: AccordionId) => {
    if (id === "identity") return;
    dragSectionRef.current = id;
    setDragSection(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  };
  const handleSectionDragOver = (event: DragEvent<HTMLDivElement>, id: AccordionId) => {
    const dragged = dragSectionRef.current;
    if (!dragged || id === "identity" || dragged === id) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    moveSectionTo(dragged, id);
  };
  const handleSectionDragEnd = () => {
    dragSectionRef.current = null;
    setDragSection(null);
  };

  const [openSections, setOpenSections] = useState<Set<AccordionId>>(
    () => new Set<AccordionId>(["summary"]),
  );
  const [pendingDelete, setPendingDelete] = useState<DeleteRequest | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentTabRef = useRef<HTMLButtonElement>(null);
  const styleTabRef = useRef<HTMLButtonElement>(null);
  const atsTabRef = useRef<HTMLButtonElement>(null);
  const toolsTabRef = useRef<HTMLButtonElement>(null);

  const orderedAccordions: AccordionId[] = ["identity", ...data.sectionOrder];

  const toggleAccordion = useCallback(
    (id: AccordionId) => {
      const willOpen = !openSections.has(id);
      setOpenSections((previous) => {
        const next = new Set(previous);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      // Mirror the section being worked on onto the live preview ("identity" has no preview block).
      if (id === "identity") return;
      if (willOpen) onActiveSectionChange(id);
      else if (activeSection === id) onActiveSectionChange(null);
    },
    [openSections, activeSection, onActiveSectionChange],
  );

  /** Style and ATS have no section counterpart on the preview, so leaving Content clears the highlight. */
  const handleTabChange = useCallback(
    (tab: EditorTab) => {
      if (tab !== "content") onActiveSectionChange(null);
      onTabChange(tab);
    },
    [onTabChange, onActiveSectionChange],
  );

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [activeTab]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") {
      return;
    }
    event.preventDefault();
    const index = TAB_ORDER.indexOf(activeTab);
    let nextTab: EditorTab = activeTab;
    if (event.key === "ArrowLeft") nextTab = TAB_ORDER[(index - 1 + TAB_ORDER.length) % TAB_ORDER.length];
    if (event.key === "ArrowRight") nextTab = TAB_ORDER[(index + 1) % TAB_ORDER.length];
    if (event.key === "Home") nextTab = TAB_ORDER[0];
    if (event.key === "End") nextTab = TAB_ORDER[TAB_ORDER.length - 1];
    handleTabChange(nextTab);
    if (nextTab === "content") contentTabRef.current?.focus();
    else if (nextTab === "style") styleTabRef.current?.focus();
    else if (nextTab === "ats") atsTabRef.current?.focus();
    else toolsTabRef.current?.focus();
  };

  const handleNavigateIssue = (target: NonNullable<AnalyzerIssue["target"]>) => {
    const state = useResumeStore.getState();
    if (target.section !== "experience" && state.data.hiddenSections.includes(target.section)) {
      state.toggleSectionHidden(target.section);
      onNotify("Section shown again so you can edit it.", "info");
    }
    setOpenSections((previous) => new Set(previous).add(target.section));
    onActiveSectionChange(target.section);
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
        <motion.button
          ref={contentTabRef}
          type="button"
          role="tab"
          id="editor-tab-content"
          className={cn("editor-tab", activeTab === "content" && "is-active")}
          aria-selected={activeTab === "content"}
          aria-controls="editor-panel-content"
          tabIndex={activeTab === "content" ? 0 : -1}
          onClick={() => handleTabChange("content")}
          whileHover={DETENTS.hoverSubtle}
          whileTap={TAP}
          transition={DETENTS.transition}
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
        </motion.button>
        <motion.button
          ref={styleTabRef}
          type="button"
          role="tab"
          id="editor-tab-style"
          className={cn("editor-tab", activeTab === "style" && "is-active")}
          aria-selected={activeTab === "style"}
          aria-controls="editor-panel-style"
          tabIndex={activeTab === "style" ? 0 : -1}
          onClick={() => handleTabChange("style")}
          whileHover={DETENTS.hoverSubtle}
          whileTap={TAP}
          transition={DETENTS.transition}
        >
          {activeTab === "style" ? (
            <motion.span
              layoutId="editor-tab-pill"
              className="editor-tab-pill"
              transition={SPRING}
              aria-hidden="true"
            />
          ) : null}
          <Palette size={14} aria-hidden="true" />
          <span className="editor-tab-text">Style</span>
        </motion.button>
        <motion.button
          ref={atsTabRef}
          type="button"
          role="tab"
          id="editor-tab-ats"
          className={cn("editor-tab", activeTab === "ats" && "is-active")}
          aria-selected={activeTab === "ats"}
          aria-controls="editor-panel-ats"
          tabIndex={activeTab === "ats" ? 0 : -1}
          onClick={() => handleTabChange("ats")}
          whileHover={DETENTS.hoverSubtle}
          whileTap={TAP}
          transition={DETENTS.transition}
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
        </motion.button>
        <motion.button
          ref={toolsTabRef}
          type="button"
          role="tab"
          id="editor-tab-tools"
          className={cn("editor-tab", activeTab === "tools" && "is-active")}
          aria-selected={activeTab === "tools"}
          aria-controls="editor-panel-tools"
          tabIndex={activeTab === "tools" ? 0 : -1}
          onClick={() => handleTabChange("tools")}
          whileHover={DETENTS.hoverSubtle}
          whileTap={TAP}
          transition={DETENTS.transition}
        >
          {activeTab === "tools" ? (
            <motion.span
              layoutId="editor-tab-pill"
              className="editor-tab-pill"
              transition={SPRING}
              aria-hidden="true"
            />
          ) : null}
          <Wrench size={14} aria-hidden="true" />
          <span className="editor-tab-text">Tools</span>
        </motion.button>
      </div>

      <div className="editor-scroll" ref={scrollRef}>
        {/* popLayout: the leaving tab panel pops out of the flow while the new one settles in. */}
        <StudioTransition variant="popLayout">
        {activeTab === "content" ? (
          <StudioPanel
            key="content"
            id="editor-panel-content"
            role="tabpanel"
            labelledBy="editor-tab-content"
            className="editor-panel"
          >
            <div className="section-list-head">
              <div>
                <h2 className="section-list-title">Resume sections</h2>
                <p className="section-list-hint">
                  Arrows set reading order. The eye hides a section on the canvas.
                </p>
              </div>
              {openSections.size > 0 ? (
                <motion.button
                  type="button"
                  className="ats-text-btn"
                  onClick={() => {
                    setOpenSections(new Set());
                    onActiveSectionChange(null);
                  }}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  Collapse all
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  className="ats-text-btn"
                  onClick={() => setOpenSections(new Set(orderedAccordions))}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  Expand all
                </motion.button>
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

                const highlighted = !isIdentity && activeSection === id;

                return (
                  <motion.section
                    key={id}
                    layout="position"
                    data-section={id}
                    className={cn(
                      "accordion-card",
                      open && "is-open",
                      hidden && "is-hidden-section",
                      empty && "is-empty-section",
                      highlighted && "is-active",
                    )}
                    transition={SPRING}
                    onFocusCapture={() => {
                      // Focusing any field inside an open accordion highlights its block on the canvas.
                      // This only writes to the preview; focus stays exactly where the visitor put it.
                      if (open && !isIdentity && activeSection !== id) onActiveSectionChange(id);
                    }}
                  >
                    {/* 3D tilt lives on the header only (it holds no inputs) and is switched
                        off while the section is open, so form fields are never rotated. */}
                    <TiltCard3D
                      className="accordion-tilt"
                      disabled={open}
                      glare
                      maxTilt={TILT.cardTiltDeg}
                      lift={1.012}
                      liftZ={6}
                    >
                    <div
                      className={cn("accordion-head", dragSection === id && "is-dragging-section")}
                      draggable={!isIdentity}
                      onDragStart={(event) => handleSectionDragStart(event, id)}
                      onDragOver={(event) => handleSectionDragOver(event, id)}
                      onDrop={(event) => event.preventDefault()}
                      onDragEnd={handleSectionDragEnd}
                    >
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
                          style={{ transformPerspective: 420 }}
                          animate={{ rotateX: open ? 180 : 0 }}
                          transition={SPRINGS.detent}
                          aria-hidden="true"
                        >
                          <ChevronDown size={15} />
                        </motion.span>
                      </button>

                      {!isIdentity ? (
                        <div className="accordion-actions" role="group" aria-label={`${label} section controls`}>
                          <span
                            className="accordion-drag"
                            title="Drag to reorder sections"
                            aria-hidden="true"
                          >
                            <GripVertical size={13} />
                          </span>
                          <motion.button
                            type="button"
                            className="icon-btn icon-btn-xs"
                            disabled={!canMoveUp}
                            onClick={() => moveSection(id, -1)}
                            aria-label={`Move ${label} section up`}
                            title="Move section up"
                            whileTap={canMoveUp ? TAP : undefined}
                            transition={DETENTS.transition}
                          >
                            <ArrowUp size={13} aria-hidden="true" />
                          </motion.button>
                          <motion.button
                            type="button"
                            className="icon-btn icon-btn-xs"
                            disabled={!canMoveDown}
                            onClick={() => moveSection(id, 1)}
                            aria-label={`Move ${label} section down`}
                            title="Move section down"
                            whileTap={canMoveDown ? TAP : undefined}
                            transition={DETENTS.transition}
                          >
                            <ArrowDown size={13} aria-hidden="true" />
                          </motion.button>
                          <motion.button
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
                          </motion.button>
                        </div>
                      ) : null}
                    </div>
                    </TiltCard3D>

                    <AnimatePresence initial={false}>
                      {open ? (
                        <motion.div
                          key="body"
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          className="accordion-body"
                          style={{ transformOrigin: "50% 0%", transformPerspective: DEPTH.perspective.card }}
                          initial={{ height: 0, opacity: 0, rotateX: -12 }}
                          animate={{ height: "auto", opacity: 1, rotateX: 0 }}
                          exit={{ height: 0, opacity: 0, rotateX: -8 }}
                          transition={{
                            // The body unfolds from its top edge on the soft `reveal` spring while
                            // the height settles, so sections open like a hinged glass leaf.
                            height: SPRINGS.reveal,
                            rotateX: SPRINGS.reveal,
                            opacity: { duration: DURATIONS.quick - 0.04, ease: EASINGS.out },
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
          </StudioPanel>
        ) : activeTab === "style" ? (
          <StudioPanel
            key="style"
            id="editor-panel-style"
            role="tabpanel"
            labelledBy="editor-tab-style"
            className="editor-panel"
          >
            <DesignDeck />
          </StudioPanel>
        ) : activeTab === "ats" ? (
          <StudioPanel
            key="ats"
            id="editor-panel-ats"
            role="tabpanel"
            labelledBy="editor-tab-ats"
            className="editor-panel"
          >
            <AtsPanel report={report} onNavigate={handleNavigateIssue} onNotify={onNotify} />
          </StudioPanel>
        ) : (
          <StudioPanel
            key="tools"
            id="editor-panel-tools"
            role="tabpanel"
            labelledBy="editor-tab-tools"
            className="editor-panel"
          >
            <ToolsPanel onNotify={onNotify} />
          </StudioPanel>
        )}
        </StudioTransition>
      </div>

      <footer className="editor-footer">
        <span className="local-status" title="Changes are saved in this browser automatically">
          <span className="local-dot" aria-hidden="true" />
          Saved locally
        </span>
        <div className="footer-actions">
          <motion.button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onOpenPalette}
            title="Open the command palette (Ctrl / ⌘ + K)"
            aria-label="Open the command palette"
            whileTap={TAP}
            transition={DETENTS.transition}
          >
            <Command size={13} aria-hidden="true" />
            Commands
          </motion.button>
          <motion.button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onLoadSample}
            whileTap={TAP}
            transition={DETENTS.transition}
          >
            <RefreshCw size={13} aria-hidden="true" />
            Load sample
          </motion.button>
          <motion.button
            type="button"
            className="btn btn-ghost btn-sm footer-danger"
            onClick={onRequestClear}
            whileTap={TAP}
            transition={DETENTS.transition}
          >
            <Trash2 size={13} aria-hidden="true" />
            Clear all
          </motion.button>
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
