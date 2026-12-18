"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { DETENTS, LIST_ITEM, SPRINGS } from "@/lib/motion/motion-tokens";
import { useResumeStore } from "@/store/useResumeStore";
import type { MetricItem } from "@/types/resume";
import type { DeleteRequest } from "./deleteRequest";

const SPRING = SPRINGS.studio;
const TAP = { scale: 0.96 };

export function MetricsForm({
  onRequestDelete,
}: {
  onRequestDelete: (request: DeleteRequest) => void;
}) {
  const metrics = useResumeStore((state) => state.data.metrics);
  const addMetric = useResumeStore((state) => state.addMetric);
  const updateMetric = useResumeStore((state) => state.updateMetric);
  const removeMetric = useResumeStore((state) => state.removeMetric);

  const requestRemove = (metric: MetricItem) => {
    onRequestDelete({
      title: "Remove this impact metric?",
      description: `“${metric.value.trim() || "Untitled"} — ${metric.label.trim() || "Untitled metric"}” will be removed from the metric band.`,
      confirmLabel: "Remove metric",
      onConfirm: () => removeMetric(metric.id),
    });
  };

  return (
    <div className="form-stack">
      {metrics.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No headline metrics yet</p>
          <p className="empty-copy">
            Pull two to four numbers from your experience bullets. These become the first
            quantitative signal a recruiter sees.
          </p>
        </div>
      ) : null}

      <AnimatePresence mode="popLayout" initial={false}>
        {metrics.map((metric, index) => {
          const label = metric.label.trim() || "Untitled metric";
          return (
            <motion.article
              key={metric.id}
              layout="position"
              className="item-card metric-card"
              variants={LIST_ITEM}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <header className="item-head">
                <span className="item-index">{String(index + 1).padStart(2, "0")}</span>
                <div className="item-title-wrap">
                  <h4 className="item-title">
                    <span className="metric-preview-value">{metric.value.trim() || "00%"}</span>
                    {label}
                  </h4>
                  <p className="item-sub">{metric.detail.trim() || "Add context for this number"}</p>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    onClick={() => requestRemove(metric)}
                    aria-label={`Remove metric ${metric.value}`}
                    title="Remove metric"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="item-body">
                <div className="form-grid cols-2">
                  <TextField
                    label="Number"
                    value={metric.value}
                    onValueChange={(value) => updateMetric(metric.id, { value })}
                    placeholder="18%"
                    hint="Keep it short"
                    maxLength={40}
                  />
                  <TextField
                    label="Label"
                    value={metric.label}
                    onValueChange={(value) => updateMetric(metric.id, { label: value })}
                    placeholder="Checkout conversion lift"
                    maxLength={TEXT_LIMITS.short}
                  />
                </div>
                <TextField
                  label="Context"
                  value={metric.detail}
                  onValueChange={(value) => updateMetric(metric.id, { detail: value })}
                  placeholder="After the TypeScript rebuild"
                  optional
                  maxLength={TEXT_LIMITS.medium}
                />
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>

      <motion.button
        type="button"
        className="btn btn-outline add-entry-btn"
        onClick={addMetric}
        whileTap={TAP}
        transition={DETENTS.transition}
      >
        <Plus size={15} aria-hidden="true" />
        Add metric
      </motion.button>
    </div>
  );
}
