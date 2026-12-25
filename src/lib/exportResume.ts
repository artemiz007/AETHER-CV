/**
 * Single source for resume export downloads. The top-bar Export menu, the backup
 * card and the command palette all call these helpers so every format shares the
 * same ATS-safe logic.
 */
import { markBackupDone } from "./backupPrefs";
import { buildDocxBlob, paperSizeOf, resumeToDocxParagraphs } from "./docx";
import { downloadBlob, downloadJson, downloadText } from "./download";
import { resumeToHtml } from "./htmlExport";
import { exportFilename, resumeToPlainText } from "./plainText";
import { createExportEnvelope } from "./validation";
import { isoDateStamp, slugify } from "./utils";
import { useResumeStore } from "@/store/useResumeStore";

function state() {
  return useResumeStore.getState();
}

/** AETHER JSON backup (envelope + snapshot). Also marks the backup date. */
export function exportJsonBackup(): string {
  const current = state();
  const envelope = createExportEnvelope({
    data: current.data,
    design: current.design,
    targetJD: current.targetJD,
  });
  const filename = `aether-cv-${slugify(current.data.profile.fullName || "resume")}-${isoDateStamp()}.json`;
  downloadJson(filename, envelope);
  markBackupDone();
  return filename;
}

export function exportDocxResume(): string {
  const current = state();
  const blob = buildDocxBlob(resumeToDocxParagraphs(current.data, current.design), paperSizeOf(current.design));
  const filename = exportFilename(current.data, "aether-cv", "docx");
  downloadBlob(filename, blob);
  return filename;
}

export function exportHtmlResume(): string {
  const current = state();
  const filename = exportFilename(current.data, "aether-cv", "html");
  downloadText(filename, resumeToHtml(current.data, current.design), "text/html;charset=utf-8");
  return filename;
}

export function exportMarkdownResume(): string {
  const current = state();
  const filename = exportFilename(current.data, "aether-cv", "md");
  downloadText(filename, resumeToPlainText(current.data, current.design, "md"), "text/markdown;charset=utf-8");
  return filename;
}

export function exportTextResume(): string {
  const current = state();
  const filename = exportFilename(current.data, "aether-cv", "txt");
  downloadText(filename, resumeToPlainText(current.data, current.design, "txt"));
  return filename;
}
