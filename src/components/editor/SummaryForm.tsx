"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, CheckCircle2, Lightbulb, WandSparkles, X } from "lucide-react";
import { TextAreaField } from "@/components/ui/FormControls";
import { aiSuggestSummary } from "@/lib/aiClient";
import {
  getAiSettingsSnapshot,
  getServerAiSettingsSnapshot,
  isAiConfigured,
  subscribeAiSettings,
} from "@/lib/aiSettings";
import { TEXT_LIMITS } from "@/lib/design";
import { countWords } from "@/lib/resumeDisplay";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { BulletSuggestionOption } from "@/types/resume";

export function SummaryForm() {
  const data = useResumeStore((state) => state.data);
  const summary = data.profile.summary;
  const setProfileField = useResumeStore((state) => state.setProfileField);
  const aiSettings = useSyncExternalStore(
    subscribeAiSettings,
    getAiSettingsSnapshot,
    getServerAiSettingsSnapshot,
  );
  const aiReady = isAiConfigured(aiSettings);

  const [suggestions, setSuggestions] = useState<BulletSuggestionOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const words = countWords(summary);
  const inRange = words >= 40 && words <= 90;
  const hint = summary.trim()
    ? `${words} ${words === 1 ? "word" : "words"} · ideal range 40–90`
    : "Aim for 40–90 words";

  // Live advice under the box. Each state gets its own tone, icon and kicker label.
  const meterState: "empty" | "short" | "good" | "long" =
    summary.trim().length === 0 ? "empty" : inRange ? "good" : words < 40 ? "short" : "long";
  const MeterIcon =
    meterState === "good"
      ? CheckCircle2
      : meterState === "short" || meterState === "long"
        ? AlertTriangle
        : Lightbulb;
  const meterLabel =
    meterState === "good"
      ? "On track"
      : meterState === "short"
        ? "Needs detail"
        : meterState === "long"
          ? "Too long"
          : "Quick tip";
  const meterText =
    meterState === "empty"
      ? "Start with a sentence about the problems you solve and the environments where you do your best work."
      : meterState === "good"
        ? "Length is in the sweet spot. Keep the first sentence focused on your professional identity."
        : meterState === "short"
          ? "A little more evidence will help. Add your years of focus or one signature result."
          : "This runs long for a summary. Keep the two or three ideas a recruiter should remember.";

  const handleSuggest = async () => {
    if (!aiReady || loading) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError(null);
    try {
      const result = await aiSuggestSummary(data, aiSettings);
      if (requestRef.current !== requestId) return;
      setSuggestions(result);
    } catch (caught) {
      if (requestRef.current !== requestId) return;
      setSuggestions([]);
      setError(
        caught instanceof Error
          ? caught.message
          : "The AI provider could not draft summary options. Try again.",
      );
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  };

  const applySuggestion = (text: string) => {
    // Ignore any reply that is still on the way.
    requestRef.current += 1;
    setProfileField("summary", text);
    setSuggestions([]);
    setError(null);
    setLoading(false);
  };

  const dismissSuggestions = () => {
    requestRef.current += 1;
    setSuggestions([]);
    setError(null);
    setLoading(false);
  };

  const suggestLabel = loading
    ? "Asking AI…"
    : summary.trim()
      ? "Suggest rewrites"
      : "Suggest a draft";

  return (
    <div className="form-stack">
      <TextAreaField
        label="Professional summary"
        value={summary}
        onValueChange={(value) => setProfileField("summary", value)}
        placeholder="Name your focus, years of depth, and the proof that makes you different."
        hint={hint}
        rows={7}
        maxLength={TEXT_LIMITS.summary}
      />
      <div className={cn("summary-meter", `is-${meterState}`)} aria-live="polite">
        <span className="summary-meter-icon" aria-hidden="true">
          <MeterIcon size={14} />
        </span>
        <span className="summary-meter-copy">
          <span className="summary-meter-label">{meterLabel}</span>
          <span className="summary-meter-text">{meterText}</span>
        </span>
      </div>

      <div className="summary-ai">
        <div className="summary-ai-head">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => void handleSuggest()}
            disabled={!aiReady || loading}
            title={
              aiReady
                ? `Get 3 options from ${aiSettings.model}. Check every fact before you use one.`
                : "Add your AI key in Tools → AI rewrites to turn this on"
            }
          >
            <WandSparkles size={13} aria-hidden="true" />
            {suggestLabel}
          </button>
          {!aiReady ? (
            <span className="summary-ai-hint">
              Uses your own key. Add it in Tools → AI rewrites to get suggestions.
            </span>
          ) : null}
          {suggestions.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm summary-ai-dismiss"
              onClick={dismissSuggestions}
            >
              <X size={13} aria-hidden="true" />
              Dismiss
            </button>
          ) : null}
        </div>
        {error ? (
          <p className="summary-ai-error" role="alert">
            {error}
          </p>
        ) : null}
        {suggestions.length > 0 ? (
          <div className="suggestion-list" role="group" aria-label="AI summary suggestions">
            {suggestions.map((suggestion) => (
              <article key={suggestion.id} className="suggestion summary-ai-option">
                <div className="suggestion-content">
                  <span className="suggestion-head">
                    <span className="suggestion-label">{suggestion.label}</span>
                    <span className="suggestion-count">
                      {suggestion.wordCount} {suggestion.wordCount === 1 ? "word" : "words"}
                    </span>
                  </span>
                  <p className="suggestion-text">{suggestion.text}</p>
                  <p className="suggestion-rationale">{suggestion.rationale}</p>
                  <div className="summary-ai-option-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => applySuggestion(suggestion.text)}
                    >
                      <Check size={13} aria-hidden="true" />
                      Use this summary
                    </button>
                  </div>
                </div>
              </article>
            ))}
            <p className="summary-ai-note">AI text can be wrong. Check every fact before you use it.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
