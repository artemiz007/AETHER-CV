"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, RefreshCw, WandSparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  getAiSettingsSnapshot,
  getServerAiSettingsSnapshot,
  isAiConfigured,
  subscribeAiSettings,
} from "@/lib/aiSettings";
import { aiEnhanceBullet } from "@/lib/aiClient";
import { ENHANCER_ENGINE, enhanceBullet, type BulletSuggestion } from "@/lib/aiService";
import { cn } from "@/lib/utils";
import { SPRINGS, STAGGER } from "@/lib/motion/motion-tokens";
import type { EnhanceRequest } from "@/types/resume";

export function EnhanceModal({
  request,
  onClose,
  onApply,
  onApplySplit,
}: {
  request: EnhanceRequest | null;
  onClose: () => void;
  onApply: (experienceId: string, bulletId: string, text: string) => void;
  onApplySplit: (experienceId: string, bulletId: string, parts: string[]) => void;
}) {
  const [suggestions, setSuggestions] = useState<BulletSuggestion[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const firstOptionRef = useRef<HTMLButtonElement>(null);
  const aiSettings = useSyncExternalStore(
    subscribeAiSettings,
    getAiSettingsSnapshot,
    getServerAiSettingsSnapshot,
  );
  const aiReady = isAiConfigured(aiSettings);

  useEffect(() => {
    if (!request) {
      setSuggestions([]);
      setSelectedId(null);
      setLoading(false);
      setError(null);
      setAiLoading(false);
      setAiError(null);
      return;
    }

    let cancelled = false;
    const isDraft = request.bulletText.trim().length === 0;
    setSuggestions([]);
    setSelectedId(null);
    setError(null);
    setLoading(!isDraft);
    setAiLoading(isAiConfigured(aiSettings));
    setAiError(null);

    const merge = (incoming: BulletSuggestion[]) => {
      setSuggestions((previous) => {
        const seen = new Set(previous.map((item) => item.text.trim().toLowerCase()));
        const next = [...previous];
        for (const item of incoming) {
          const key = item.text.trim().toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          next.push(item);
        }
        return next;
      });
    };

    // An empty bullet has nothing for the local presets to rewrite; the AI draft path below handles it.
    if (!isDraft) {
      enhanceBullet(request)
        .then((result) => {
          if (cancelled) return;
          merge(result);
          setSelectedId((current) => current ?? result[0]?.id ?? null);
          setLoading(false);
          window.setTimeout(() => firstOptionRef.current?.focus(), 40);
        })
        .catch(() => {
          if (cancelled) return;
          setError("The enhancer could not draft options for this bullet. Try again.");
          setLoading(false);
        });
    }

    // Optional: extra options from the visitor's own AI provider (never blocks the presets).
    if (isAiConfigured(aiSettings)) {
      aiEnhanceBullet(request, aiSettings)
        .then((result) => {
          if (cancelled) return;
          merge(result);
          setSelectedId((current) => current ?? result[0]?.id ?? null);
          setAiLoading(false);
        })
        .catch((caught) => {
          if (cancelled) return;
          setAiError(caught instanceof Error ? caught.message : "The AI provider could not draft options.");
          setAiLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [request, attempt, aiSettings]);

  const selected = suggestions.find((item) => item.id === selectedId) ?? suggestions[0] ?? null;
  const isDraft = request !== null && request.bulletText.trim().length === 0;

  const handleApply = () => {
    if (!request || !selected) return;
    if (selected.parts && selected.parts.length >= 2) {
      onApplySplit(request.experienceId, request.bulletId, selected.parts);
    } else {
      onApply(request.experienceId, request.bulletId, selected.text);
    }
    onClose();
  };

  return (
    <Modal
      open={request !== null}
      onClose={onClose}
      title={isDraft ? "Draft this bullet" : "Rewrite this bullet"}
      eyebrow={
        isDraft && aiReady
          ? `AI draft · ${aiSettings.model}`
          : aiReady
            ? `${ENHANCER_ENGINE} · AI: ${aiSettings.model}`
            : ENHANCER_ENGINE
      }
      description={
        isDraft
          ? "Pick a draft that matches work you really did, then edit it so every fact and number is true. Drafts use your AI provider and can only build on the role details and other bullets in this role."
          : aiReady
            ? "Choose a version that stays true to your work, then apply it to the resume. Presets never add metrics or claims; AI options come from the provider you set up in Tools — check every fact before applying."
            : "Choose a version that stays true to your work, then apply it to the resume. Presets never add metrics or claims. For AI options, add your own key with the guide in Tools → AI rewrites (your own key)."
      }
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleApply}
            disabled={!selected || loading}
          >
            <Check size={15} aria-hidden="true" />
            Apply rewrite
          </button>
        </>
      }
    >
      <div className="enhance" aria-busy={loading || aiLoading}>
        {!isDraft ? (
          <div className="enhance-original">
            <span className="enhance-label">Original</span>
            <p className="enhance-original-text">{request?.bulletText}</p>
          </div>
        ) : null}

        {aiLoading ? (
          <p className="enhance-ai-note" role="status">
            <WandSparkles size={13} aria-hidden="true" />
            Asking your AI provider ({aiSettings.model}) for extra options…
          </p>
        ) : null}
        {aiError ? (
          <p className="enhance-ai-note is-error" role="status">
            {aiError} Local presets are still available below.
          </p>
        ) : null}

        {loading && suggestions.length === 0 ? (
          <div className="enhance-loading" role="status" aria-live="polite">
            <div className="enhance-loading-head">
              <WandSparkles size={15} aria-hidden="true" />
              <span>Drafting polished, tighter, and outcome-first options…</span>
            </div>
            <div className="enhance-scan" aria-hidden="true">
              <span />
            </div>
            <div className="enhance-skeletons" aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <div key={item} className="suggestion-skeleton">
                  <span className="sk sk-short" />
                  <span className="sk" />
                  <span className="sk sk-medium" />
                  <span className="sk sk-weak" />
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="enhance-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setAttempt((value) => value + 1)}
            >
              <RefreshCw size={13} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : suggestions.length === 0 ? (
          <div className="empty-state enhance-empty">
            <p className="empty-title">{isDraft ? "No draft options yet" : "This bullet is already tight"}</p>
            <p className="empty-copy">
              {isDraft
                ? "Your AI provider did not return a draft. Try again, or write a few words first and press Enhance for local presets."
                : "The preset engine could not improve it without changing your meaning. Add a concrete result or scope detail and try again."}
            </p>
            {isDraft ? (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RefreshCw size={13} aria-hidden="true" />
                Try again
              </button>
            ) : null}
          </div>
        ) : (
          <div className="suggestion-list" role="radiogroup" aria-label="Rewrite options">
            <AnimatePresence initial={false}>
              {suggestions.map((suggestion, index) => {
                const active = selected?.id === suggestion.id;
                return (
                  <motion.button
                    key={suggestion.id}
                    ref={index === 0 ? firstOptionRef : undefined}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    layout="position"
                    className={cn("suggestion", active && "is-active")}
                    onClick={() => setSelectedId(suggestion.id)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRINGS.studio, delay: index * STAGGER.tight }}
                  >
                    <span className="suggestion-radio" aria-hidden="true">
                      {active ? <span className="suggestion-radio-dot" /> : null}
                    </span>
                    <span className="suggestion-content">
                      <span className="suggestion-head">
                        <span className="suggestion-label">{suggestion.label}</span>
                        <span className="suggestion-count">
                          {suggestion.wordCount} {suggestion.wordCount === 1 ? "word" : "words"}
                        </span>
                      </span>
                      <span className="suggestion-text">{suggestion.text}</span>
                      <span className="suggestion-rationale">{suggestion.rationale}</span>
                    </span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </Modal>
  );
}
