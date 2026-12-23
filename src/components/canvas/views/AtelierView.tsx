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
import { dateRange, displayName, orderedVisibleSections, visibleExperience } from "@/lib/resumeDisplay";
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

const AT_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected work",
  education: "Education",
  skills: "Capabilities",
};

/** Centred small-caps heading with a short accent rule underneath. */
function AtelierHeading({ title }: { title: string }) {
  return (
    <div className="at-sec-head">
      <h2 className="at-sec-title">{title}</h2>
      <span className="at-sec-rule" aria-hidden="true" />
    </div>
  );
}

function AtelierRole({ exp }: { exp: ExperienceItem }) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  return (
    <article className="at-item">
      <div className="at-item-head">
        <h3 className="at-role">{exp.role.trim() || "Untitled role"}</h3>
        {dates ? <span className="at-dates">{dates}</span> : null}
      </div>
      {company ? <p className="at-company">{company}</p> : null}
      {bullets.length > 0 ? (
        <ul className="rv-bullets at-bullets">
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

function AtelierProject({ project }: { project: ProjectItem }) {
  return (
    <article className="at-item">
      <div className="at-item-head">
        <h3 className="at-role">{project.name.trim() || "Untitled project"}</h3>
        {project.link.trim() ? <span className="at-dates">{project.link.trim()}</span> : null}
      </div>
      {project.stack.trim() ? <p className="at-company">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="at-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </article>
  );
}

function AtelierEducation({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  const school = [item.school.trim(), item.location.trim()].filter(Boolean).join(" · ");
  return (
    <article className="at-item">
      <div className="at-item-head">
        <h3 className="at-role">{item.degree.trim() || "Untitled credential"}</h3>
        {dates ? <span className="at-dates">{dates}</span> : null}
      </div>
      {school ? <p className="at-company">{school}</p> : null}
      {item.details.trim() ? <p className="at-edu-details">{item.details.trim()}</p> : null}
    </article>
  );
}

function renderAtelierBody(id: SectionId, data: ResumeData): ReactNode {
  switch (id) {
    case "summary":
      return <p className="rv-summary at-summary">{data.profile.summary.trim()}</p>;
    case "metrics":
      return <MetricBand metrics={data.metrics} interactive layoutPrefix="at" variant="executive" />;
    case "experience": {
      const roles = visibleExperience(data);
      return roles.length === 0 ? (
        <p className="rv-empty-inline">Your experience will appear here. Add your first role in the editor.</p>
      ) : (
        <div className="at-list">
          <AnimatePresence initial={false}>
            {roles.map((exp, index) => (
              <motion.div
                key={exp.id}
                layout="position"
                layoutId={`at-role-${exp.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <AtelierRole exp={exp} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      );
    }
    case "projects":
      return data.projects.length === 0 ? (
        <p className="rv-empty-inline">Add a project in the editor to show proof of work.</p>
      ) : (
        <div className="at-list">
          <AnimatePresence initial={false}>
            {data.projects.map((project, index) => (
              <motion.div
                key={project.id}
                layout="position"
                layoutId={`at-project-${project.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <AtelierProject project={project} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      );
    case "education":
      return data.education.length === 0 ? (
        <p className="rv-empty-inline">Add your education in the editor.</p>
      ) : (
        <div className="at-list">
          <AnimatePresence initial={false}>
            {data.education.map((item, index) => (
              <motion.div
                key={item.id}
                layout="position"
                layoutId={`at-edu-${item.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <AtelierEducation item={item} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      );
    case "skills":
      return <SkillPills skills={data.skills} interactive layoutPrefix="at" />;
  }
}

/**
 * Atelier Minimal: a centred, gallery-clean single column. The identity block is
 * centred, section titles are centred small caps with a short accent rule, and
 * the body copy keeps a calm measure. Section order is the visitor's order.
 */
export function AtelierView({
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

  return (
    <div className="rv-atelier">
      <header className={cn("at-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <h1 className="rv-name at-name">{displayName(data.profile)}</h1>
        {data.profile.headline.trim() ? (
          <p className="rv-headline at-headline">{data.profile.headline.trim()}</p>
        ) : null}
        <ContactInline profile={data.profile} />
      </header>

      <AnimatePresence initial={false}>
        {sections.map((id) => (
          <motion.section
            key={id}
            layout
            layoutId={`at-section-${id}`}
            data-section={id}
            data-active={activeSection === id ? "true" : undefined}
            className={cn("rv-section at-section", `at-section-${id}`)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
            transition={SPRING}
          >
            <div className={cn("rv-sec-body", `rv-sec-${id}`)}>
              <AtelierHeading title={AT_TITLES[id]} />
              {renderAtelierBody(id, data)}
            </div>
          </motion.section>
        ))}
      </AnimatePresence>
    </div>
  );
}
