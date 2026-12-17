"use client";

import { useMemo, useRef, type ChangeEvent } from "react";
import { Download, Printer, Upload } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { APP_NAME, APP_VERSION, SCHEMA_VERSION } from "@/lib/design";
import { createExportEnvelope, parseImportPayload, ResumeValidationError } from "@/lib/validation";
import { formatCount, isoDateStamp, slugify } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { AtsReport, ResumeData, ToastTone } from "@/types/resume";
import { resumeWordCount } from "@/lib/atsAnalyzer";

const MAX_IMPORT_BYTES = 600_000;

export function TopBar({
  data,
  report,
  completion,
  onOpenAts,
  onPrint,
  onNotify,
}: {
  data: ResumeData;
  report: AtsReport;
  completion: number;
  onOpenAts: () => void;
  onPrint: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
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
    onNotify("Resume exported as a JSON backup.", "success");
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      onNotify("That file is larger than 600 KB. Export a fresh JSON backup and try again.", "error");
      return;
    }
    try {
      const text = (await file.text()).replace(/^\uFEFF/, "");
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
      const snapshot = parseImportPayload(raw);
      useResumeStore.getState().importSnapshot(snapshot);
      const name = snapshot.data.profile.fullName.trim() || "Untitled resume";
      onNotify(`Imported “${name}” with ${snapshot.data.experience.length} role${snapshot.data.experience.length === 1 ? "" : "s"}.`, "success");
    } catch (error) {
      const message =
        error instanceof ResumeValidationError
          ? error.message
          : "The file could not be read. Check that it is an AETHER // CV JSON export.";
      onNotify(`Import failed: ${message}`, "error");
    }
  };

  return (
    <header className="topbar">
      <div className="brand" aria-label={`${APP_NAME}, version ${APP_VERSION}`}>
        <BrandMark size={30} />
        <div className="brand-copy">
          <span className="brand-name">
            AETHER <span className="brand-slashes">//</span> CV
          </span>
          <span className="brand-meta" aria-hidden="true">
            Resume studio · v{APP_VERSION}
          </span>
        </div>
      </div>

      <div className="telemetry" role="group" aria-label="Resume telemetry">
        <div className="telemetry-item telemetry-secondary" title="Words in the resume document">
          <span className="telemetry-label">Words</span>
          <span className="telemetry-value">{formatCount(wordCount)}</span>
        </div>
        <div className="telemetry-item telemetry-secondary telemetry-completion" title="Share of essential resume fields completed">
          <span className="telemetry-label">Complete</span>
          <span className="telemetry-value">{completion}%</span>
          <span className="telemetry-bar" aria-hidden="true">
            <span className="telemetry-bar-fill" style={{ width: `${completion}%` }} />
          </span>
        </div>
        <button
          type="button"
          className="telemetry-item telemetry-trigger"
          onClick={onOpenAts}
          title="Open the ATS analyzer"
          aria-label={`ATS readability ${report.readability} out of 100. Open ATS analyzer.`}
        >
          <span
            className={`telemetry-dot${report.readabilityBand === "Dense" ? " is-warn" : ""}`}
            aria-hidden="true"
          />
          <span className="telemetry-label">ATS read</span>
          <span className="telemetry-value">{report.readability}</span>
        </button>
      </div>

      <div className="top-actions" role="group" aria-label="Resume file actions">
        <button
          type="button"
          className="btn btn-ghost top-icon-btn"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Import resume JSON"
          title="Import a JSON backup"
        >
          <Upload size={15} aria-hidden="true" />
          <span className="top-btn-label">Import</span>
        </button>
        <button
          type="button"
          className="btn btn-ghost top-icon-btn"
          onClick={handleExport}
          aria-label="Export resume as JSON"
          title="Export a JSON backup"
        >
          <Download size={15} aria-hidden="true" />
          <span className="top-btn-label">Export</span>
        </button>
        <button
          type="button"
          className="btn btn-primary top-print-btn"
          onClick={onPrint}
          aria-label="Print or save as PDF"
          title="Print or save as PDF"
        >
          <Printer size={15} aria-hidden="true" />
          <span className="top-print-label">Print / Save PDF</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        data-schema-version={SCHEMA_VERSION}
        onChange={handleImportFile}
      />
    </header>
  );
}
