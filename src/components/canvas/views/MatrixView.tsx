"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useStudioMotion } from "@/components/motion/MotionProvider";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import type { CSSProperties, ReactNode } from "react";
import {
  ContactInline,
  MetricText,
  ProfilePhoto,
  SkillPills,
} from "@/components/canvas/views/shared";
import { getBulletSignals } from "@/lib/atsAnalyzer";
import {
  dateRange,
  displayName,
  orderedVisibleSections,
  visibleExperience,
} from "@/lib/resumeDisplay";
import { cn } from "@/lib/utils";
import type {
  EducationItem,
  ExperienceItem,
  MetricItem,
  PhotoShape,
  PhotoSize,
  ProjectItem,
  ResumeData,
  SectionId,
} from "@/types/resume";

const SPRING = SPRINGS.studio;

const CELL_LABELS: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact metrics",
  experience: "Experience",
  projects: "Selected projects",
  education: "Education",
  skills: "Capability clusters",
};

/**
 * Fills each 4-column row without holes while preserving section order:
 * summary and experience are always full-width; the other four are half-width
 * unless an odd one would be left alone before a full-width cell or at the end.
 */
function computeSpans(sections: SectionId[]): Record<SectionId, 2 | 4> {
  const spans = {} as Record<SectionId, 2 | 4>;
  let pendingHalf: SectionId[] = [];

  const flush = () => {
    if (pendingHalf.length % 2 === 1) {
      spans[pendingHalf[pendingHalf.length - 1]] = 4;
    }
    pendingHalf = [];
  };

  for (const id of sections) {
    if (id === "summary" || id === "experience") {
      flush();
      spans[id] = 4;
    } else {
      spans[id] = 2;
      pendingHalf.push(id);
      if (pendingHalf.length === 2) pendingHalf = [];
    }
  }
  flush();
  return spans;
}

function CellHead({ index, label }: { index: number; label: string }) {
  return (
    <div className="mx-cell-head">
      <span className="mx-index" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <h3 className="mx-label">{label}</h3>
    </div>
  );
}

