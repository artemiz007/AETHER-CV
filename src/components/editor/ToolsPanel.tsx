"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Download,
  FileCheck2,
  FileText,
  GitCompare,
  History,
  Layers,
  Link2,
  PenLine,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/FormControls";
import {
  BACKUP_DUE_DAYS,
  isBackupDue,
  markBackupDone,
  readBackupPrefs,
  setBackupAuto,
  type BackupPrefs,
} from "@/lib/backupPrefs";
import {
  AI_PROVIDER_IDS,
  AI_PROVIDER_META,
  DEFAULT_AI_SETTINGS,
  clearAiSettings,
  getAiSettingsSnapshot,
  getServerAiSettingsSnapshot,
  isAiConfigured,
  subscribeAiSettings,
  writeAiSettings,
  type AiProviderId,
  type AiSettings,
} from "@/lib/aiSettings";
import { aiWriteCoverLetter, testAiConnection } from "@/lib/aiClient";
import {
  COVER_LETTER_TONES,
  buildLocalCoverLetter,
  coverLetterWordCount,
} from "@/lib/coverLetter";
import {
  buildDocxBlob,
  coverLetterToDocxParagraphs,
  paperSizeOf,
  resumeToDocxParagraphs,
} from "@/lib/docx";
import { copyToClipboard, downloadBlob, downloadJson, downloadText } from "@/lib/download";
import { FileExtractionError, extractTextFromFile } from "@/lib/fileText";
import { exportFilename, resumeToPlainText } from "@/lib/plainText";
import { toJsonResume } from "@/lib/plainExports";
import {
  checkPrintDom,
  checkResumeText,
  exportCheckPassed,
  type ExportCheck,
} from "@/lib/pdfCheck";
import { buildShareUrl, type ShareLinkResult } from "@/lib/shareLink";
import { diffSnapshots, diffSummary } from "@/lib/snapshotDiff";
import { createExportEnvelope } from "@/lib/validation";
import { cn, isoDateStamp, slugify } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type {
  CoverLetterTone,
  ResumeSnapshot,
  ResumeVariant,
  SnapshotDraft,
  ToastTone,
} from "@/types/resume";

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function currentSnapshot(): ResumeSnapshot {
  const state = useResumeStore.getState();
  return {
    data: structuredClone(state.data),
    design: structuredClone(state.design),
    targetJD: state.targetJD,
  };
}

