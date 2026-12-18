"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { SKILL_CATEGORIES } from "@/lib/design";
import { DETENTS, LIST_ROW, SPRINGS } from "@/lib/motion/motion-tokens";
import { useResumeStore } from "@/store/useResumeStore";
import type { SkillCategory, SkillItem, ToastTone } from "@/types/resume";
import type { DeleteRequest } from "./deleteRequest";

const SPRING = SPRINGS.studio;
const TAP = { scale: 0.96 };

export function SkillsForm({
  onRequestDelete,
  onNotify,
}: {
  onRequestDelete: (request: DeleteRequest) => void;
  onNotify: (message: string, tone?: ToastTone) => void;
}) {
  const skills = useResumeStore((state) => state.data.skills);
  const addSkill = useResumeStore((state) => state.addSkill);
  const removeSkill = useResumeStore((state) => state.removeSkill);
  const moveSkill = useResumeStore((state) => state.moveSkill);
  const updateSkillCategory = useResumeStore((state) => state.updateSkillCategory);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<SkillCategory>("Languages");

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const exists = skills.some(
      (skill) => skill.name.toLowerCase() === clean.toLowerCase(),
    );
    if (exists) {
      onNotify(`“${clean}” is already in your skills list.`, "info");
      return;
    }
    addSkill(clean, category);
    setName("");
  };

  const requestRemove = (skill: SkillItem) => {
    onRequestDelete({
      title: "Remove this skill?",
      description: `“${skill.name}” will be removed from the ${skill.category} group.`,
      confirmLabel: "Remove skill",
      onConfirm: () => removeSkill(skill.id),
    });
  };

  return (
    <div className="form-stack">
      <form className="skill-add" onSubmit={handleAdd}>
        <input
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Add a skill, e.g. GraphQL"
          aria-label="New skill name"
          maxLength={80}
          autoComplete="off"
        />
        <select
          className="select"
          value={category}
          onChange={(event) => setCategory(event.target.value as SkillCategory)}
          aria-label="Category for the new skill"
        >
          {SKILL_CATEGORIES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <motion.button
          type="submit"
          className="btn btn-outline btn-sm skill-add-btn"
          disabled={!name.trim()}
          whileTap={name.trim() ? TAP : undefined}
          transition={DETENTS.transition}
        >
          <Plus size={14} aria-hidden="true" />
          Add
        </motion.button>
      </form>
      <p className="skills-hint">
        Order follows the list. Grouping is automatic, so keep related skills together for a
        cleaner resume.
      </p>

      {skills.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No skills yet</p>
          <p className="empty-copy">
            Add tools, languages, and strengths you would be comfortable discussing in an
            interview.
          </p>
        </div>
      ) : (
        <ul className="skill-list" aria-label="Skills, in resume order">
          <AnimatePresence mode="popLayout" initial={false}>
            {skills.map((skill, index) => (
              <motion.li
                key={skill.id}
                layout="position"
                className="skill-row"
                variants={LIST_ROW}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <span className="skill-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="skill-name" title={skill.name}>
                  {skill.name}
                </span>
                <select
                  className="select skill-select"
                  value={skill.category}
                  onChange={(event) =>
                    updateSkillCategory(skill.id, event.target.value as SkillCategory)
                  }
                  aria-label={`Category for ${skill.name}`}
                >
                  {SKILL_CATEGORIES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <div className="skill-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    disabled={index === 0}
                    onClick={() => moveSkill(skill.id, -1)}
                    aria-label={`Move ${skill.name} up`}
                    title="Move skill up"
                  >
                    <ArrowUp size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs"
                    disabled={index === skills.length - 1}
                    onClick={() => moveSkill(skill.id, 1)}
                    aria-label={`Move ${skill.name} down`}
                    title="Move skill down"
                  >
                    <ArrowDown size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-xs icon-btn-danger"
                    onClick={() => requestRemove(skill)}
                    aria-label={`Remove ${skill.name}`}
                    title="Remove skill"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
