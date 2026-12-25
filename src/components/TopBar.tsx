"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import {
  Info,
  LayoutTemplate,
  LoaderCircle,
  Redo2,
  Undo2,
  Upload,
} from "lucide-react";
import { FlipNumber } from "@/components/motion/FlipNumber";
import { BrandMark } from "@/components/ui/BrandMark";
import { HandSwitch } from "@/components/ui/HandSwitch";
import { InstallAppButton } from "@/components/ui/InstallAppButton";
import { AccentSwitch } from "@/components/ui/AccentSwitch";
import { MotionSwitch } from "@/components/ui/MotionSwitch";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { ExportMenu } from "@/components/ui/ExportMenu";
import { APP_NAME, APP_VERSION, SCHEMA_VERSION } from "@/lib/design";
import { IMPORT_ACCEPT, importResumeFile } from "@/lib/importResume";
import { resumeWordCount } from "@/lib/atsAnalyzer";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import type { AppAccentId, AppThemeMode } from "@/lib/appTheme";
import type { EditorSide } from "@/lib/layoutPrefs";
import { formatCount } from "@/lib/utils";
import type { AtsReport, ResumeData, ToastTone } from "@/types/resume";
import type { ImportSource, ParsedResume } from "@/lib/resumeTextParser";

export function TopBar({
  data,
  report,
  completion,
  onOpenAts,
  onPrint,
  onNotify,
  onExportOpen,
  onPreviewImport,
  onOpenAbout,
  onOpenWizard,
  onOpenTemplateFont,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  editorSide,
  onEditorSideChange,
  themeMode,
  onThemeModeChange,
  appAccent,
  onAppAccentChange,
  motionReduced,
  motionLocked,
  onMotionReducedChange,
}: {
  data: ResumeData;
  report: AtsReport;
  completion: number;
  onOpenAts: () => void;
  onPrint: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  /** Called when the Export dropdown opens, so the studio tour can close first. */
  onExportOpen?: () => void;
  onPreviewImport: (parsed: ParsedResume, fileName: string, source?: ImportSource) => void;
  onOpenAbout: () => void;
  /** Opens the onboarding wizard (Welcome step) from the brand button. */
  onOpenWizard: () => void;
  /** Opens the onboarding wizard at the Template step (Change Template / Font). */
  onOpenTemplateFont: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Which side the editor pane sits on (left/right hand switch). */
  editorSide: EditorSide;
  onEditorSideChange: (side: EditorSide) => void;
  /** App appearance (Light / Black) for the glass surfaces. */
  themeMode: AppThemeMode;
  onThemeModeChange: (mode: AppThemeMode) => void;
  /** App accent colour (Sky / Violet / Emerald / Amber / Rose) for the chrome. */
  appAccent: AppAccentId;
  onAppAccentChange: (accent: AppAccentId) => void;
  /** Motion effects: true when the app is running in Reduced motion (OS, switch or low-end auto). */
  motionReduced: boolean;
  /** True when the OS prefers reduced motion, so the Full key is locked off. */
  motionLocked: boolean;
  onMotionReducedChange: (reduced: boolean) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const wordCount = resumeWordCount(data);

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || importing) return;
    setImporting(true);
    try {
      await importResumeFile(file, { onPreviewImport, onNotify });
    } finally {
      setImporting(false);
    }
  };

  return (
    <header className="topbar">
      <motion.button
        type="button"
        className="brand brand-btn"
        onClick={onOpenWizard}
        aria-label={`${APP_NAME}, version ${APP_VERSION}. Open the welcome wizard.`}
        title="Open the welcome wizard"
        whileHover={DETENTS.hoverSubtle}
        whileTap={DETENTS.press}
        transition={SPRINGS.snappy}
      >
        <BrandMark size={30} />
        <span className="brand-copy">
          <span className="brand-name">
            AETHER <span className="brand-slashes">//</span> CV
          </span>
          <span className="brand-meta" aria-hidden="true">
            Resume studio · v{APP_VERSION}
          </span>
        </span>
      </motion.button>

      <div className="telemetry" role="group" aria-label="Resume telemetry">
        <div className="telemetry-item telemetry-secondary" title="Words in the resume document">
          <span className="telemetry-label">Words</span>
          <span className="telemetry-value">
            <FlipNumber value={formatCount(wordCount)} />
          </span>
        </div>
        <div className="telemetry-item telemetry-secondary telemetry-completion" title="Share of essential resume fields completed">
          <span className="telemetry-label">Complete</span>
          <span className="telemetry-value">
            <FlipNumber value={`${completion}%`} />
          </span>
          <span className="telemetry-bar" aria-hidden="true">
            <span className="telemetry-bar-fill" style={{ width: `${completion}%` }} />
          </span>
        </div>
        <motion.button
          type="button"
          className="telemetry-item telemetry-trigger"
          onClick={onOpenAts}
          title="Open the CV Doctor (ATS analyzer)"
          aria-label={`ATS readability ${report.readability} out of 100. Open CV Doctor.`}
          whileHover={DETENTS.hoverSubtle}
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
        >
          <span
            className={`telemetry-dot${report.readabilityBand === "Dense" ? " is-warn" : ""}`}
            aria-hidden="true"
          />
          <span className="telemetry-label">ATS read</span>
          <span className="telemetry-value">
            <FlipNumber value={report.readability} />
          </span>
        </motion.button>
      </div>

      <HandSwitch side={editorSide} onChange={onEditorSideChange} />

      <ThemeSwitch mode={themeMode} onChange={onThemeModeChange} />

      <AccentSwitch accent={appAccent} onChange={onAppAccentChange} />

      <MotionSwitch reduced={motionReduced} locked={motionLocked} onChange={onMotionReducedChange} />

      <div className="top-actions" role="group" aria-label="Resume actions">
        <div className="history-cluster" role="group" aria-label="Undo and redo">
          <motion.button
            type="button"
            className="btn btn-ghost top-icon-btn history-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo last edit"
            title="Undo (Ctrl / ⌘ + Z)"
            whileTap={canUndo ? DETENTS.press : undefined}
            transition={SPRINGS.detent}
          >
            <Undo2 size={15} aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            className="btn btn-ghost top-icon-btn history-btn"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo undone edit"
            title="Redo (Ctrl / ⌘ + Shift + Z)"
            whileTap={canRedo ? DETENTS.press : undefined}
            transition={SPRINGS.detent}
          >
            <Redo2 size={15} aria-hidden="true" />
          </motion.button>
        </div>

        <motion.button
          type="button"
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
          className="btn btn-ghost top-icon-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          aria-busy={importing}
          aria-label="Import a resume from JSON, PDF, Word, text or an image"
          title="Import JSON, PDF, Word (.docx), text, HTML or an image (OCR)"
        >
          {importing ? (
            <LoaderCircle size={15} className="spin" aria-hidden="true" />
          ) : (
            <Upload size={15} aria-hidden="true" />
          )}
          <span className="top-btn-label">{importing ? "Reading…" : "Import"}</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
          className="btn btn-ghost top-icon-btn"
          onClick={onOpenTemplateFont}
          aria-label="Change template or font"
          title="Change template / font"
        >
          <LayoutTemplate size={15} aria-hidden="true" />
          <span className="top-btn-label">Template</span>
        </motion.button>
        <InstallAppButton onNotify={onNotify} />
        <motion.button
          type="button"
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
          className="btn btn-ghost top-icon-btn"
          onClick={onOpenAbout}
          aria-label="About AETHER CV and the developer"
          title="About this project"
        >
          <Info size={15} aria-hidden="true" />
          <span className="top-btn-label">About</span>
        </motion.button>
        <ExportMenu onPrint={onPrint} onNotify={onNotify} onOpen={onExportOpen} />
      </div>

      <input
        ref={fileInputRef}
        id="topbar-import-input"
        name="resume-import"
        type="file"
        accept={IMPORT_ACCEPT}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        data-schema-version={SCHEMA_VERSION}
        onChange={handleImportFile}
      />
    </header>
  );
}
