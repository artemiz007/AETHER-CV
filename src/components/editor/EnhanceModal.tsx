"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, RefreshCw, WandSparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ENHANCER_ENGINE, enhanceBullet, type BulletSuggestion } from "@/lib/aiService";
import { cn } from "@/lib/utils";
import type { EnhanceRequest } from "@/types/resume";

export function EnhanceModal({
  request,
  onClose,
  onApply,
}: {
  request: EnhanceRequest | null;
  onClose: () => void;
  onApply: (experienceId: string, bulletId: string, text: string) => void;
}) {
  const [suggestions, setSuggestions] = useState<BulletSuggestion[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const firstOptionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!request) {
      setSuggestions([]);
      setSelectedId(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setSuggestions([]);
    setSelectedId(null);
    setError(null);
    setLoading(true);

    enhanceBullet(request)
      .then((result) => {
        if (cancelled) return;
        setSuggestions(result);
        setSelectedId(result[0]?.id ?? null);
        setLoading(false);
        window.setTimeout(() => firstOptionRef.current?.focus(), 40);
      })
      .catch(() => {
        if (cancelled) return;
        setError("The enhancer could not draft options for this bullet. Try again.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [request, attempt]);

  const selected = suggestions.find((item) => item.id === selectedId) ?? suggestions[0] ?? null;

  const handleApply = () => {
    if (!request || !selected) return;
    onApply(request.experienceId, request.bulletId, selected.text);
    onClose();
  };

  return (
    <Modal
      open={request !== null}
      onClose={onClose}
      title="Rewrite this bullet"
      eyebrow={ENHANCER_ENGINE}
      description="Choose a version that stays true to your work, then apply it to the resume. Presets never add metrics or claims."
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
      <div className="enhance" aria-busy={loading}>
        <div className="enhance-original">
          <span className="enhance-label">Original</span>
          <p className="enhance-original-text">{request?.bulletText}</p>
        </div>

        {loading ? (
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
            <p className="empty-title">This bullet is already tight</p>
            <p className="empty-copy">
              The preset engine could not improve it without changing your meaning. Add a
              concrete result or scope detail and try again.
            </p>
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
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 32,
                      mass: 0.8,
                      delay: index * 0.05,
                    }}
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
