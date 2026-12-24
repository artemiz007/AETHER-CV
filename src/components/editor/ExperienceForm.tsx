"use client";

import { useMemo, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Minus, Plus, Sparkles, Trash2 } from "lucide-react";
import { TextField } from "@/components/ui/FormControls";
import {
  getAiSettingsSnapshot,
  getServerAiSettingsSnapshot,
  isAiConfigured,
  subscribeAiSettings,
} from "@/lib/aiSettings";
import { analyzeResume, extractKeywords, getBulletSignals, textHasKeyword } from "@/lib/atsAnalyzer";
import { TEXT_LIMITS } from "@/lib/design";
import { cn, truncate } from "@/lib/utils";
import { DETENTS, LIST_ITEM, LIST_ROW, SPRINGS } from "@/lib/motion/motion-tokens";
import { useResumeStore } from "@/store/useResumeStore";
import type { Bullet, EnhanceRequest, ExperienceItem } from "@/types/resume";
import type { DeleteRequest } from "./deleteRequest";

const SPRING = SPRINGS.studio;
const TAP = { scale: 0.96 };

function BulletRow({
  bullet,
  index,
  exp,
  aiReady,
  jdKeywords,
  jdMissing,
  onChange,
  onRemove,
  onEnhance,
}: {
  bullet: Bullet;
  index: number;
  exp: ExperienceItem;
  aiReady: boolean;
  /** Target-job keywords (from the ATS tab). Empty when no job description is set. */
  jdKeywords: string[];
  /** Target-job keywords that are missing from the whole resume. */
  jdMissing: string[];
  onChange: (text: string) => void;
  onRemove: () => void;
  onEnhance: (request: EnhanceRequest) => void;
}) {
  const signals = getBulletSignals(bullet.text);
  const isEmpty = bullet.text.trim().length === 0;
  const rows = Math.min(6, Math.max(3, Math.ceil(bullet.text.length / 56)));
  const roleLabel = exp.role.trim() || "this role";
  const foundKeywords = isEmpty ? [] : jdKeywords.filter((keyword) => textHasKeyword(bullet.text, keyword));
  const extraFound = foundKeywords.length - 6;

  return (
    <motion.div
      layout="position"
      className="bullet-row"
      variants={LIST_ROW}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="bullet-meta">
        <span className="bullet-label">Bullet {String(index + 1).padStart(2, "0")}</span>
        <div className="bullet-flags" aria-live="polite">
          {isEmpty ? (
            <span className="bullet-flag is-muted">Empty</span>
          ) : (
            <>
              <span
                className={cn("bullet-flag", signals.hasMetric ? "is-on" : "is-off")}
                title={signals.hasMetric ? "Contains a quantified result" : "No number found yet"}
              >
                {signals.hasMetric ? "Metric" : "No metric"}
              </span>
              <span
                className={cn("bullet-flag", signals.opensWithVerb ? "is-on" : "is-off")}
                title={
                  signals.weakOpener
                    ? `Opens with “${signals.weakOpener}”`
                    : signals.opensWithVerb
                      ? "Opens with an action verb"
                      : "Open with a strong action verb"
                }
              >
                {signals.opensWithVerb ? "Action verb" : "Verb?"}
              </span>
              <span className="bullet-words">{signals.words}w</span>
            </>
          )}
        </div>
      </div>

      <textarea
        id={`bullet-${bullet.id}`}
        className="textarea bullet-input"
        rows={rows}
        value={bullet.text}
        maxLength={TEXT_LIMITS.bullet}
        placeholder="Led … , delivering … (add a number wherever you can)"
        aria-label={`Bullet ${index + 1} for ${roleLabel}`}
        onChange={(event) => onChange(event.target.value)}
      />

      {!isEmpty && jdKeywords.length > 0 ? (
        <div className="bullet-keywords" aria-live="polite">
          <span className="bullet-keywords-label">Job keywords</span>
          {foundKeywords.length > 0 ? (
            foundKeywords.slice(0, 6).map((keyword) => (
              <span key={keyword} className="bullet-kw is-found" title={`“${keyword}” is in this bullet`}>
                <Check size={10} strokeWidth={3} aria-hidden="true" />
                {keyword}
              </span>
            ))
          ) : (
            <span className="bullet-kw is-none" title="No target-job keyword in this bullet yet">
              No match
            </span>
          )}
          {extraFound > 0 ? <span className="bullet-kw is-more">+{extraFound}</span> : null}
          {jdMissing.slice(0, 3).map((keyword) => (
            <span
              key={keyword}
              className="bullet-kw is-missing"
              title={`“${keyword}” is in the target job but missing from your whole resume`}
            >
              <Minus size={10} strokeWidth={3} aria-hidden="true" />
              {keyword}
            </span>
          ))}
        </div>
      ) : null}

      <div className="bullet-actions">
        <button
          type="button"
          className="btn btn-subtle btn-sm enhance-btn"
          disabled={isEmpty && !aiReady}
          title={
            isEmpty
              ? aiReady
                ? "Draft three options with your AI provider"
                : "Write a bullet first, then enhance it"
              : "Open the AI bullet enhancer"
          }
          onClick={() =>
            onEnhance({
              experienceId: exp.id,
              bulletId: bullet.id,
              bulletText: bullet.text,
              role: exp.role,
              company: exp.company,
              roleBullets: exp.bullets
                .filter((item) => item.id !== bullet.id && item.text.trim())
                .map((item) => item.text.trim()),
            })
          }
        >
          <Sparkles size={13} aria-hidden="true" />
          {isEmpty && aiReady ? "Draft with AI" : "Enhance"}
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-danger"
          onClick={onRemove}
          aria-label={`Remove bullet ${index + 1} from ${roleLabel}`}
          title="Remove bullet"
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    </motion.div>
  );
}

