"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { TextAreaField, TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { DETENTS, LIST_ITEM, SPRINGS } from "@/lib/motion/motion-tokens";
import { useResumeStore } from "@/store/useResumeStore";
import type { ProjectItem } from "@/types/resume";
import type { DeleteRequest } from "./deleteRequest";

const SPRING = SPRINGS.studio;
const TAP = { scale: 0.96 };

export function ProjectsForm({
  onRequestDelete,
}: {
  onRequestDelete: (request: DeleteRequest) => void;
}) {
  const projects = useResumeStore((state) => state.data.projects);
  const addProject = useResumeStore((state) => state.addProject);
  const updateProject = useResumeStore((state) => state.updateProject);
  const removeProject = useResumeStore((state) => state.removeProject);

  const requestRemove = (project: ProjectItem) => {
    const label = project.name.trim() || "Untitled project";
    onRequestDelete({
      title: "Remove this project?",
      description: `${label} will be removed from Selected projects.`,
      confirmLabel: "Remove project",
      onConfirm: () => removeProject(project.id),
    });
  };

  return (
    <div className="form-stack">
      {projects.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No projects yet</p>
          <p className="empty-copy">
            Add one or two pieces of proof: a product, open-source tool, or case study with a
            result.
          </p>
        </div>
      ) : null}

      <AnimatePresence mode="popLayout" initial={false}>
        {projects.map((project, index) => {
          const label = project.name.trim() || "Untitled project";
          return (
            <motion.article
              key={project.id}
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
                  <p className="item-sub">{project.stack.trim() || "Stack not set"}</p>
                </div>
                <div className="item-actions">
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    onClick={() => requestRemove(project)}
                    aria-label={`Remove ${label}`}
                    title="Remove project"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="item-body">
                <div className="form-grid cols-2">
                  <TextField
                    label="Project name"
                    value={project.name}
                    onValueChange={(value) => updateProject(project.id, { name: value })}
                    placeholder="LedgerKit"
                    maxLength={TEXT_LIMITS.short}
                  />
                  <TextField
                    label="Stack"
                    value={project.stack}
                    onValueChange={(value) => updateProject(project.id, { stack: value })}
                    placeholder="Go · Kafka · PostgreSQL"
                    optional
                    maxLength={TEXT_LIMITS.medium}
                  />
                </div>
                <TextField
                  label="Link"
                  value={project.link}
                  onValueChange={(value) => updateProject(project.id, { link: value })}
                  placeholder="github.com/you/project"
                  optional
                  maxLength={TEXT_LIMITS.medium}
                />
                <TextAreaField
                  label="Description"
                  value={project.description}
                  onValueChange={(value) => updateProject(project.id, { description: value })}
                  placeholder="What it does, who uses it, and one result worth noting."
                  rows={3}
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
        onClick={addProject}
        whileTap={TAP}
        transition={DETENTS.transition}
      >
        <Plus size={15} aria-hidden="true" />
        Add project
      </motion.button>
    </div>
  );
}
