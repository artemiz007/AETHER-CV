/**
 * Shared file + text import pipeline used by the top-bar Import button and the
 * onboarding Starter Data step. Everything runs in this browser: JSON backups
 * apply directly, JSON Resume / PDF / Word / text / HTML / image OCR open the
 * review dialog before anything changes.
 */
import {
  detectImportKind,
  extractTextFromFile,
  FileExtractionError,
  type ImportFileKind,
} from "./fileText";
import { convertJsonResume, isJsonResumeDocument } from "./jsonResume";
import { isLinkedInResumeText, parseLinkedInResume } from "./linkedin";
import { parseResumeText, ResumeTextError, type ImportSource, type ParsedResume } from "./resumeTextParser";
import { parseImportPayload, ResumeValidationError } from "./validation";
import { useResumeStore } from "@/store/useResumeStore";
import type { ToastTone } from "@/types/resume";

export const IMPORT_ACCEPT =
  ".json,.pdf,.docx,.doc,.txt,.md,.html,.htm,.png,.jpg,.jpeg,.webp,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain,text/markdown,text/html,image/png,image/jpeg,image/webp";

// JSON backups are text and stay small; PDFs, images and Word files legitimately run larger.
const MAX_IMPORT_BYTES: Record<ImportFileKind, number> = {
  json: 600_000,
  text: 1_500_000,
  pdf: 10_000_000,
  docx: 10_000_000,
  doc: 10_000_000,
  image: 10_000_000,
  unknown: 0,
};

const SIZE_LABEL: Partial<Record<ImportFileKind, string>> = {
  json: "600 KB",
  text: "1.5 MB",
  pdf: "10 MB",
  docx: "10 MB",
  image: "10 MB",
};

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export interface ImportHandlers {
  onPreviewImport: (parsed: ParsedResume, fileName: string, source?: ImportSource) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}

export type ImportOutcome = "applied" | "preview" | "failed";

/** Applies an AETHER JSON backup directly, or opens the review dialog for JSON Resume. */
async function importJsonFile(file: File, text: string, handlers: ImportHandlers): Promise<ImportOutcome> {
  try {
    if (text.trim().length === 0) {
      throw new ResumeValidationError(
        "The file is empty (0 bytes of text). Export a backup from the app with Export → JSON backup and import that file.",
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

    if (isJsonResumeDocument(raw)) {
      try {
        const parsed = convertJsonResume(raw);
        handlers.onPreviewImport(parsed, file.name, "jsonresume");
        return "preview";
      } catch (error) {
        throw new ResumeValidationError(
          error instanceof Error && error.message
            ? error.message
            : "The JSON Resume file could not be converted. Nothing was changed.",
        );
      }
    }

    const snapshot = parseImportPayload(raw);
    useResumeStore.getState().importSnapshot(snapshot);
    const name = snapshot.data.profile.fullName.trim() || "Untitled resume";
    const roles = snapshot.data.experience.length;
    handlers.onNotify(
      `Imported “${name}” from ${file.name} with ${roles} role${roles === 1 ? "" : "s"}.`,
      "success",
    );
    return "applied";
  } catch (error) {
    const message =
      error instanceof ResumeValidationError
        ? error.message
        : "The file could not be read. Check that it is an AETHER // CV JSON export.";
    handlers.onNotify(`Import failed: ${message}`, "error");
    return "failed";
  }
}

/** Reads one imported file (JSON, PDF, Word, text, HTML, or image OCR). */
export async function importResumeFile(file: File, handlers: ImportHandlers): Promise<ImportOutcome> {
  const kind = detectImportKind(file);

  if (kind === "unknown") {
    handlers.onNotify(
      `Import failed: “${file.name}” isn't a supported file. Use a .json backup, a text-based .pdf, a Word .docx, a .txt/.md/.html file, or an image (.png, .jpg, .webp) for OCR. Legacy .doc files are not supported.`,
      "error",
    );
    return "failed";
  }
  if (kind === "doc") {
    handlers.onNotify(
      `Import failed: “${file.name}” is a legacy Word 97–2003 (.doc) file, which can't be read in the browser. Open it in Word or Google Docs, use Save As → Word Document (.docx), and import that file.`,
      "error",
    );
    return "failed";
  }
  if (file.size === 0) {
    handlers.onNotify(`Import failed: “${file.name}” is empty (0 bytes). Choose a file that has content.`, "error");
    return "failed";
  }
  if (file.size > MAX_IMPORT_BYTES[kind]) {
    handlers.onNotify(
      `Import failed: “${file.name}” is ${formatMegabytes(file.size)}, larger than the ${SIZE_LABEL[kind]} limit for ${
        kind === "json" ? "JSON backups" : kind === "pdf" ? "PDFs" : kind === "docx" ? "Word documents" : kind === "image" ? "images" : "text files"
      }. ${
        kind === "json"
          ? "Export a fresh JSON backup and try again."
          : "Shorten the document or split it, then import again."
      }`,
      "error",
    );
    return "failed";
  }

  if (kind === "json") {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    return importJsonFile(file, text, handlers);
  }

  try {
    const text = await extractTextFromFile(file, kind);
    if (kind === "pdf" && isLinkedInResumeText(text)) {
      try {
        const parsed = parseLinkedInResume(text);
        handlers.onPreviewImport(parsed, file.name, "linkedin");
        return "preview";
      } catch {
        // Fall through to the generic parser below.
      }
    }
    const parsed = parseResumeText(text);
    handlers.onPreviewImport(parsed, file.name);
    return "preview";
  } catch (error) {
    const message =
      error instanceof FileExtractionError || error instanceof ResumeTextError
        ? error.message
        : `“${file.name}” could not be read. Check that the file opens normally, export it again, and retry.`;
    handlers.onNotify(`Import failed: ${message}`, "error");
    return "failed";
  }
}

/** Parses pasted plain text and opens the review dialog before anything changes. */
export function importResumeText(text: string, handlers: ImportHandlers, label = "Pasted text"): ImportOutcome {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  if (clean.length < 20) {
    handlers.onNotify("Import failed: paste a little more resume text first (at least a few lines).", "error");
    return "failed";
  }
  try {
    const parsed = parseResumeText(clean);
    handlers.onPreviewImport(parsed, label, "text");
    return "preview";
  } catch (error) {
    const message =
      error instanceof ResumeTextError
        ? error.message
        : "The pasted text could not be read. Check that it includes your name, roles, and skills.";
    handlers.onNotify(`Import failed: ${message}`, "error");
    return "failed";
  }
}
