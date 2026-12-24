"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import { Download, Info, LoaderCircle, Printer, Upload } from "lucide-react";
import { FlipNumber } from "@/components/motion/FlipNumber";
import { BrandMark } from "@/components/ui/BrandMark";
import { HandSwitch } from "@/components/ui/HandSwitch";
import { InstallAppButton } from "@/components/ui/InstallAppButton";
import { AccentSwitch } from "@/components/ui/AccentSwitch";
import { MotionSwitch } from "@/components/ui/MotionSwitch";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { APP_NAME, APP_VERSION, SCHEMA_VERSION } from "@/lib/design";
import { createExportEnvelope, parseImportPayload, ResumeValidationError } from "@/lib/validation";
import {
  detectImportKind,
  extractTextFromFile,
  FileExtractionError,
  type ImportFileKind,
} from "@/lib/fileText";
import { parseResumeText, ResumeTextError, type ImportSource, type ParsedResume } from "@/lib/resumeTextParser";
import { convertJsonResume, isJsonResumeDocument } from "@/lib/jsonResume";
import { isLinkedInResumeText, parseLinkedInResume } from "@/lib/linkedin";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import type { AppAccentId, AppThemeMode } from "@/lib/appTheme";
import type { EditorSide } from "@/lib/layoutPrefs";
import { formatCount, isoDateStamp, slugify } from "@/lib/utils";
import { markBackupDone } from "@/lib/backupPrefs";
import { useResumeStore } from "@/store/useResumeStore";
import type { AtsReport, ResumeData, ToastTone } from "@/types/resume";
import { resumeWordCount } from "@/lib/atsAnalyzer";

// JSON backups are text and stay small; PDFs and Word files legitimately run larger.
const MAX_IMPORT_BYTES: Record<ImportFileKind, number> = {
  json: 600_000,
  text: 1_500_000,
  pdf: 10_000_000,
  docx: 10_000_000,
  doc: 10_000_000,
  unknown: 0,
};

const SIZE_LABEL: Partial<Record<ImportFileKind, string>> = {
  json: "600 KB",
  text: "1.5 MB",
  pdf: "10 MB",
  docx: "10 MB",
};