function MetricsCell({
  metrics,
  wide,
}: {
  metrics: MetricItem[];
  wide: boolean;
}) {
  const columns = wide ? Math.min(4, Math.max(2, metrics.length)) : Math.min(2, metrics.length);
  const style = { "--mx-cols": columns } as CSSProperties;

  return (
    <div className="mx-metrics" style={style}>
      <AnimatePresence initial={false}>
        {metrics.map((metric) => (
          <motion.div
            key={metric.id}
            layout
            layoutId={`matrix-metric-${metric.id}`}
            className="mx-metric"
            initial={{ opacity: 0, scale: 0.93 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.13 } }}
            transition={SPRING}
          >
            <span className="mx-metric-value">{metric.value.trim() || "—"}</span>
            <span className="mx-metric-label">{metric.label.trim() || "Untitled metric"}</span>
            {metric.detail.trim() ? (
              <span className="mx-metric-detail">{metric.detail.trim()}</span>
            ) : null}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function pickTopOutcomes(exp: ExperienceItem) {
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  return [...bullets]
    .sort(
      (a, b) =>
        Number(getBulletSignals(b.text).hasMetric) - Number(getBulletSignals(a.text).hasMetric),
    )
    .slice(0, 2);
}

function RoleCell({ exp, single }: { exp: ExperienceItem; single: boolean }) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const outcomes = pickTopOutcomes(exp);
  const companyLine = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");

  return (
    <motion.article
      layout="position"
      className={cn("mx-role", single && "is-single")}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
      transition={SPRING}
    >
      <div className="mx-role-head">
        <h4 className="mx-role-title">{exp.role.trim() || "Untitled role"}</h4>
        {dates ? <span className="mx-role-dates">{dates}</span> : null}
      </div>
      {companyLine ? <p className="mx-role-company">{companyLine}</p> : null}
      {outcomes.length > 0 ? (
        <ul className="mx-outcomes">
          {outcomes.map((bullet) => (
            <li key={bullet.id}>
              <MetricText text={bullet.text.trim()} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mx-role-empty">No outcomes added yet.</p>
      )}
    </motion.article>
  );
}

function ProjectCell({ project }: { project: ProjectItem }) {
  return (
    <>
      <div className="mx-project-head">
        <h4 className="mx-project-name">{project.name.trim() || "Untitled project"}</h4>
        {project.link.trim() ? <span className="mx-project-link">{project.link.trim()}</span> : null}
      </div>
      {project.stack.trim() ? <p className="mx-project-stack">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="mx-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </>
  );
}

function EducationCell({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  return (
    <div className="mx-edu">
      <div className="mx-edu-head">
        <h4 className="mx-edu-degree">{item.degree.trim() || "Untitled credential"}</h4>
        {dates ? <span className="mx-edu-dates">{dates}</span> : null}
      </div>
      <p className="mx-edu-school">
        {[item.school.trim(), item.location.trim()].filter(Boolean).join(" · ") || "School not set"}
      </p>
      {item.details.trim() ? <p className="mx-edu-details">{item.details.trim()}</p> : null}
    </div>
  );
}

export function MatrixView({
  data,
  showMetrics = true,
  photoShape = "circle",
  photoSize = "md",
}: {
  data: ResumeData;
  showMetrics?: boolean;
  photoShape?: PhotoShape;
  photoSize?: PhotoSize;
}) {
  const { activeSection } = useStudioMotion();
  const sections = orderedVisibleSections(data, { showMetrics });
  const spans = computeSpans(sections);
  const hasPhoto = Boolean(data.profile.photo);

  const renderCell = (id: SectionId, index: number): ReactNode => {
    const wide = spans[id] === 4;
    const head = <CellHead index={index} label={CELL_LABELS[id]} />;

    switch (id) {
      case "summary":
        return (
          <>
            {head}
            <p className="mx-summary-text">
              <MetricText text={data.profile.summary.trim()} />
            </p>
          </>
        );
      case "metrics":
        return (
          <>
            {head}
            <MetricsCell metrics={data.metrics} wide={wide} />
          </>
        );
      case "experience": {
        const roles = visibleExperience(data);
        return (
          <>
            {head}
            <div className={cn("mx-roles", roles.length <= 1 && "is-single")}>
              {roles.length === 0 ? (
                <p className="rv-empty-inline">Add your first role to populate the experience matrix.</p>
              ) : (
                <AnimatePresence initial={false}>
                  {roles.map((exp) => (
                    <RoleCell
                      key={exp.id}
                      exp={exp}
                      single={roles.length <= 1}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </>
        );
      }
      case "projects":
        return (
          <>
            {head}
            <div className={cn("mx-projects", !wide && "is-stacked")}>
              <AnimatePresence initial={false}>
                {data.projects.map((project) => (
                  <motion.article
                    key={project.id}
                    layout="position"
                    className="mx-project"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                    transition={SPRING}
                  >
                    <ProjectCell project={project} />
                  </motion.article>
                ))}
              </AnimatePresence>
            </div>
          </>
        );
      case "education":
        return (
          <>
            {head}
            <div className={cn("mx-education", wide && "is-wide")}>
              <AnimatePresence initial={false}>
                {data.education.map((item) => (
                  <motion.div
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                    transition={SPRING}
                  >
                    <EducationCell item={item} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </>
        );
      case "skills":
        return (
          <>
            {head}
            <div className={cn("mx-skills", wide && "is-wide")}>
              <SkillPills skills={data.skills} interactive layoutPrefix="matrix" />
            </div>
          </>
        );
    }
  };

  return (
    <div className="rv-matrix">
      <header className={cn("rv-header rv-matrix-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <div className="rv-matrix-main">
          <div className="rv-matrix-heading">
            <h1 className="rv-name">{displayName(data.profile)}</h1>
            {data.profile.headline.trim() ? (
              <p className="rv-headline">{data.profile.headline.trim()}</p>
            ) : null}
          </div>
          <ContactInline profile={data.profile} />
        </div>
      </header>

      <div className="mx-grid">
        <AnimatePresence initial={false}>
          {sections.map((id, index) => (
            <motion.section
              key={id}
              layout
              layoutId={`matrix-cell-${id}`}
              data-section={id}
              data-active={activeSection === id ? "true" : undefined}
              className={cn(
                "mx-cell",
                `mx-cell-${id}`,
                spans[id] === 4 ? "is-wide" : "is-half",
              )}
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
              transition={SPRING}
            >
              <div className={cn("rv-sec-body", `rv-sec-${id}`)}>{renderCell(id, index)}</div>
            </motion.section>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