export function ExperienceForm({
  onRequestDelete,
  onEnhance,
}: {
  onRequestDelete: (request: DeleteRequest) => void;
  onEnhance: (request: EnhanceRequest) => void;
}) {
  const data = useResumeStore((state) => state.data);
  const experience = data.experience;
  const targetJD = useResumeStore((state) => state.targetJD);
  const jdKeywords = useMemo(() => {
    const jd = targetJD.trim();
    return jd.length >= 30 ? extractKeywords(jd) : [];
  }, [targetJD]);
  const jdMissing = useMemo(
    () => (jdKeywords.length > 0 ? analyzeResume(data, targetJD).missingKeywords : []),
    [data, targetJD, jdKeywords],
  );
  const addExperience = useResumeStore((state) => state.addExperience);
  const updateExperience = useResumeStore((state) => state.updateExperience);
  const removeExperience = useResumeStore((state) => state.removeExperience);
  const moveExperience = useResumeStore((state) => state.moveExperience);
  const addBullet = useResumeStore((state) => state.addBullet);
  const updateBullet = useResumeStore((state) => state.updateBullet);
  const removeBullet = useResumeStore((state) => state.removeBullet);
  const aiSettings = useSyncExternalStore(
    subscribeAiSettings,
    getAiSettingsSnapshot,
    getServerAiSettingsSnapshot,
  );
  const aiReady = isAiConfigured(aiSettings);

  const requestRemoveBullet = (exp: ExperienceItem, bullet: Bullet) => {
    const roleLabel = exp.role.trim() || "Untitled role";
    onRequestDelete({
      title: "Remove this bullet?",
      description: bullet.text.trim()
        ? `“${truncate(bullet.text.trim(), 88)}” will be removed from ${roleLabel}.`
        : `This empty bullet will be removed from ${roleLabel}.`,
      confirmLabel: "Remove bullet",
      onConfirm: () => removeBullet(exp.id, bullet.id),
    });
  };

  const requestRemoveExperience = (exp: ExperienceItem) => {
    const roleLabel = exp.role.trim() || "Untitled role";
    const companyLabel = exp.company.trim() ? ` at ${exp.company.trim()}` : "";
    onRequestDelete({
      title: "Remove this role?",
      description: `${roleLabel}${companyLabel} and its ${exp.bullets.length} bullet${exp.bullets.length === 1 ? "" : "s"} will be removed from the resume. Export a JSON backup first if you might need it again.`,
      confirmLabel: "Remove role",
      onConfirm: () => removeExperience(exp.id),
    });
  };

  return (
    <div className="form-stack">
      {experience.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No roles yet</p>
          <p className="empty-copy">
            Add your most recent role first. Each bullet should pair an action with a measurable result.
          </p>
        </div>
      ) : null}

      <AnimatePresence mode="popLayout" initial={false}>
        {experience.map((exp, index) => {
          const roleLabel = exp.role.trim() || "Untitled role";
          const companyLabel = exp.company.trim() || "Company not set";
          return (
            <motion.article
              key={exp.id}
              id={`editor-item-${exp.id}`}
              layout="position"
              className="item-card"
              variants={LIST_ITEM}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <header className="item-head">
                <span className="item-index">{String(index + 1).padStart(2, "0")}</span>
                <div className="item-title-wrap">
                  <h4 className="item-title">{roleLabel}</h4>
                  <p className="item-sub">
                    {companyLabel}
                    {exp.current ? " · Current" : ""}
                  </p>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={index === 0}
                    onClick={() => moveExperience(exp.id, -1)}
                    aria-label={`Move ${roleLabel} up`}
                    title="Move role up"
                  >
                    <ArrowUp size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    disabled={index === experience.length - 1}
                    onClick={() => moveExperience(exp.id, 1)}
                    aria-label={`Move ${roleLabel} down`}
                    title="Move role down"
                  >
                    <ArrowDown size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    onClick={() => requestRemoveExperience(exp)}
                    aria-label={`Remove ${roleLabel}`}
                    title="Remove role"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="item-body">
                <div className="form-grid cols-2">
                  <TextField
                    label="Role title"
                    value={exp.role}
                    onValueChange={(value) => updateExperience(exp.id, { role: value })}
                    placeholder="Senior Product Engineer"
                    maxLength={TEXT_LIMITS.short}
                  />
                  <TextField
                    label="Company"
                    value={exp.company}
                    onValueChange={(value) => updateExperience(exp.id, { company: value })}
                    placeholder="Arcade Payments"
                    maxLength={TEXT_LIMITS.short}
                  />
                </div>

                <div className="form-grid cols-3">
                  <TextField
                    label="Location"
                    value={exp.location}
                    onValueChange={(value) => updateExperience(exp.id, { location: value })}
                    placeholder="San Francisco, CA"
                    optional
                    maxLength={TEXT_LIMITS.short}
                  />
                  <TextField
                    label="Start"
                    value={exp.startDate}
                    onValueChange={(value) => updateExperience(exp.id, { startDate: value })}
                    placeholder="YYYY-MM"
                    optional
                    maxLength={20}
                  />
                  <TextField
                    label="End"
                    value={exp.current ? "" : exp.endDate}
                    onValueChange={(value) => updateExperience(exp.id, { endDate: value })}
                    placeholder={exp.current ? "Present" : "YYYY-MM"}
                    optional
                    disabled={exp.current}
                    maxLength={20}
                  />
                </div>

                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={exp.current}
                    onChange={(event) =>
                      updateExperience(exp.id, { current: event.target.checked })
                    }
                  />
                  <span>
                    I currently work here
                    <span className="check-hint">End date shows as “Present”.</span>
                  </span>
                </label>

                <div className="bullet-head">
                  <span>Outcome bullets</span>
                  <span className="bullet-head-count">
                    {exp.bullets.length} {exp.bullets.length === 1 ? "bullet" : "bullets"}
                  </span>
                </div>

                <div className="bullet-list">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {exp.bullets.map((bullet, bulletIndex) => (
                      <BulletRow
                        key={bullet.id}
                        bullet={bullet}
                        index={bulletIndex}
                        exp={exp}
                        aiReady={aiReady}
                        jdKeywords={jdKeywords}
                        jdMissing={jdMissing}
                        onChange={(text) => updateBullet(exp.id, bullet.id, text)}
                        onRemove={() => requestRemoveBullet(exp, bullet)}
                        onEnhance={onEnhance}
                      />
                    ))}
                  </AnimatePresence>
                </div>

                <motion.button
                  type="button"
                  className="btn btn-dashed"
                  onClick={() => addBullet(exp.id)}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  <Plus size={14} aria-hidden="true" />
                  Add bullet
                </motion.button>
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>

      <motion.button
        type="button"
        className="btn btn-outline add-entry-btn"
        onClick={addExperience}
        whileTap={TAP}
        transition={DETENTS.transition}
      >
        <Plus size={15} aria-hidden="true" />
        Add role
      </motion.button>
    </div>
  );
}