export function ToolsPanel({ onNotify }: { onNotify: (message: string, tone?: ToastTone) => void }) {
  const data = useResumeStore((state) => state.data);
  const design = useResumeStore((state) => state.design);
  const targetJD = useResumeStore((state) => state.targetJD);
  const coverLetter = useResumeStore((state) => state.coverLetter);
  const variants = useResumeStore((state) => state.variants);
  const activeVariantId = useResumeStore((state) => state.activeVariantId);
  const snapshots = useResumeStore((state) => state.snapshots);

  const setCoverLetter = useResumeStore((state) => state.setCoverLetter);
  const saveVariant = useResumeStore((state) => state.saveVariant);
  const updateActiveVariant = useResumeStore((state) => state.updateActiveVariant);
  const applyVariant = useResumeStore((state) => state.applyVariant);
  const deleteVariant = useResumeStore((state) => state.deleteVariant);
  const renameVariant = useResumeStore((state) => state.renameVariant);
  const leaveVariant = useResumeStore((state) => state.leaveVariant);
  const saveDraft = useResumeStore((state) => state.saveDraft);
  const restoreDraft = useResumeStore((state) => state.restoreDraft);
  const deleteDraft = useResumeStore((state) => state.deleteDraft);

  const aiSettings = useSyncExternalStore(
    subscribeAiSettings,
    getAiSettingsSnapshot,
    getServerAiSettingsSnapshot,
  );
  const aiReady = isAiConfigured(aiSettings);

  /* ---------- variants ---------- */
  const [variantName, setVariantName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [pendingVariantDelete, setPendingVariantDelete] = useState<ResumeVariant | null>(null);
  const activeVariant = variants.find((variant) => variant.id === activeVariantId) ?? null;

  /* ---------- drafts ---------- */
  const [draftName, setDraftName] = useState("");
  const [pendingDraftDelete, setPendingDraftDelete] = useState<SnapshotDraft | null>(null);
  const [diffDraft, setDiffDraft] = useState<SnapshotDraft | null>(null);

  const diffLines = useMemo(() => {
    if (!diffDraft) return [];
    return diffSnapshots(diffDraft.snapshot, { data, design, targetJD });
  }, [diffDraft, data, design, targetJD]);
  const diffCounts = useMemo(() => diffSummary(diffLines), [diffLines]);

  /* ---------- cover letter ---------- */
  const [tone, setTone] = useState<CoverLetterTone>("professional");
  const [coverBusy, setCoverBusy] = useState<"ai" | null>(null);
  const [coverError, setCoverError] = useState("");
  const coverWords = coverLetterWordCount(coverLetter);

  /* ---------- PDF check ---------- */
  const [checkResult, setCheckResult] = useState<{ source: string; checks: ExportCheck[] } | null>(null);
  const [checkingPdf, setCheckingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  /* ---------- share link ---------- */
  const [share, setShare] = useState<ShareLinkResult | null>(null);

  /* ---------- JSON backup reminder ---------- */
  const [backup, setBackup] = useState<BackupPrefs>({ lastBackupAt: null, auto: false });
  const [backupDue, setBackupDue] = useState(false);
  useEffect(() => {
    setBackup(readBackupPrefs());
    setBackupDue(isBackupDue());
  }, []);

  /* ---------- AI settings ---------- */
  const [aiDraft, setAiDraft] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [keyDraft, setKeyDraft] = useState("");
  const [aiTesting, setAiTesting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const providerMeta = AI_PROVIDER_META[aiDraft.provider];

  useEffect(() => {
    setAiDraft(aiSettings);
    setKeyDraft(aiSettings.apiKey);
  }, [aiSettings]);

  /* ====================== handlers ====================== */

  const handleSaveVariant = () => {
    const clean = variantName.trim();
    if (!clean) {
      onNotify("Give the variant a name first, for example the company and role.", "error");
      return;
    }
    saveVariant(clean);
    setVariantName("");
    onNotify(`Saved variant “${clean}”. Edit it, then press “Update variant” to keep the changes.`, "success");
  };

  const handleUpdateVariant = () => {
    if (!activeVariant) return;
    updateActiveVariant();
    onNotify(`Variant “${activeVariant.name}” updated with the current resume, layout, and target job.`, "success");
  };

  const handleApplyVariant = (variant: ResumeVariant) => {
    applyVariant(variant.id);
    onNotify(`Variant “${variant.name}” loaded with its layout and target job.`, "success");
  };

  const handleSaveDraft = () => {
    const clean = draftName.trim();
    saveDraft(clean);
    setDraftName("");
    onNotify(`Draft “${clean || `Draft ${snapshots.length + 1}`}” saved. Restore it any time, or compare it with the current resume.`, "success");
  };

  const handleRestoreDraft = (draft: SnapshotDraft) => {
    restoreDraft(draft.id);
    onNotify(`Restored “${draft.name}”. Your previous current state was not saved automatically — save a draft first next time.`, "info");
  };

  /* ---------- cover letter ---------- */
  const handleLocalCover = () => {
    setCoverError("");
    setCoverLetter(buildLocalCoverLetter(data, targetJD, tone));
    onNotify("Cover letter draft generated locally. Edit it so every sentence sounds like you.", "success");
  };

  const handleAiCover = async () => {
    if (!aiReady || coverBusy) return;
    setCoverBusy("ai");
    setCoverError("");
    try {
      const text = await aiWriteCoverLetter(data, targetJD, tone, aiSettings);
      setCoverLetter(text);
      onNotify("Cover letter drafted with your AI provider. Check every fact before you send it.", "success");
    } catch (error) {
      setCoverError(error instanceof Error ? error.message : "The AI draft failed. Try again or use the local draft.");
    } finally {
      setCoverBusy(null);
    }
  };

  const handleCopyCover = async () => {
    const ok = await copyToClipboard(coverLetter);
    onNotify(ok ? "Cover letter copied." : "Could not copy automatically. Select the text and copy it.", ok ? "success" : "error");
  };

  const handleDownloadCoverTxt = () => {
    downloadText(exportFilename(data, "aether-cover-letter", "txt"), coverLetter);
    onNotify("Cover letter downloaded as a .txt file.", "success");
  };

  const handleDownloadCoverDocx = () => {
    const blob = buildDocxBlob(coverLetterToDocxParagraphs(coverLetter), paperSizeOf(design));
    downloadBlob(exportFilename(data, "aether-cover-letter", "docx"), blob);
    onNotify("Cover letter downloaded as a Word .docx file.", "success");
  };

  /** Opens a clean print window with just the letter (Print / Save as PDF from there). */
  const handlePrintCover = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      onNotify("The browser blocked the print window. Allow pop-ups for this site and try again, or download the .docx.", "error");
      return;
    }
    const escapeHtml = (value: string) =>
      value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const paragraphs = coverLetter
      .replace(/\r\n?/g, "\n")
      .split(/\n{2,}/)
      .map((block) => `<p>${escapeHtml(block.trim()).replace(/\n/g, "<br>")}</p>`)
      .join("");
    const title = `${data.profile.fullName.trim() || "Cover letter"} — Cover letter`;
    printWindow.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Georgia,"Times New Roman",serif;color:#111827;line-height:1.55;font-size:12pt;max-width:6.6in;margin:0.7in auto;padding:0 12px;}p{margin:0 0 12px;}@media print{body{margin:0;max-width:none;}}</style></head><body>${paragraphs}</body></html>`,
    );
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 120);
  };

  /* ---------- exports ---------- */
  const snapshotName = () => slugify(data.profile.fullName || "resume");

  const handleExportJson = () => {
    const snapshot = currentSnapshot();
    const envelope = createExportEnvelope(snapshot);
    downloadJson(`aether-cv-${snapshotName()}-${isoDateStamp()}.json`, envelope);
    setBackup(markBackupDone());
    setBackupDue(false);
    onNotify("Resume exported as a JSON backup.", "success");
  };

  const handleToggleAutoBackup = (checked: boolean) => {
    setBackup(setBackupAuto(checked));
    onNotify(
      checked
        ? `Auto-backup on: when you open the studio and the last backup is ${BACKUP_DUE_DAYS} days old, a JSON backup downloads automatically.`
        : "Auto-backup off. The reminder in this tab still shows when a backup is due.",
      "info",
    );
  };

  const handleExportJsonResume = () => {
    downloadJson(exportFilename(data, "aether-jsonresume", "json"), toJsonResume(data));
    onNotify("Exported in JSON Resume (jsonresume.org) format. AETHER can import it back.", "success");
  };

  const handleExportTxt = () => {
    downloadText(exportFilename(data, "aether-cv", "txt"), resumeToPlainText(data, design, "txt"));
    onNotify("Plain-text resume downloaded. Good for online application forms.", "success");
  };

  const handleExportMd = () => {
    downloadText(exportFilename(data, "aether-cv", "md"), resumeToPlainText(data, design, "md"), "text/markdown;charset=utf-8");
    onNotify("Markdown resume downloaded.", "success");
  };

  const handleExportDocx = () => {
    const blob = buildDocxBlob(resumeToDocxParagraphs(data, design), paperSizeOf(design));
    downloadBlob(exportFilename(data, "aether-cv", "docx"), blob);
    onNotify("Word .docx resume downloaded. Layout settings (font, density) are noted in Style.", "success");
  };

  /* ---------- PDF check ---------- */
  const handleCheckPrint = () => {
    const checks = checkPrintDom(document, data, design);
    setCheckResult({ source: "Live print layout", checks });
    const passed = exportCheckPassed(checks);
    onNotify(
      passed ? "Print layout passed every export check." : "The print layout has export issues. Open the checklist to see them.",
      passed ? "success" : "info",
    );
  };

  const handleCheckPdfFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || checkingPdf) return;
    setCheckingPdf(true);
    try {
      const text = await extractTextFromFile(file, "pdf");
      const checks = checkResumeText(text, data, design.showMetrics);
      setCheckResult({ source: file.name, checks });
      const passed = exportCheckPassed(checks);
      onNotify(
        passed ? `“${file.name}” passed every export check.` : `“${file.name}” has export issues. Open the checklist to see them.`,
        passed ? "success" : "info",
      );
    } catch (error) {
      const message = error instanceof FileExtractionError ? error.message : "The PDF could not be read.";
      onNotify(`PDF check failed: ${message}`, "error");
    } finally {
      setCheckingPdf(false);
    }
  };

  /* ---------- share link ---------- */
  const handleCreateShare = () => {
    const result = buildShareUrl(currentSnapshot(), window.location.href);
    setShare(result);
    if (result.photoDropped) onNotify("Share link created without the photo (photos are too large for a link).", "info");
    else if (result.tooLarge) onNotify("Share link created, but it is very long. Some chat apps cut long links.", "info");
    else onNotify("Read-only share link created.", "success");
  };

  const handleCopyShare = async () => {
    if (!share) return;
    const ok = await copyToClipboard(share.url);
    onNotify(ok ? "Share link copied to the clipboard." : "Could not copy automatically. Select the link and copy it.", ok ? "success" : "error");
  };

  /* ---------- AI settings ---------- */
  const handleProviderChange = (provider: AiProviderId) => {
    const meta = AI_PROVIDER_META[provider];
    setAiDraft((previous) => ({
      ...previous,
      provider,
      baseUrl: provider === "custom" ? (previous.provider === "custom" ? previous.baseUrl : "") : meta.baseUrl,
      model: provider === "custom" ? (previous.provider === "custom" ? previous.model : "") : meta.defaultModel,
    }));
  };

  const handleSaveAi = () => {
    const saved = writeAiSettings({ ...aiDraft, apiKey: keyDraft.trim() });
    const ready = isAiConfigured(saved);
    onNotify(
      ready
        ? `AI settings saved for ${AI_PROVIDER_META[saved.provider].label} (${saved.model}). AI buttons are now on.`
        : "AI settings saved, but the key, base URL, or model is empty — AI buttons stay off.",
      ready ? "success" : "info",
    );
  };

  const handleClearAi = () => {
    clearAiSettings();
    onNotify("AI key and settings removed from this browser.", "info");
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    try {
      const reply = await testAiConnection({ ...aiDraft, apiKey: keyDraft.trim() });
      onNotify(`Connection works — the provider answered “${reply.slice(0, 24)}”.`, "success");
    } catch (error) {
      onNotify(error instanceof Error ? error.message : "The connection test failed.", "error");
    } finally {
      setAiTesting(false);
    }
  };

  /* ====================== render ====================== */

  return (
    <div className="ats-panel tools-panel">
      {/* ---------------- Variants ---------------- */}
      <section className="ats-card" aria-labelledby="tools-variants-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-variants-title">
            Resume variants
          </h3>
          <span className="ats-card-meta">
            {variants.length === 0 ? "None yet" : `${variants.length} saved`}
            {activeVariant ? ` · ${activeVariant.name}` : ""}
          </span>
        </div>
        <p className="ats-card-copy">
          Keep one master resume and make a named copy for each job. A variant stores the content, layout, and target
          job description together. Everything stays in this browser.
        </p>
        <div className="tool-input-row">
          <label className="visually-hidden" htmlFor="variant-name">
            New variant name
          </label>
          <input
            id="variant-name"
            className="input"
            type="text"
            value={variantName}
            maxLength={80}
            placeholder="Name this variant: Acme · Senior Engineer"
            onChange={(event) => setVariantName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleSaveVariant();
              }
            }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveVariant}>
            <Plus size={14} aria-hidden="true" />
            Save as variant
          </button>
        </div>
        {activeVariant ? (
          <div className="tool-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleUpdateVariant}>
              <Save size={13} aria-hidden="true" />
              Update “{activeVariant.name}”
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                leaveVariant();
                onNotify("Variant detached. Further edits will not change the saved copy until you apply or update it.", "info");
              }}
            >
              <X size={13} aria-hidden="true" />
              Detach
            </button>
          </div>
        ) : null}

        {variants.length === 0 ? (
          <p className="empty-note">
            No variants yet. Name one above, tailor it to a job, then save it. Switch back to your master at any time.
          </p>
        ) : (
          <ul className="tool-list">
            {variants.map((variant) => {
              const active = variant.id === activeVariantId;
              const renaming = renamingId === variant.id;
              const roles = variant.snapshot.data.experience.filter((exp) => !exp.hidden).length;
              return (
                <li key={variant.id} className={`tool-item${active ? " is-active" : ""}`}>
                  <div className="tool-item-main">
                    {renaming ? (
                      <div className="tool-input-row">
                        <label className="visually-hidden" htmlFor={`rename-${variant.id}`}>
                          Rename variant
                        </label>
                        <input
                          id={`rename-${variant.id}`}
                          className="input"
                          type="text"
                          value={renameValue}
                          maxLength={80}
                          onChange={(event) => setRenameValue(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              renameVariant(variant.id, renameValue);
                              setRenamingId(null);
                            } else if (event.key === "Escape") {
                              setRenamingId(null);
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            renameVariant(variant.id, renameValue);
                            setRenamingId(null);
                          }}
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <span className="tool-item-name">
                        {variant.name}
                        {active ? <span className="tool-badge">Active</span> : null}
                      </span>
                    )}
                    <span className="tool-item-meta">
                      {formatWhen(variant.createdAt)} · {roles} {roles === 1 ? "role" : "roles"}
                      {variant.snapshot.targetJD.trim() ? " · target job saved" : ""}
                    </span>
                  </div>
                  <div className="tool-item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={active}
                      onClick={() => handleApplyVariant(variant)}
                    >
                      {active ? "Active" : "Apply"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Rename variant ${variant.name}`}
                      onClick={() => {
                        setRenamingId(variant.id);
                        setRenameValue(variant.name);
                      }}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label={`Delete variant ${variant.name}`}
                      title="Delete variant"
                      onClick={() => setPendingVariantDelete(variant)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------------- Draft snapshots ---------------- */}
      <section className="ats-card" aria-labelledby="tools-drafts-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-drafts-title">
            Draft snapshots
          </h3>
          <span className="ats-card-meta">
            <History size={12} aria-hidden="true" /> {snapshots.length === 0 ? "None yet" : `${snapshots.length} saved`}
          </span>
        </div>
        <p className="ats-card-copy">
          Save a named draft before big edits. Restore it later, or compare it with the current resume to see exactly
          what changed.
        </p>
        <div className="tool-input-row">
          <label className="visually-hidden" htmlFor="draft-name">
            Draft name
          </label>
          <input
            id="draft-name"
            className="input"
            type="text"
            value={draftName}
            maxLength={80}
            placeholder="Draft name (optional): Before rewrite"
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleSaveDraft();
              }
            }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDraft}>
            <Layers size={14} aria-hidden="true" />
            Save draft
          </button>
        </div>
        {snapshots.length === 0 ? (
          <p className="empty-note">No drafts yet. Save one, make your edits, then use Compare to review them.</p>
        ) : (
          <ul className="tool-list">
            {snapshots.map((draft) => (
              <li key={draft.id} className="tool-item">
                <div className="tool-item-main">
                  <span className="tool-item-name">{draft.name}</span>
                  <span className="tool-item-meta">{formatWhen(draft.createdAt)}</span>
                </div>
                <div className="tool-item-actions">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleRestoreDraft(draft)}>
                    <RefreshCw size={12} aria-hidden="true" />
                    Restore
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDiffDraft(draft)}>
                    <GitCompare size={12} aria-hidden="true" />
                    Compare
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    aria-label={`Delete draft ${draft.name}`}
                    title="Delete draft"
                    onClick={() => setPendingDraftDelete(draft)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Cover letter ---------------- */}
      <section className="ats-card" aria-labelledby="tools-cover-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-cover-title">
            Cover letter
          </h3>
          <span className="ats-card-meta">{coverWords} {coverWords === 1 ? "word" : "words"}</span>
        </div>
        <p className="ats-card-copy">
          Build a short draft from your resume and the target job in the ATS tab, then edit it here. The local draft
          uses fixed templates and adds no facts; an AI draft uses your own key if you added one below.
        </p>
        <div className="segmented seg-3" role="group" aria-label="Cover letter tone">
          {COVER_LETTER_TONES.map((option) => {
            const active = tone === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={`segmented-btn${active ? " is-active" : ""}`}
                aria-pressed={active}
                title={option.hint}
                onClick={() => setTone(option.id)}
              >
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
        <div className="tool-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleLocalCover}>
            <PenLine size={13} aria-hidden="true" />
            Local draft
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void handleAiCover()}
            disabled={!aiReady || coverBusy !== null}
            title={aiReady ? `Draft with ${aiSettings.model}` : "Add your own AI key below to turn this on"}
          >
            <WandSparkles size={13} aria-hidden="true" />
            {coverBusy ? "Asking AI…" : "AI draft"}
          </button>
          {coverLetter.trim() ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setCoverLetter("");
                setCoverError("");
              }}
            >
              <Trash2 size={13} aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
        {coverError ? (
          <p className="tool-status is-error" role="alert">
            <AlertTriangle size={13} aria-hidden="true" /> {coverError}
          </p>
        ) : null}
        <label className="visually-hidden" htmlFor="cover-letter-text">
          Cover letter text
        </label>
        <textarea
          id="cover-letter-text"
          className="textarea cover-letter-text"
          rows={12}
          value={coverLetter}
          maxLength={12000}
          placeholder="Press “Local draft” to start, or write your own letter here. It is saved in this browser."
          onChange={(event) => setCoverLetter(event.target.value)}
        />
        <div className="tool-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleCopyCover()} disabled={!coverLetter.trim()}>
            <Copy size={13} aria-hidden="true" />
            Copy
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadCoverTxt} disabled={!coverLetter.trim()}>
            <Download size={13} aria-hidden="true" />
            .txt
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadCoverDocx} disabled={!coverLetter.trim()}>
            <Download size={13} aria-hidden="true" />
            Word .docx
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handlePrintCover} disabled={!coverLetter.trim()}>
            <FileText size={13} aria-hidden="true" />
            Print / PDF
          </button>
        </div>
      </section>

      {/* ---------------- Exports ---------------- */}
      <section className="ats-card" aria-labelledby="tools-export-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-export-title">
            Export formats
          </h3>
          <span className="ats-card-meta">All local</span>
        </div>
        <div className="export-grid">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportJson}>
            <FileText size={13} aria-hidden="true" />
            JSON backup
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportJsonResume}>
            <FileText size={13} aria-hidden="true" />
            JSON Resume
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportTxt}>
            <FileText size={13} aria-hidden="true" />
            Plain text (.txt)
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportMd}>
            <FileText size={13} aria-hidden="true" />
            Markdown (.md)
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportDocx}>
            <Download size={13} aria-hidden="true" />
            Word (.docx)
          </button>
        </div>
        <p className="group-hint">
          For PDF, use Print / Save PDF in the top bar. Choose the printed layout in Style → Print layout, and check it
          below. JSON Resume is the jsonresume.org format the importer already reads.
        </p>
      </section>

      {/* ---------------- Backup reminder ---------------- */}
      <section className="ats-card" aria-labelledby="tools-backup-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-backup-title">
            JSON backup
          </h3>
          <span className="ats-card-meta">
            {backup.lastBackupAt ? `Last: ${formatWhen(backup.lastBackupAt)}` : "No backup yet"}
          </span>
        </div>
        <p className="ats-card-copy">
          A JSON backup holds your resume, layout, and target job in one file. Keep a recent copy: the studio saves to
          this browser only, so clearing browser data removes it.
        </p>
        <p className={cn("backup-status", backupDue && "is-due")}>
          <AlertTriangle size={13} aria-hidden="true" />
          {backupDue
            ? `No backup in the last ${BACKUP_DUE_DAYS} days. Download one now. Clear all also offers a backup first.`
            : `Your last backup is less than ${BACKUP_DUE_DAYS} days old.`}
        </p>
        <div className="toggle-row toggle-row-compact">
          <div>
            <span className="toggle-title" id="auto-backup-label">
              Auto-backup on open
            </span>
            <span className="toggle-hint">
              Download a JSON backup automatically when {BACKUP_DUE_DAYS} days pass
            </span>
          </div>
          <Switch
            checked={backup.auto}
            onChange={handleToggleAutoBackup}
            label={`Download a JSON backup automatically every ${BACKUP_DUE_DAYS} days`}
          />
        </div>
        <div className="tool-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportJson}>
            <Download size={13} aria-hidden="true" />
            Download JSON backup
          </button>
        </div>
      </section>

      {/* ---------------- PDF export check ---------------- */}
      <section className="ats-card" aria-labelledby="tools-check-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-check-title">
            PDF export check
          </h3>
          <span className="ats-card-meta">
            {checkResult ? (exportCheckPassed(checkResult.checks) ? "Passed" : "Needs review") : "Not run"}
          </span>
        </div>
        <p className="ats-card-copy">
          Checks that the name, contact details, section headings, and bullets are plain selectable text in the right
          order — the things an applicant tracking system reads. Check the print layout, or choose a PDF you saved to
          confirm the round trip.
        </p>
        <div className="tool-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCheckPrint}>
            <FileCheck2 size={13} aria-hidden="true" />
            Check print layout
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => pdfInputRef.current?.click()}
            disabled={checkingPdf}
          >
            <Sparkles size={13} aria-hidden="true" />
            {checkingPdf ? "Reading PDF…" : "Check a saved PDF"}
          </button>
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleCheckPdfFile}
          />
        </div>
        {checkResult ? (
          <div className="check-result">
            <p className="check-source">Source: {checkResult.source}</p>
            <ul className="check-list">
              {checkResult.checks.map((check) => (
                <li key={check.id} className={`check-item${check.ok ? " is-pass" : " is-fail"}`}>
                  <span className="check-mark" aria-hidden="true">
                    {check.ok ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
                  </span>
                  <span className="check-copy">
                    <strong>{check.label}</strong>
                    <span>{check.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* ---------------- Share link ---------------- */}
      <section className="ats-card" aria-labelledby="tools-share-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-share-title">
            Read-only share link
          </h3>
          <span className="ats-card-meta">
            <Link2 size={12} aria-hidden="true" /> No server
          </span>
        </div>
        <p className="ats-card-copy">
          Packs this resume and its layout into the link itself. Anyone with the link can view, print, or import a copy,
          but cannot change yours. The link contains your resume details, so share it only with people you trust.
        </p>
        <div className="tool-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCreateShare}>
            <Link2 size={13} aria-hidden="true" />
            {share ? "Refresh link" : "Create share link"}
          </button>
        </div>
        {share ? (
          <div className="share-box">
            <label className="visually-hidden" htmlFor="share-url">
              Read-only share link
            </label>
            <input
              id="share-url"
              className="input share-url"
              type="text"
              readOnly
              value={share.url}
              onFocus={(event) => event.currentTarget.select()}
            />
            <div className="tool-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyShare()}>
                <Copy size={13} aria-hidden="true" />
                Copy link
              </button>
              <a className="btn btn-ghost btn-sm" href={share.url} target="_blank" rel="noopener noreferrer">
                Open preview
              </a>
            </div>
            {share.photoDropped ? (
              <p className="tool-status">
                <AlertTriangle size={13} aria-hidden="true" /> The photo was left out to keep the link short. Export a
                PDF if the photo matters.
              </p>
            ) : null}
            {share.tooLarge ? (
              <p className="tool-status is-error">
                <AlertTriangle size={13} aria-hidden="true" /> This link is very long and some chat apps may cut it.
                A PDF or JSON export is safer.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* ---------------- AI settings ---------------- */}
      <section className="ats-card" aria-labelledby="tools-ai-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-ai-title">
            AI rewrites (your own key)
          </h3>
          <span className="ats-card-meta">
            {aiReady ? `On · ${aiSettings.model}` : "Off · local presets only"}
          </span>
        </div>
        <p className="ats-card-copy">
          Optional. Add an OpenAI-compatible API key to get extra bullet rewrites and drafts, summary suggestions,
          and AI cover letter drafts. The key is stored only in this browser and is sent only to the provider you
          choose, straight from this page. AETHER has no server, and the local preset rewrites always stay
          available without a key.
        </p>

        <div className="ai-guide">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            aria-expanded={guideOpen}
            aria-controls="ai-key-guide"
            onClick={() => setGuideOpen((open) => !open)}
          >
            <BookOpen size={13} aria-hidden="true" />
            {guideOpen ? "Hide setup guide" : "How to add and use your key"}
          </button>
          {guideOpen ? (
            <div className="ai-guide-body" id="ai-key-guide">
              <ol className="ai-guide-steps">
                <li className="ai-guide-step">
                  <span className="ai-guide-step-title">1. Get a key from your provider</span>
                  <ul className="ai-guide-list">
                    <li>
                      <strong>OpenAI:</strong> sign in at{" "}
                      <a
                        className="ai-guide-link"
                        href={AI_PROVIDER_META.openai.keysUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        platform.openai.com/api-keys
                      </a>
                      , press <strong>Create new secret key</strong>, and copy the value that starts with{" "}
                      <code>sk-</code>. OpenAI shows it only once.
                    </li>
                    <li>
                      <strong>Google Gemini (free tier):</strong> open{" "}
                      <a
                        className="ai-guide-link"
                        href={AI_PROVIDER_META.google.keysUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        aistudio.google.com/apikey
                      </a>
                      , sign in with a Google account, and press <strong>Create API key</strong>. Copy the key that
                      starts with <code>AIza</code>. Then choose <strong>Google Gemini</strong> in the Provider list;
                      the base URL and a model fill in for you. The free tier needs no credit card.
                    </li>
                    <li>
                      <strong>OpenRouter:</strong> create a key at{" "}
                      <a
                        className="ai-guide-link"
                        href={AI_PROVIDER_META.openrouter.keysUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        openrouter.ai/keys
                      </a>
                      . One key works with models from many companies.
                    </li>
                    <li>
                      <strong>Another provider or a local model:</strong> use any address that accepts OpenAI-style
                      requests. The base URL usually ends with <code>/v1</code>.
                    </li>
                  </ul>
                </li>
                <li className="ai-guide-step">
                  <span className="ai-guide-step-title">2. Paste it into the form below</span>
                  <p>
                    Choose the provider, paste the key into <strong>API key</strong>, and keep the model or type
                    another one. The base URL fills in for OpenAI, Google Gemini and OpenRouter. Press{" "}
                    <strong>Save AI settings</strong>, then <strong>Test connection</strong>. A short reply means it
                    works. With <strong>Custom</strong>, type the full base URL and the model name yourself.
                  </p>
                </li>
                <li className="ai-guide-step">
                  <span className="ai-guide-step-title">3. Use it on your resume</span>
                  <ul className="ai-guide-list">
                    <li>
                      <strong>Rewrite or draft a bullet:</strong> open a role in the <strong>Content</strong> tab and
                      press <strong>Enhance</strong> on a bullet, then pick an AI option. On an empty bullet the
                      button reads <strong>Draft with AI</strong> and builds three drafts from the role details and
                      the other bullets in that role. AI options appear after the local presets. Check every fact
                      and number before you apply.
                    </li>
                    <li>
                      <strong>Summary:</strong> open <strong>Profile summary</strong> in the <strong>Content</strong>{" "}
                      tab and press <strong>Suggest a draft</strong> or <strong>Suggest rewrites</strong>. Pick an
                      option to put it in the summary box, then edit it so it sounds like you.
                    </li>
                    <li>
                      <strong>Cover letter:</strong> in this tab, choose a tone under <strong>Cover letter</strong> and
                      press <strong>AI draft</strong>. Edit the text so it sounds like you.
                    </li>
                  </ul>
                </li>
                <li className="ai-guide-step">
                  <span className="ai-guide-step-title">4. Keep control of your key</span>
                  <ul className="ai-guide-list">
                    <li>The key is saved only in this browser. It is not in exports, backups, or share links.</li>
                    <li>
                      Requests go from this page straight to the provider you chose. The text you ask AI to rewrite is
                      sent to that provider. AETHER has no server and never sees your key.
                    </li>
                    <li>Use a limited key that you can revoke. Press <strong>Remove key</strong> on a shared computer.</li>
                    <li>
                      <strong>Google free tier:</strong> Google may use free-tier text to improve its products, and
                      reviewers may read it. Later switch to a paid tier or another provider for private text.
                    </li>
                    <li>
                      If <strong>Test connection</strong> fails, check the key, base URL, and model. Some providers
                      block calls from browsers. Local presets and the local cover letter draft always work without a
                      key.
                    </li>
                  </ul>
                </li>
              </ol>
            </div>
          ) : null}
        </div>
        <div className="form-grid cols-2 tool-ai-grid">
          <label className="tool-field">
            <span className="tool-field-label">Provider</span>
            <select
              className="select"
              value={aiDraft.provider}
              onChange={(event) => handleProviderChange(event.target.value as AiProviderId)}
            >
              {AI_PROVIDER_IDS.map((id) => (
                <option key={id} value={id}>
                  {AI_PROVIDER_META[id].label}
                </option>
              ))}
            </select>
          </label>
          <label className="tool-field">
            <span className="tool-field-label">Model</span>
            <input
              className="input"
              type="text"
              value={aiDraft.model}
              placeholder={providerMeta.defaultModel || "Model name"}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setAiDraft((previous) => ({ ...previous, model: event.target.value }))}
            />
          </label>
        </div>
        <label className="tool-field">
          <span className="tool-field-label">Base URL (OpenAI-compatible)</span>
          <input
            className="input"
            type="url"
            value={aiDraft.baseUrl}
            placeholder="https://api.openai.com/v1"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setAiDraft((previous) => ({ ...previous, baseUrl: event.target.value }))}
          />
        </label>
        <label className="tool-field">
          <span className="tool-field-label">API key</span>
          <input
            className="input"
            type="password"
                          value={keyDraft}
              placeholder={
                aiDraft.provider === "google" ? "AIza…" : aiDraft.provider === "custom" ? "Your API key" : "sk-…"
              }
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setKeyDraft(event.target.value)}
          />
        </label>
        <div className="tool-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveAi}>
            <Save size={13} aria-hidden="true" />
            Save AI settings
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void handleTestAi()}
            disabled={aiTesting || !keyDraft.trim() || !aiDraft.baseUrl.trim() || !aiDraft.model.trim()}
          >
            <Sparkles size={13} aria-hidden="true" />
            {aiTesting ? "Testing…" : "Test connection"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearAi}>
            <Trash2 size={13} aria-hidden="true" />
            Remove key
          </button>
        </div>
        <p className="group-hint">
          Current provider page:{" "}
          {providerMeta.keysUrl ? (
            <a className="ai-guide-link" href={providerMeta.keysUrl} target="_blank" rel="noopener noreferrer">
              {providerMeta.label} API keys
            </a>
          ) : (
            "add your endpoint URL and model name"
          )}
          . Use a limited key you can revoke. If the provider blocks browser requests (CORS), the test shows an error
          and the local presets keep working.
        </p>
      </section>

      {/* ---------------- Import note ---------------- */}
      <section className="ats-card" aria-labelledby="tools-import-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tools-import-title">
            LinkedIn PDF import
          </h3>
          <span className="ats-card-meta">Automatic</span>
        </div>
        <p className="ats-card-copy">
          Use Import in the top bar and pick the PDF from LinkedIn&apos;s “Save to PDF” menu. LinkedIn exports are
          detected automatically and read with a dedicated parser; the review dialog still opens before anything
          changes. Scanned or image-only PDFs still cannot be read.
        </p>
      </section>

      {/* ---------------- Dialogs ---------------- */}
      <ConfirmDialog
        open={pendingVariantDelete !== null}
        title={`Delete variant “${pendingVariantDelete?.name ?? ""}”?`}
        description="The saved copy, its layout, and its target job description are removed from this browser. Your current resume is not changed."
        confirmLabel="Delete variant"
        cancelLabel="Keep variant"
        onCancel={() => setPendingVariantDelete(null)}
        onConfirm={() => {
          if (pendingVariantDelete) {
            deleteVariant(pendingVariantDelete.id);
            onNotify(`Variant “${pendingVariantDelete.name}” deleted.`, "info");
          }
          setPendingVariantDelete(null);
        }}
      />

      <ConfirmDialog
        open={pendingDraftDelete !== null}
        title={`Delete draft “${pendingDraftDelete?.name ?? ""}”?`}
        description="This saved draft is removed from this browser. Your current resume is not changed."
        confirmLabel="Delete draft"
        cancelLabel="Keep draft"
        onCancel={() => setPendingDraftDelete(null)}
        onConfirm={() => {
          if (pendingDraftDelete) {
            deleteDraft(pendingDraftDelete.id);
            onNotify(`Draft “${pendingDraftDelete.name}” deleted.`, "info");
          }
          setPendingDraftDelete(null);
        }}
      />

      <Modal
        open={diffDraft !== null}
        onClose={() => setDiffDraft(null)}
        title={`Compare “${diffDraft?.name ?? ""}” with the current resume`}
        eyebrow="Draft comparison"
        description="Left side is the saved draft, right side is the current resume. Only differences are listed."
        size="lg"
        closeLabel="Close comparison"
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setDiffDraft(null)}>
            Close
          </button>
        }
      >
        {diffLines.length === 0 ? (
          <p className="empty-note">No differences: the current resume matches this draft.</p>
        ) : (
          <>
            <p className="tool-status">
              {diffLines.length} {diffLines.length === 1 ? "difference" : "differences"}: {diffCounts.added} added ·{" "}
              {diffCounts.removed} removed · {diffCounts.changed} changed
            </p>
            <ul className="diff-list">
              {diffLines.map((line, index) => (
                <li key={`${line.area}-${index}`} className={`diff-line is-${line.kind}`}>
                  <span className="diff-area">{line.area}</span>
                  <span className="diff-text">{line.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Modal>
    </div>
  );
}
