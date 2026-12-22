"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useStudioMotion } from "@/components/motion/MotionProvider";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import type { ReactNode } from "react";
import {
  ContactInline,
  MetricBand,
  MetricText,
  ProfilePhoto,
  SkillPills,
} from "@/components/canvas/views/shared";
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
  PhotoShape,
  PhotoSize,
  ProjectItem,
  ResumeData,
  SectionId,
} from "@/types/resume";

const SPRING = SPRINGS.studio;

const LEDGER_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact at a glance",
  experience: "Professional experience",
  projects: "Selected projects",
  education: "Education",
  skills: "Skills & competencies",
};

/** Centered, letter-spaced heading with a hairline rule — the classic ledger look. */
function LedgerHeading({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="lg-sec-head">
      <h2 className="lg-sec-title">{title}</h2>
      <span className="lg-sec-rule" aria-hidden="true" />
      {meta ? <span className="lg-sec-meta">{meta}</span> : null}
    </div>
  );
}

function LedgerRole({ exp }: { exp: ExperienceItem }) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(", ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  return (
    <article className="lg-role">
      <div className="lg-role-head">
        <div className="lg-role-heading">
          <h3 className="lg-role-title">{exp.role.trim() || "Untitled role"}</h3>
          {company ? <p className="lg-role-company">{company}</p> : null}
        </div>
        {dates ? <span className="lg-role-dates">{dates}</span> : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="rv-bullets lg-bullets">
          {bullets.map((bullet) => (
            <li key={bullet.id}>
              <MetricText text={bullet.text.trim()} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rv-item-empty">No bullets yet. Add one in the editor to show your impact.</p>
      )}
    </article>
  );
}

function LedgerProject({ project }: { project: ProjectItem }) {
  return (
    <article className="lg-project">
      <div className="lg-project-head">
        <h3 className="lg-project-name">{project.name.trim() || "Untitled project"}</h3>
        {project.link.trim() ? <span className="lg-project-link">{project.link.trim()}</span> : null}
      </div>
      {project.stack.trim() ? <p className="lg-project-stack">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="lg-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </article>
  );
}

function LedgerEducation({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  const school = [item.school.trim(), item.location.trim()].filter(Boolean).join(", ");
  return (
    <article className="lg-edu">
      <div className="lg-role-head">
        <div className="lg-role-heading">
          <h3 className="lg-role-title">{item.degree.trim() || "Untitled credential"}</h3>
          {school ? <p className="lg-role-company">{school}</p> : null}
        </div>
        {dates ? <span className="lg-role-dates">{dates}</span> : null}
      </div>
      {item.details.trim() ? <p className="lg-edu-details">{item.details.trim()}</p> : null}
    </article>
  );
}

/**
 * Classic Ledger: a single ruled column with a centred identity block, small-caps
 * section headings, and date columns — the traditional resume format, ready for
 * conservative industries and plain-text parsers.
 */
export function LedgerView({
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
  const hasPhoto = Boolean(data.profile.photo);

  const renderSection = (id: SectionId, index: number): ReactNode => {
    const heading = (meta?: string) => <LedgerHeading title={LEDGER_TITLES[id]} meta={meta} />;

    switch (id) {
      case "summary":
        return (
          <>
            {heading()}
            <p className="rv-summary lg-summary">{data.profile.summary.trim()}</p>
          </>
        );
      case "metrics":
        return (
          <>
            {heading(`${data.metrics.length} ${data.metrics.length === 1 ? "figure" : "figures"}`)}
            <MetricBand metrics={data.metrics} interactive layoutPrefix="ledger" variant="ledger" />
          </>
        );
      case "experience": {
        const roles = visibleExperience(data);
        return (
          <>
            {heading(
              `${roles.length} ${roles.length === 1 ? "position" : "positions"}`,
            )}
            {roles.length === 0 ? (
              <p className="rv-empty-inline">
                Your experience will appear here. Add your first role in the editor.
              </p>
            ) : (
              <div className="lg-roles">
                <AnimatePresence initial={false}>
                  {roles.map((exp, expIndex) => (
                    <motion.div
                      key={exp.id}
                      layout="position"
                      layoutId={`ledger-role-${exp.id}`}
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                      transition={{ ...SPRING, delay: Math.min(expIndex, 4) * 0.035 }}
                    >
                      <LedgerRole exp={exp} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </>
        );
      }
      case "projects":
        return (
          <>
            {heading(`${data.projects.length} ${data.projects.length === 1 ? "project" : "projects"}`)}
            {data.projects.length === 0 ? (
              <p className="rv-empty-inline">Add a project in the editor to show proof of work.</p>
            ) : (
              <div className="lg-projects">
                <AnimatePresence initial={false}>
                  {data.projects.map((project, projectIndex) => (
                    <motion.div
                      key={project.id}
                      layout="position"
                      layoutId={`ledger-project-${project.id}`}
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                      transition={{ ...SPRING, delay: Math.min(projectIndex, 4) * 0.035 }}
                    >
                      <LedgerProject project={project} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </>
        );
      case "education":
        return (
          <>
            {heading()}
            {data.education.length === 0 ? (
              <p className="rv-empty-inline">Add your education in the editor.</p>
            ) : (
              <div className="lg-edus">
                <AnimatePresence initial={false}>
                  {data.education.map((item, eduIndex) => (
                    <motion.div
                      key={item.id}
                      layout="position"
                      layoutId={`ledger-edu-${item.id}`}
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                      transition={{ ...SPRING, delay: Math.min(eduIndex, 4) * 0.035 }}
                    >
                      <LedgerEducation item={item} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </>
        );
      case "skills":
        return (
          <>
            {heading(`${data.skills.length} skills`)}
            <SkillPills skills={data.skills} interactive layoutPrefix="ledger" />
          </>
        );
    }
  };

  return (
    <div className="rv-ledger">
      <header className={cn("lg-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <div className="lg-heading">
          <h1 className="rv-name lg-name">{displayName(data.profile)}</h1>
          {data.profile.headline.trim() ? (
            <p className="rv-headline lg-headline">{data.profile.headline.trim()}</p>
          ) : null}
        </div>
        <ContactInline profile={data.profile} />
      </header>

      <AnimatePresence initial={false}>
        {sections.map((id, index) => (
          <motion.section
            key={id}
            layout
            layoutId={`ledger-section-${id}`}
            data-section={id}
            data-active={activeSection === id ? "true" : undefined}
            className={cn("rv-section lg-section", `lg-section-${id}`)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
            transition={SPRING}
          >
            <div className={cn("rv-sec-body", `rv-sec-${id}`)}>{renderSection(id, index)}</div>
          </motion.section>
        ))}
      </AnimatePresence>
    </div>
  );
}
