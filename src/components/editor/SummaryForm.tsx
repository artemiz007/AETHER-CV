"use client";

import { TextAreaField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { countWords } from "@/lib/resumeDisplay";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";

export function SummaryForm() {
  const summary = useResumeStore((state) => state.data.profile.summary);
  const setProfileField = useResumeStore((state) => state.setProfileField);
  const words = countWords(summary);
  const inRange = words >= 40 && words <= 90;
  const hint = summary.trim()
    ? `${words} ${words === 1 ? "word" : "words"} · ideal range 40–90`
    : "Aim for 40–90 words";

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
      <div className={cn("summary-meter", inRange && "is-good")} aria-live="polite">
        <span className="summary-meter-dot" aria-hidden="true" />
        <span>
          {summary.trim().length === 0
            ? "Start with a sentence about the problems you solve and the environments where you do your best work."
            : inRange
              ? "Length is in the sweet spot. Keep the first sentence focused on your professional identity."
              : words < 40
                ? "A little more evidence will help. Add your years of focus or one signature result."
                : "This runs long for a summary. Keep the two or three ideas a recruiter should remember."}
        </span>
      </div>
    </div>
  );
}
