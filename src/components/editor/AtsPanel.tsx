"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { ArrowUpDown, Check, Eye, EyeOff, Minus, ShieldCheck, Sparkles } from "lucide-react";
import { JobLinkImport } from "@/components/editor/JobLinkImport";
import { TiltCard3D } from "@/components/motion/TiltCard3D";
import { SAMPLE_JOB_DESCRIPTION } from "@/lib/sampleResume";
import { AiError } from "@/lib/aiClient";
import {
  aiAtsCategories,
  aiAtsIssues,
  atsSignature,
  bandForAtsScore,
  getAiAtsReviewSnapshot,
  getServerAiAtsReviewSnapshot,
  runAiAtsReview,
  subscribeAiAtsReview,
} from "@/lib/aiAts";
import {
  getAiSettingsSnapshot,
  getServerAiSettingsSnapshot,
  isAiConfigured,
  subscribeAiSettings,
} from "@/lib/aiSettings";
import { buildPerfectChecks, perfectProgress } from "@/lib/cvChecklist";
import { TEXT_LIMITS } from "@/lib/design";
import { DURATIONS, EASINGS, TILT } from "@/lib/motion/motion-tokens";
import { countWords } from "@/lib/resumeDisplay";
import { classifySkill } from "@/lib/resumeTextParser";
import { buildTailorPlan, sortBulletsByMatch, sortExperienceByMatch } from "@/lib/tailor";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { AnalyzerIssue, AtsReport, LevelBand, ToastTone } from "@/types/resume";

const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const VISIBLE_ISSUES = 5;

const BAND_COPY: Record<LevelBand, string> = {
  Elite: "Elite signal. Keep every claim specific, honest, and easy to verify in an interview.",
  Strong: "Strong signal. A few focused edits will tighten the story and the scan.",
  Developing: "Developing signal. Clear the high-priority fixes below first.",
  Entry: "Early signal. Start with a target role, outcome bullets, and complete contact details.",
};

const SEVERITY_LABEL: Record<AnalyzerIssue["severity"], string> = {
  high: "High priority",
  medium: "Medium priority",
  low: "Low priority",
};

