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

const MR_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected projects",
  education: "Education",
  skills: "Expertise",
};

/** Side-label heading: small uppercase label with an index in the left gutter. */
function MeridianHeading({ index, title }: { index: number; title: string }) {
  return (
    <div className="mr-sec-head">
      <span className="mr-sec-index" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <h2 className="mr-sec-title">{title}</h2>
    </div>
  );
}

function MeridianRole({ exp }: { exp: ExperienceItem }) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  return (
    <article className="mr-item">
      <div className="mr-item-head">
        <div className="mr-item-heading">
          <h3 className="mr-role">{exp.role.trim() || "Untitled role"}</h3>
          {company ? <p className="mr-company">{company}</p> : null}
        </div>
        {dates ? <span className="mr-dates">{dates}</span> : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="rv-bullets mr-bullets">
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

function MeridianProject({ project }: { project: ProjectItem }) {
  return (
    <article className="mr-item mr-project">
      <div className="mr-item-head">
        <div className="mr-item-heading">
          <h3 className="mr-role">{project.name.trim() || "Untitled project"}</h3>
          {project.stack.trim() ? <p className="mr-company">{project.stack.trim()}</p> : null}
        </div>
        {project.link.trim() ? <span className="mr-dates">{project.link.trim()}</span> : null}
      </div>
      {project.description.trim() ? (
        <p className="mr-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </article>
  );
}

function MeridianEducation({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  const school = [item.school.trim(), item.location.trim()].filter(Boolean).join(" · ");
  return (
    <article className="mr-item">
      <div className="mr-item-head">
        <div className="mr-item-heading">
          <h3 className="mr-role">{item.degree.trim() || "Untitled credential"}</h3>
          {school ? <p className="mr-company">{school}</p> : null}
        </div>
        {dates ? <span className="mr-dates">{dates}</span> : null}
      </div>
      {item.details.trim() ? <p className="mr-edu-details">{item.details.trim()}</p> : null}
    </article>
  );
}

function renderMeridianBody(id: SectionId, data: ResumeData): ReactNode {
  switch (id) {
    case "summary":
      return <p className="rv-summary mr-summary">{data.profile.summary.trim()}</p>;
    case "metrics":
      return <MetricBand metrics={data.metrics} interactive layoutPrefix="mr" variant="executive" />;
    case "experience": {
      const roles = visibleExperience(data);
      return roles.length === 0 ? (
        <p className="rv-empty-inline">Your experience will appear here. Add your first role in the editor.</p>
      ) : (
        <div className="mr-list">
          <AnimatePresence initial={false}>
            {roles.map((exp, index) => (
              <motion.div
                key={exp.id}
                layout="position"
                layoutId={`mr-role-${exp.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <MeridianRole exp={exp} />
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
        <div className="mr-list">
          <AnimatePresence initial={false}>
            {data.projects.map((project, index) => (
              <motion.div
                key={project.id}
                layout="position"
                layoutId={`mr-project-${project.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <MeridianProject project={project} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      );
    case "education":
      return data.education.length === 0 ? (
        <p className="rv-empty-inline">Add your education in the editor.</p>
      ) : (
        <div className="mr-list">
          <AnimatePresence initial={false}>
            {data.education.map((item, index) => (
              <motion.div
                key={item.id}
                layout="position"
                layoutId={`mr-edu-${item.id}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
              >
                <MeridianEducation item={item} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      );
    case "skills":
      return <SkillPills skills={data.skills} interactive layoutPrefix="mr" />;
  }
}

/**
 * Meridian Band: a full-width accent header band over a calm single column.
 * Every section has a small label in a left gutter, like a consulting report.
 * Section order is the visitor's order.
 */
export function MeridianView({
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
    <div className="rv-meridian">
      <header className={cn("mr-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <div className="mr-header-main">
          <h1 className="mr-name">{displayName(data.profile)}</h1>
          {data.profile.headline.trim() ? (
            <p className="mr-headline">{data.profile.headline.trim()}</p>
          ) : null}
          <ContactInline profile={data.profile} />
        </div>
      </header>

      <div className="mr-sections">
        <AnimatePresence initial={false}>
          {sections.map((id, index) => (
            <motion.section
              key={id}
              layout
              layoutId={`mr-section-${id}`}
              data-section={id}
              data-active={activeSection === id ? "true" : undefined}
              className={cn("rv-section mr-section", `mr-section-${id}`)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
              transition={SPRING}
            >
              <div className={cn("rv-sec-body rv-sec-" + id, "mr-row")}>
                <div className="mr-gutter">
                  <MeridianHeading index={index} title={MR_TITLES[id]} />
                </div>
                <div className="mr-body">{renderMeridianBody(id, data)}</div>
              </div>
            </motion.section>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
