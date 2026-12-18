"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, Download, Link2, LoaderCircle } from "lucide-react";
import { fetchJobFromLink, type JobPosting } from "@/lib/jobLink";
import { useResumeStore } from "@/store/useResumeStore";
import type { ToastTone } from "@/types/resume";

/**
 * JobLinkImport — reads a job posting from a pasted link and loads it as the
 * target role description, which is what the keyword match, checklist and
 * overall score are measured against.
 *
 * - The read happens in this browser (`src/lib/jobLink.ts`): Greenhouse, Lever,
 *   Ashby and SmartRecruiters links are read through their public job feeds;
 *   other pages are tried directly. Portals that block cross-origin reads
 *   (LinkedIn, Indeed, Glassdoor, ZipRecruiter, Workday, …) get a message
 *   pointing to the textarea right below.
 * - The "Imported from …" summary only shows while the imported text is still
 *   the target description, so loading the sample, clearing, or editing hides
 *   it automatically.
 */
export function JobLinkImport({
  onNotify,
}: {
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const targetJD = useResumeStore((state) => state.targetJD);
  const setTargetJD = useResumeStore((state) => state.setTargetJD);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; hint?: string } | null>(null);
  const [imported, setImported] = useState<JobPosting | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Cancel an in-flight read if the ATS panel closes (or the studio unmounts).
  useEffect(() => () => abortRef.current?.abort(), []);

  const showSummary = imported !== null && imported.text === targetJD;
  const hasInput = url.trim().length > 0;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !hasInput) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setFailure(null);

    const result = await fetchJobFromLink(url, { signal: controller.signal });
    // A newer submit or an unmount superseded this read; it no longer owns the UI.
    if (controller.signal.aborted) return;
    abortRef.current = null;
    setBusy(false);

    if (!result.ok) {
      if (result.code !== "aborted") setFailure({ message: result.message, hint: result.hint });
      return;
    }

    const posting = result.posting;
    setTargetJD(posting.text);
    setImported(posting);
    const role = posting.title ? `“${posting.title}”` : "the posting";
    onNotify(
      `Imported ${role} from ${posting.sourceLabel} — ${posting.wordCount} words. Keywords, checklist and score updated.`,
      "success",
    );
  };

  return (
    <div className="jd-import">
      <form className="jd-link-form" onSubmit={handleSubmit} noValidate>
        <div className="jd-link-field">
          <Link2 size={14} aria-hidden="true" />
          <label htmlFor="jd-link" className="visually-hidden">
            Job posting link
          </label>
          <input
            id="jd-link"
            className="input jd-link-input"
            type="url"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Paste a job link"
            value={url}
            disabled={busy}
            aria-describedby="jd-link-hint"
            aria-invalid={failure ? true : undefined}
            onChange={(event) => {
              setUrl(event.target.value);
              if (failure) setFailure(null);
            }}
          />
        </div>
        <button
          type="submit"
          className="btn btn-ghost jd-link-btn"
          disabled={busy || !hasInput}
          aria-label={busy ? "Reading the job link" : "Import job description from link"}
        >
          {busy ? (
            <LoaderCircle size={14} className="spin" aria-hidden="true" />
          ) : (
            <Download size={14} aria-hidden="true" />
          )}
          <span>{busy ? "Reading…" : "Import"}</span>
        </button>
      </form>

      <p className="jd-link-hint" id="jd-link-hint">
        Reads the posting straight from Greenhouse, Lever, Ashby or SmartRecruiters — and other
        pages that allow it. LinkedIn, Indeed, Glassdoor and Workday block link reads: paste
        their text below instead.
      </p>

      {failure ? (
        <p className="jd-link-error" role="alert">
          {failure.message}
          {failure.hint ? <span className="jd-link-error-hint"> {failure.hint}</span> : null}
        </p>
      ) : null}

      {showSummary && imported ? (
        <div className="jd-import-summary" role="status">
          <span className="jd-import-badge">
            <BadgeCheck size={12} aria-hidden="true" />
            Imported from {imported.sourceLabel}
          </span>
          <span className="jd-import-title">
            {imported.title}
            {imported.company ? ` · ${imported.company}` : ""}
          </span>
          {imported.location ? <span className="jd-import-meta">{imported.location}</span> : null}
          <span className="jd-import-meta jd-import-count">
            {imported.wordCount} words{imported.truncated ? " · trimmed to fit" : ""}
          </span>
        </div>
      ) : null}
    </div>
  );
}