const IMPORT_ACCEPT =
  ".json,.pdf,.docx,.doc,.txt,.md,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain";

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function TopBar({
  data,
  report,
  completion,
  onOpenAts,
  onPrint,
  onNotify,
  onPreviewImport,
  onOpenAbout,
  onOpenIntro,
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
  onPreviewImport: (parsed: ParsedResume, fileName: string, source?: ImportSource) => void;
  onOpenAbout: () => void;
  onOpenIntro: () => void;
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
  const wordCount = useMemo(() => resumeWordCount(data), [data]);

  const handleExport = () => {
    const state = useResumeStore.getState();
    const envelope = createExportEnvelope({
      data: state.data,
      design: state.design,
      targetJD: state.targetJD,
    });
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aether-cv-${slugify(state.data.profile.fullName || "resume")}-${isoDateStamp()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    markBackupDone();
    onNotify("Resume exported as a JSON backup.", "success");
  };

  /** JSON backups are applied immediately (they are exact, not heuristic). */
  const importJson = async (file: File, text: string) => {
    if (text.trim().length === 0) {
      throw new ResumeValidationError(
        "The file is empty (0 bytes of text). Export a backup from the app with the Export button and import that file.",
      );
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (parseError) {
      const detail = parseError instanceof Error ? parseError.message : "";
      const where = /position (\d+)/.exec(detail);
      let location = "";
      if (where) {
        const index = Math.min(Number(where[1]), text.length);
        const before = text.slice(0, index);
        const line = before.split("\n").length;
        const column = index - before.lastIndexOf("\n");
        location = ` near line ${line}, column ${column}`;
      }
      throw new ResumeValidationError(
        `The file isn't valid JSON${location}${detail ? ` (${detail})` : ""}. Open it in a text editor and check for a missing or extra comma, a trailing comma before } or ], single quotes instead of double quotes, or unescaped quotes inside text.`,
      );
    }

    // JSON Resume documents (jsonresume.org) are converted heuristically, so show the review dialog first.
    if (isJsonResumeDocument(raw)) {
      try {
        const parsed = convertJsonResume(raw);
        onPreviewImport(parsed, file.name, "jsonresume");
      } catch (error) {
        throw new ResumeValidationError(
          error instanceof Error && error.message
            ? error.message
            : "The JSON Resume file could not be converted. Nothing was changed.",
        );
      }
      return;
    }

    const snapshot = parseImportPayload(raw);
    useResumeStore.getState().importSnapshot(snapshot);
    const name = snapshot.data.profile.fullName.trim() || "Untitled resume";
    const roles = snapshot.data.experience.length;
    onNotify(
      `Imported “${name}” from ${file.name} with ${roles} role${roles === 1 ? "" : "s"}.`,
      "success",
    );
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || importing) return;

    const kind = detectImportKind(file);

    if (kind === "unknown") {
      onNotify(
        `Import failed: “${file.name}” isn't a supported file. Use a .json backup, a text-based .pdf, a Word .docx, or a .txt file. Image files and other formats can't be read.`,
        "error",
      );
      return;
    }
    if (kind === "doc") {
      onNotify(
        `Import failed: “${file.name}” is a legacy Word 97–2003 (.doc) file, which can't be read in the browser. Open it in Word or Google Docs, use Save As → Word Document (.docx), and import that file.`,
        "error",
      );
      return;
    }
    if (file.size === 0) {
      onNotify(`Import failed: “${file.name}” is empty (0 bytes). Choose a file that has content.`, "error");
      return;
    }
    if (file.size > MAX_IMPORT_BYTES[kind]) {
      onNotify(
        `Import failed: “${file.name}” is ${formatMegabytes(file.size)}, larger than the ${SIZE_LABEL[kind]} limit for ${kind === "json" ? "JSON backups" : kind === "pdf" ? "PDFs" : kind === "docx" ? "Word documents" : "text files"}. ${
          kind === "json"
            ? "Export a fresh JSON backup and try again."
            : "Shorten the document or split it, then import again."
        }`,
        "error",
      );
      return;
    }

    if (kind === "json") {
      try {
        const text = (await file.text()).replace(/^\uFEFF/, "");
        await importJson(file, text);
      } catch (error) {
        const message =
          error instanceof ResumeValidationError
            ? error.message
            : "The file could not be read. Check that it is an AETHER // CV JSON export.";
        onNotify(`Import failed: ${message}`, "error");
      }
      return;
    }

    // PDF, Word .docx, and plain text: extract in the browser, then open the review dialog.
    setImporting(true);
    try {
      const text = await extractTextFromFile(file, kind);
      // LinkedIn's "Save to PDF" export has its own layout: read it with the dedicated parser,
      // then fall back to the generic resume parser if the file does not match.
      if (kind === "pdf" && isLinkedInResumeText(text)) {
        try {
          const parsed = parseLinkedInResume(text);
          onPreviewImport(parsed, file.name, "linkedin");
          return;
        } catch {
          // Fall through to the generic parser below.
        }
      }
      const parsed = parseResumeText(text);
      onPreviewImport(parsed, file.name);
    } catch (error) {
      const message =
        error instanceof FileExtractionError || error instanceof ResumeTextError
          ? error.message
          : `“${file.name}” could not be read. Check that the file opens normally, export it again, and retry.`;
      onNotify(`Import failed: ${message}`, "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <header className="topbar">
      <motion.button
        type="button"
        className="brand brand-btn"
        onClick={onOpenIntro}
        aria-label={`${APP_NAME}, version ${APP_VERSION}. Open the intro screen.`}
        title="Open the intro screen"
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
          title="Open the ATS analyzer"
          aria-label={`ATS readability ${report.readability} out of 100. Open ATS analyzer.`}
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

      <div className="top-actions" role="group" aria-label="Resume file actions">
        <motion.button
          type="button"
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
          className="btn btn-ghost top-icon-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          aria-busy={importing}
          aria-label="Import a resume from JSON, PDF, Word, or text"
          title="Import JSON, PDF, Word (.docx), or text"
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
          onClick={handleExport}
          aria-label="Export resume as JSON"
          title="Export a JSON backup"
        >
          <Download size={15} aria-hidden="true" />
          <span className="top-btn-label">Export</span>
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
        <motion.button
          type="button"
          className="btn btn-primary top-print-btn"
          onClick={onPrint}
          whileTap={DETENTS.press}
          transition={SPRINGS.detent}
          aria-label="Print or save as PDF"
          title="Print or save as PDF"
        >
          <Printer size={15} aria-hidden="true" />
          <span className="top-print-label">Print / Save PDF</span>
        </motion.button>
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