export function AtsPanel({
  report,
  onNavigate,
  onNotify,
}: {
  report: AtsReport;
  onNavigate: (target: NonNullable<AnalyzerIssue["target"]>) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const targetJD = useResumeStore((state) => state.targetJD);
  const setTargetJD = useResumeStore((state) => state.setTargetJD);
  const data = useResumeStore((state) => state.data);
  const design = useResumeStore((state) => state.design);
  const addSkill = useResumeStore((state) => state.addSkill);
  const updateBullet = useResumeStore((state) => state.updateBullet);
  const setExperienceList = useResumeStore((state) => state.setExperienceList);
  const setExperienceHidden = useResumeStore((state) => state.setExperienceHidden);
  const [showAllIssues, setShowAllIssues] = useState(false);
  const tailor = useMemo(() => buildTailorPlan(data, targetJD), [data, targetJD]);

  /* Optional AI review: when the visitor saved an API key, their model checks ATS
     friendliness, scores the CV, and writes the fixes. The local analyzer stays in
     charge until a review matches the current resume, target job, and model. */
  const aiSettings = useSyncExternalStore(subscribeAiSettings, getAiSettingsSnapshot, getServerAiSettingsSnapshot);
  const aiReady = isAiConfigured(aiSettings);
  const aiReview = useSyncExternalStore(subscribeAiAtsReview, getAiAtsReviewSnapshot, getServerAiAtsReviewSnapshot);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiSignature = useMemo(
    () => atsSignature(data, design, targetJD, aiSettings),
    [data, design, targetJD, aiSettings],
  );
  const aiCurrent = aiReady && aiReview !== null && aiReview.signature === aiSignature;
  const activeReport = useMemo(() => {
    if (!aiCurrent || !aiReview) return report;
    return {
      ...report,
      overall: aiReview.overall,
      band: bandForAtsScore(aiReview.overall),
      categories: aiAtsCategories(aiReview, report.categories),
      issues: aiAtsIssues(aiReview),
    };
  }, [aiCurrent, aiReview, report]);

  const handleAiReview = async () => {
    setAiBusy(true);
    setAiError(null);
    try {
      await runAiAtsReview(data, design, targetJD, aiSettings);
      onNotify("AI ATS review ready. The score and fixes now come from your model.", "success");
    } catch (error) {
      setAiError(
        error instanceof AiError
          ? error.message
          : "The AI review failed. Try again, or check Tools → AI settings.",
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleSortRoles = () => {
    setExperienceList(sortExperienceByMatch(data.experience, tailor));
    onNotify("Roles reordered by target-job match, strongest first.", "success");
  };
  const handleSortAllBullets = () => {
    const next = data.experience.map((exp) => sortBulletsByMatch([exp], exp.id, tailor)[0]);
    setExperienceList(next);
    onNotify("Bullets in every role reordered by target-job match.", "success");
  };
  const handleSortRoleBullets = (experienceId: string) => {
    setExperienceList(sortBulletsByMatch(data.experience, experienceId, tailor));
    onNotify("Bullets reordered by target-job match, strongest first.", "success");
  };

  /** Applies a deterministic fix straight to the live resume; the analyzer re-runs on its own. */
  const applyFix = (issue: AnalyzerIssue): boolean => {
    const fix = issue.fix;
    if (!fix) return false;
    if (fix.kind === "add-skill") {
      const exists = data.skills.some(
        (skill) => skill.name.toLowerCase() === fix.skill.toLowerCase(),
      );
      addSkill(fix.skill, classifySkill(fix.skill));
      onNotify(
        exists
          ? `“${fix.skill}” is already in your skills list.`
          : `Added “${fix.skill}” to Skills. Keep it only if it is genuinely true.`,
        exists ? "info" : "success",
      );
      return true;
    }
    if (fix.kind === "replace-opener") {
      const experience = useResumeStore
        .getState()
        .data.experience.find((item) => item.id === fix.experienceId);
      const bullet = experience?.bullets.find((item) => item.id === fix.bulletId);
      if (!bullet) return false;
      const trimmed = bullet.text.trim();
      if (!trimmed.toLowerCase().startsWith(fix.opener)) return false;
      const rest = trimmed.slice(fix.opener.length).trimStart();
      updateBullet(
        fix.experienceId,
        fix.bulletId,
        rest ? `${fix.replacement} ${rest}` : fix.replacement,
      );
      onNotify(
        `Replaced “${issue.message.match(/“([^”]+)”/)?.[1] ?? fix.opener.trim()}” with “${fix.replacement}”. Adjust it if another verb fits better.`,
        "success",
      );
      return true;
    }
    return false;
  };

  const handleIssueClick = (issue: AnalyzerIssue) => {
    if (issue.fix && applyFix(issue)) return;
    if (issue.target) onNavigate(issue.target);
  };

  const issueActionLabel = (issue: AnalyzerIssue): string | null => {
    if (issue.fix) return issue.fix.kind === "add-skill" ? "Add skill" : "Fix verb";
    if (issue.target) return issue.source === "ai" ? "Open" : "Fix";
    return null;
  };

  const perfectChecks = buildPerfectChecks(data, report, design);
  const perfect = perfectProgress(perfectChecks);

  const visibleIssues = showAllIssues
    ? activeReport.issues
    : activeReport.issues.slice(0, VISIBLE_ISSUES);
  const hiddenIssueCount = activeReport.issues.length - visibleIssues.length;
  const dashOffset = RING_CIRCUMFERENCE * (1 - activeReport.overall / 100);
  const jdWords = countWords(targetJD);

  const [highCount, mediumCount, lowCount] = [
    activeReport.issues.filter((issue) => issue.severity === "high").length,
    activeReport.issues.filter((issue) => issue.severity === "medium").length,
    activeReport.issues.filter((issue) => issue.severity === "low").length,
  ];
  const aiStale = aiReady && aiReview !== null && !aiCurrent;

  return (
    <div className="ats-panel">
      <section className="ats-card ats-ai-card" aria-labelledby="ats-ai-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="ats-ai-title">
            AI ATS review
          </h3>
          <span className="ats-card-meta">
            {!aiReady ? "No key set" : aiBusy ? "Checking…" : aiCurrent ? `AI score ${activeReport.overall}/100` : "Ready"}
          </span>
        </div>
        {!aiReady ? (
          <p className="empty-note">
            Add your own API key in Tools → AI settings to let your chosen model check ATS
            friendliness, score this CV, and write the fixes. Until then, the score and fixes below
            come from the local rules and nothing leaves this browser.
          </p>
        ) : (
          <>
            <p className="ats-card-copy">
              {aiCurrent && aiReview
                ? `Scored by ${aiReview.model}. The score, breakdown, and priority fixes below come from your model. Check every suggestion before you apply it.`
                : "Your model reads the CV and the target job description, then scores ATS friendliness and writes concrete fixes. The text goes straight to your provider with your key; nothing passes through AETHER."}
            </p>
            <div className="tool-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleAiReview}
                disabled={aiBusy}
              >
                <Sparkles size={13} aria-hidden="true" />
                {aiBusy ? "Reviewing…" : aiCurrent ? "Review again" : "Review with AI"}
              </button>
              {aiStale && !aiBusy && aiReview ? (
                <span className="ai-review-stale" role="status">
                  The CV, target job, or model changed after the last AI review ({aiReview.overall}/100 with{" "}
                  {aiReview.model}). Run it again for a fresh score; the local score shows below until then.
                </span>
              ) : null}
            </div>
            {aiError ? (
              <p className="ats-ai-error" role="alert">
                {aiError}
              </p>
            ) : null}
          </>
        )}
      </section>

      <TiltCard3D className="tilt-card-score" glare maxTilt={TILT.heroTiltDeg}>
      <section className="ats-card score-card" aria-labelledby="ats-score-title">
        <div className="score-main">
          <div className="score-ring-wrap">
            <svg
              className="score-ring"
              viewBox="0 0 88 88"
              role="img"
              aria-label={`ATS readiness ${activeReport.overall} out of 100, band ${activeReport.band}${aiCurrent ? `, scored by ${aiReview?.model}` : ", local score"}`}
            >
              <defs>
                <linearGradient id="ats-score-gradient" x1="10" y1="78" x2="78" y2="10" gradientUnits="userSpaceOnUse">
                  <stop style={{ stopColor: "var(--accent-2, #6366F1)" }} />
                  <stop offset="1" style={{ stopColor: "var(--accent, #38BDF8)" }} />
                </linearGradient>
              </defs>
              <circle
                cx="44"
                cy="44"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="6"
              />
              <motion.circle
                cx="44"
                cy="44"
                r={RING_RADIUS}
                fill="none"
                stroke="url(#ats-score-gradient)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                initial={false}
                animate={{ strokeDashoffset: dashOffset }}
                transition={{ duration: DURATIONS.slow + 0.3, ease: EASINGS.out }}
                transform="rotate(-90 44 44)"
              />
            </svg>
            <div className="score-center">
              <span className="score-number" aria-hidden="true">
                {activeReport.overall}
              </span>
              <span className="score-denom" aria-hidden="true">
                /100
              </span>
            </div>
          </div>
          <div className="score-copy">
            <span className="ats-eyebrow" id="ats-score-title">
              {aiCurrent ? "ATS readiness · AI review" : "ATS readiness · local check"}
            </span>
            <span className={`score-band band-${activeReport.band.toLowerCase()}`}>{activeReport.band}</span>
            <p className="score-note">{aiCurrent && aiReview?.summary ? aiReview.summary : BAND_COPY[activeReport.band]}</p>
          </div>
        </div>
        <div className="score-foot">
          <Sparkles size={13} aria-hidden="true" />
          <span>
            {aiCurrent && aiReview
              ? `Scored by ${aiReview.model} with your API key. Check every point before you apply it.`
              : "Weighted from impact, verbs, contact, keywords, and clarity."}
          </span>
        </div>
      </section>
      </TiltCard3D>

      {aiCurrent ? null : (
        <section className="ats-card readability-card" aria-label="Readability index">
          <div className="readability-score">
            <span className="readability-number">{report.readability}</span>
            <span className="readability-band">{report.readabilityBand}</span>
          </div>
          <div className="readability-copy">
            <h3 className="ats-card-title">ATS readability index</h3>
            <p className="ats-card-copy">{report.readabilityNote}</p>
          </div>
        </section>
      )}

      <section className="ats-card perfect-card" aria-labelledby="perfect-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="perfect-title">
            Perfect CV checklist
          </h3>
          <span className="ats-card-meta">
            {perfect.passed}/{perfect.total} ready
          </span>
        </div>
        <div
          className={cn("perfect-meter", perfect.passed === perfect.total && "is-complete")}
          role="img"
          aria-label={`${perfect.passed} of ${perfect.total} checks passed`}
        >
          <span style={{ width: `${perfect.percent}%` }} />
        </div>
        <ul className="perfect-list">
          {perfectChecks.map((check) => (
            <li
              key={check.id}
              className={cn("perfect-item", check.passed ? "is-pass" : "is-todo")}
            >
              <span className="perfect-mark" aria-hidden="true">
                {check.passed ? <Check size={12} strokeWidth={3} /> : <Minus size={12} strokeWidth={3} />}
              </span>
              <span className="perfect-copy">
                <strong>{check.title}</strong>
                {check.passed ? null : <span>{check.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="perfect-note">
          Every check passing means the résumé is complete, quantified, dated, and ATS-ready — the
          finish-line list before you export the PDF.
        </p>
      </section>

      <section className="ats-card" aria-labelledby="ats-breakdown-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="ats-breakdown-title">
            Score breakdown
          </h3>
          <span className="ats-card-meta">{aiCurrent ? `AI · ${aiReview?.model}` : "Local · Live"}</span>
        </div>
        <ul className="category-list">
          {activeReport.categories.map((category) => (
            <li key={category.id} className="category-row">
              <div className="category-head">
                <span className="category-label">{category.label}</span>
                <span className="category-score">{category.score}</span>
              </div>
              <div
                className="category-bar"
                role="progressbar"
                aria-label={category.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={category.score}
              >
                <motion.span
                  className="category-fill"
                  initial={false}
                  animate={{ width: `${category.score}%` }}
                  transition={{ type: "spring", stiffness: 180, damping: 28 }}
                />
              </div>
              <p className="category-detail">{category.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="ats-card" aria-labelledby="jd-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="jd-title">
            Target role description
          </h3>
          <div className="jd-actions">
            <button
              type="button"
              className="ats-text-btn"
              onClick={() => {
                setTargetJD(SAMPLE_JOB_DESCRIPTION);
                onNotify("Sample target role loaded.", "info");
              }}
            >
              Use sample JD
            </button>
            <button
              type="button"
              className="ats-text-btn"
              disabled={targetJD.length === 0}
              onClick={() => {
                setTargetJD("");
                onNotify("Target role cleared.", "info");
              }}
            >
              Clear
            </button>
          </div>
        </div>
        <JobLinkImport onNotify={onNotify} />
        <label htmlFor="target-jd" className="visually-hidden">
          Paste the job description you want to target
        </label>
        <textarea
          id="target-jd"
          className="textarea jd-input"
          rows={8}
          value={targetJD}
          maxLength={TEXT_LIMITS.jd}
          placeholder="Or paste the job description text here to see matched and missing keywords. Nothing leaves this browser."
          onChange={(event) => setTargetJD(event.target.value)}
        />
        <div className="jd-meta">
          <span>{jdWords} words</span>
          <span>Analyzed locally · never uploaded</span>
        </div>
      </section>

      <section className="ats-card" aria-labelledby="keywords-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="keywords-title">
            Keyword overlap
          </h3>
          <span className="ats-card-score">
            {report.hasJobDescription ? `${report.keywordCoverage}%` : "—"}
          </span>
        </div>

        {report.hasJobDescription ? (
          <>
            <div className="keyword-meter" aria-hidden="true">
              <motion.span
                className="keyword-meter-fill"
                initial={false}
                animate={{ width: `${report.keywordCoverage}%` }}
                transition={{ type: "spring", stiffness: 180, damping: 28 }}
              />
            </div>
            {report.matchedKeywords.length > 0 ? (
              <div className="keyword-group">
                <span className="keyword-group-label">
                  Found · {report.matchedKeywords.length}
                </span>
                <div className="chip-row">
                  {report.matchedKeywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="keyword-chip is-matched"
                      title={`“${keyword}” appears in your resume`}
                    >
                      <Check size={11} aria-hidden="true" />
                      {keyword}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="empty-note">No exact keyword matches yet. Mirror the role&apos;s language where it is true.</p>
            )}
            {report.missingKeywords.length > 0 ? (
              <div className="keyword-group">
                <span className="keyword-group-label">
                  Not found · {report.missingKeywords.length}
                </span>
                <div className="chip-row">
                  {report.missingKeywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="keyword-chip is-missing"
                      title={`“${keyword}” is in the target role but not found in your resume`}
                    >
                      <Minus size={11} aria-hidden="true" />
                      {keyword}
                    </span>
                  ))}
                </div>
                <p className="keyword-note">
                  Add a missing keyword only if it is genuinely part of your experience. The
                  analyzer checks exact words and simple plurals, not meaning.
                </p>
              </div>
            ) : (
              <p className="empty-note">Every priority keyword appears in your resume. Verify each one is backed by evidence.</p>
            )}
          </>
        ) : (
          <p className="empty-note">
            Import a job link or paste a description above (or use the sample target role).
            Overlap is measured against the words in your resume, including skills, projects,
            and experience.
          </p>
        )}
      </section>

      <section className="ats-card tailor-card" aria-labelledby="tailor-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="tailor-title">
            Tailor to this job
          </h3>
          <span className="ats-card-meta">
            {tailor.hasJobDescription
              ? `${tailor.roles.length} ${tailor.roles.length === 1 ? "role" : "roles"} ranked`
              : "Needs a target job"}
          </span>
        </div>
        {!tailor.hasJobDescription ? (
          <p className="empty-note">
            Import a job link or paste the target description above (or use the sample target role). Tailoring ranks
            your existing bullets by target keywords without rewriting anything.
          </p>
        ) : tailor.roles.length === 0 ? (
          <p className="empty-note">Add a role in the editor to see how each bullet matches this job.</p>
        ) : (
          <>
            <p className="ats-card-copy">
              Each bullet is scored by how many target keywords it already contains. Nothing is rewritten: put your
              strongest evidence first, or hide a role that does not fit this application. Hidden roles stay in the
              editor and come back with one click.
            </p>
            <div className="tool-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={handleSortRoles}>
                <ArrowUpDown size={13} aria-hidden="true" />
                Sort roles by match
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleSortAllBullets}>
                <ArrowUpDown size={13} aria-hidden="true" />
                Sort all bullets
              </button>
            </div>
            <ul className="tool-list">
              {tailor.roles.map((role) => {
                const label = role.role.trim() || "Untitled role";
                const ranked = [...role.bullets].sort((a, b) => b.score - a.score);
                return (
                  <li key={role.experienceId} className={cn("tool-item tailor-role", role.hidden && "is-hidden-role")}>
                    <div className="tool-item-main">
                      <span className="tool-item-name">
                        {label}
                        {role.company.trim() ? ` · ${role.company.trim()}` : ""}
                        <span className={cn("tool-badge", role.hidden && "is-muted")}>
                          {role.hidden ? "Hidden" : `${role.score}% match`}
                        </span>
                      </span>
                      <span className="tool-item-meta">
                        {role.matched.length > 0
                          ? `Found: ${role.matched.slice(0, 5).join(", ")}${role.matched.length > 5 ? ` +${role.matched.length - 5} more` : ""}`
                          : "No target keywords found in this role yet."}
                      </span>
                      {!role.hidden && ranked.length > 0 ? (
                        <ul className="tailor-bullets">
                          {ranked.slice(0, 3).map((bullet) => (
                            <li key={bullet.id}>
                              <span className="tailor-score">{bullet.score}%</span>
                              <span className="tailor-text">{bullet.text.trim() || "(empty bullet)"}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    <div className="tool-item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleSortRoleBullets(role.experienceId)}
                        disabled={role.hidden || role.bullets.length < 2}
                        title="Move the best-matching bullets to the top of this role"
                      >
                        <ArrowUpDown size={12} aria-hidden="true" />
                        Sort bullets
                      </button>
                      <button
                        type="button"
                        className={cn("btn btn-sm", role.hidden ? "btn-outline" : "btn-ghost")}
                        onClick={() => {
                          setExperienceHidden(role.experienceId, !role.hidden);
                          onNotify(
                            role.hidden
                              ? `“${label}” is shown on the resume again.`
                              : `“${label}” is hidden from the resume. It stays in the editor; press Show role to bring it back.`,
                            "info",
                          );
                        }}
                      >
                        {role.hidden ? <Eye size={12} aria-hidden="true" /> : <EyeOff size={12} aria-hidden="true" />}
                        {role.hidden ? "Show role" : "Hide role"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section className="ats-card" aria-labelledby="issues-title">
        <div className="ats-card-head">
          <h3 className="ats-card-title" id="issues-title">
            Priority fixes
          </h3>
          <span className="ats-card-meta">
            {activeReport.issues.length === 0
              ? "All clear"
              : `${highCount} high · ${mediumCount} medium · ${lowCount} low`}
          </span>
        </div>

        {activeReport.issues.length === 0 ? (
          <div className="issues-clear">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>No priority fixes found. Every bullet carries a metric and an action verb, and your contact block is complete.</p>
          </div>
        ) : (
          <>
            <ul className="issue-list">
              {visibleIssues.map((issue) => {
                const actionLabel = issueActionLabel(issue);
                const content = (
                  <>
                    <span className="issue-severity" aria-hidden="true" />
                    <div className="issue-content">
                      <span className="issue-category">
                        <span className="visually-hidden">{SEVERITY_LABEL[issue.severity]}: </span>
                        {issue.category}
                      </span>
                      <p className="issue-message">{issue.message}</p>
                      {issue.suggestion ? <p className="issue-suggestion">{issue.suggestion}</p> : null}
                    </div>
                    {actionLabel ? (
                      <span className="issue-fix" aria-hidden="true">
                        {actionLabel}
                      </span>
                    ) : null}
                  </>
                );
                return (
                  <li key={issue.id}>
                    {actionLabel ? (
                      <button
                        type="button"
                        className={`issue-row is-actionable issue-${issue.severity}`}
                        onClick={() => handleIssueClick(issue)}
                        aria-label={`${actionLabel} ${issue.category} issue: ${issue.message}`}
                      >
                        {content}
                      </button>
                    ) : (
                      <div className={`issue-row issue-${issue.severity}`}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            {activeReport.issues.length > VISIBLE_ISSUES ? (
              <button
                type="button"
                className="issues-more"
                onClick={() => setShowAllIssues((value) => !value)}
                aria-expanded={showAllIssues}
              >
                {showAllIssues
                  ? "Show fewer fixes"
                  : `Show ${hiddenIssueCount} more ${hiddenIssueCount === 1 ? "fix" : "fixes"}`}
              </button>
            ) : null}
          </>
        )}
      </section>

      <p className="ats-disclaimer">
        {aiCurrent
          ? "This score and these fixes come from the AI model you chose with your own API key. They are coaching notes, not a guarantee of how any employer's software will rank your resume."
          : "ATS scores are a local coaching heuristic, not a guarantee of how any employer's software will rank your resume."}
      </p>
    </div>
  );
}
