"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { TextAreaField, TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { DETENTS, LIST_ITEM, SPRINGS } from "@/lib/motion/motion-tokens";
import { useResumeStore } from "@/store/useResumeStore";
import type { EducationItem } from "@/types/resume";
import type { DeleteRequest } from "./deleteRequest";

const SPRING = SPRINGS.studio;
const TAP = { scale: 0.96 };

export function EducationForm({
  onRequestDelete,
}: {
  onRequestDelete: (request: DeleteRequest) => void;
}) {
  const education = useResumeStore((state) => state.data.education);
  const addEducation = useResumeStore((state) => state.addEducation);
  const updateEducation = useResumeStore((state) => state.updateEducation);
  const removeEducation = useResumeStore((state) => state.removeEducation);

  const requestRemove = (item: EducationItem) => {
    const label = item.degree.trim() || "Untitled credential";
    const school = item.school.trim() ? ` at ${item.school.trim()}` : "";
    onRequestDelete({
      title: "Remove this education entry?",
      description: `${label}${school} will be removed from the resume.`,
      confirmLabel: "Remove entry",
      onConfirm: () => removeEducation(item.id),
    });
  };

  return (
    <div className="form-stack">
      {education.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No education entries yet</p>
          <p className="empty-copy">
            Add a degree, bootcamp, or certification that supports the role you are targeting.
          </p>
        </div>
      ) : null}

      <AnimatePresence mode="popLayout" initial={false}>
        {education.map((item, index) => {
          const label = item.degree.trim() || "Untitled credential";
          return (
            <motion.article
              key={item.id}
              id={`editor-item-${item.id}`}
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
                  <h4 className="item-title">{label}</h4>
                  <p className="item-sub">{item.school.trim() || "School not set"}</p>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    onClick={() => requestRemove(item)}
                    aria-label={`Remove ${label}`}
                    title="Remove education entry"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="item-body">
                <div className="form-grid cols-2">
                  <TextField
                    label="Degree or program"
                    value={item.degree}
                    onValueChange={(value) => updateEducation(item.id, { degree: value })}
                    placeholder="B.S. Computer Science"
                    maxLength={TEXT_LIMITS.short}
                  />
                  <TextField
                    label="School"
                    value={item.school}
                    onValueChange={(value) => updateEducation(item.id, { school: value })}
                    placeholder="University of Washington"
                    maxLength={TEXT_LIMITS.short}
                  />
                </div>

                <div className="form-grid cols-3">
                  <TextField
                    label="Location"
                    value={item.location}
                    onValueChange={(value) => updateEducation(item.id, { location: value })}
                    placeholder="Seattle, WA"
                    optional
                    maxLength={TEXT_LIMITS.short}
                  />
                  <TextField
                    label="Start"
                    value={item.startDate}
                    onValueChange={(value) => updateEducation(item.id, { startDate: value })}
                    placeholder="YYYY-MM"
                    optional
                    maxLength={20}
                  />
                  <TextField
                    label="End"
                    value={item.endDate}
                    onValueChange={(value) => updateEducation(item.id, { endDate: value })}
                    placeholder="YYYY-MM"
                    optional
                    maxLength={20}
                  />
                </div>

                <TextAreaField
                  label="Details"
                  value={item.details}
                  onValueChange={(value) => updateEducation(item.id, { details: value })}
                  placeholder="Honors, concentration, relevant coursework…"
                  rows={2}
                  optional
                  maxLength={TEXT_LIMITS.long}
                />
              </div>
            </motion.article>
          );
        })}
      </AnimatePresence>

      <motion.button
        type="button"
        className="btn btn-outline add-entry-btn"
        onClick={addEducation}
        whileTap={TAP}
        transition={DETENTS.transition}
      >
        <Plus size={15} aria-hidden="true" />
        Add education
      </motion.button>
    </div>
  );
}
