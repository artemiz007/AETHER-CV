"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useStudioMotion } from "@/components/motion/MotionProvider";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import { Fragment, type ReactNode } from "react";
import {
  ContactInline,
  MetricBand,
  MetricText,
  ProfilePhoto,
  SectionHeading,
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

const SECTION_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected Projects",
  education: "Education",
  skills: "Skills",
};

const SECTION_META: Partial<Record<SectionId, (data: ResumeData) => string>> = {
  experience: (data) => {
    const count = visibleExperience(data).length;
    return `${count} ${count === 1 ? "role" : "roles"}`;
  },
  projects: (data) =>
    `${data.projects.length} ${data.projects.length === 1 ? "project" : "projects"}`,
  skills: (data) =>
    `${data.skills.length} ${data.skills.length === 1 ? "skill" : "skills"}`,
};

function ExperienceContent({
  exp,
  interactive,
}: {
  exp: ExperienceItem;
  interactive: boolean;
}) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const companyLine = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);

  return (
    <>
      <div className="rv-item-head">
        <div className="rv-item-heading">
          <h3 className="rv-role">{exp.role.trim() || "Untitled role"}</h3>
          {companyLine ? <p className="rv-company">{companyLine}</p> : null}
        </div>
        {dates ? <span className="rv-dates">{dates}</span> : null}
      </div>
      {bullets.length > 0 ? (
        <ul className="rv-bullets">
          {bullets.map((bullet) => (
            <li key={bullet.id}>
              <MetricText text={bullet.text.trim()} />
            </li>
          ))}
        </ul>
      ) : interactive ? (
        <p className="rv-item-empty">No bullets yet. Add one in the editor to show your impact.</p>
      ) : null}
    </>
  );
}

function ExperienceList({
  experience,
  interactive,
}: {
  experience: ExperienceItem[];
  interactive: boolean;
}) {
  if (experience.length === 0) {
    return <p className="rv-empty-inline">Your experience will appear here. Add your first role in the editor.</p>;
  }
  if (!interactive) {
    return (
      <>
        {experience.map((exp) => (
          <article key={exp.id} className="rv-item rv-exp">
            <ExperienceContent exp={exp} interactive={false} />
          </article>
        ))}
      </>
    );
  }
  return (
    <AnimatePresence initial={false}>
      {experience.map((exp) => (
        <motion.article
          key={exp.id}
          layout="position"
          className="rv-item rv-exp"
          initial={{ opacity: 0, y: -8, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.16 } }}
          transition={SPRING}
        >
          <ExperienceContent exp={exp} interactive />
        </motion.article>
      ))}
    </AnimatePresence>
  );
}

function ProjectContent({ project }: { project: ProjectItem }) {
  return (
    <>
      <div className="rv-project-head">
        <h3 className="rv-project-name">{project.name.trim() || "Untitled project"}</h3>
        {project.link.trim() ? <span className="rv-project-link">{project.link.trim()}</span> : null}
      </div>
      {project.stack.trim() ? <p className="rv-project-stack">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="rv-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </>
  );
}

function ProjectList({
  projects,
  interactive,
}: {
  projects: ProjectItem[];
  interactive: boolean;
}) {
  if (!interactive) {
    return (
      <div className="rv-projects">
        {projects.map((project) => (
          <article key={project.id} className="rv-project">
            <ProjectContent project={project} />
          </article>
        ))}
      </div>
    );
  }
  return (
    <div className="rv-projects">
      <AnimatePresence initial={false}>
        {projects.map((project) => (
          <motion.article
            key={project.id}
            layout="position"
            className="rv-project"
            initial={{ opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
            transition={SPRING}
          >
            <ProjectContent project={project} />
          </motion.article>
        ))}
      </AnimatePresence>
    </div>
  );
}

function EducationContent({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  const schoolLine = [item.school.trim(), item.location.trim()].filter(Boolean).join(" · ");
  return (
    <>
      <div className="rv-item-head">
        <div className="rv-item-heading">
          <h3 className="rv-edu-degree">{item.degree.trim() || "Untitled credential"}</h3>
          {schoolLine ? <p className="rv-edu-school">{schoolLine}</p> : null}
        </div>
        {dates ? <span className="rv-dates">{dates}</span> : null}
      </div>
      {item.details.trim() ? <p className="rv-edu-details">{item.details.trim()}</p> : null}
    </>
  );
}

function EducationList({
  education,
  interactive,
}: {
  education: EducationItem[];
  interactive: boolean;
}) {
  if (!interactive) {
    return (
      <>
        {education.map((item) => (
          <article key={item.id} className="rv-item rv-edu">
            <EducationContent item={item} />
          </article>
        ))}
      </>
    );
  }
  return (
    <AnimatePresence initial={false}>
      {education.map((item) => (
        <motion.article
          key={item.id}
          layout="position"
          className="rv-item rv-edu"
          initial={{ opacity: 0, y: -8, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
          transition={SPRING}
        >
          <EducationContent item={item} />
        </motion.article>
      ))}
    </AnimatePresence>
  );
}

function renderSectionBody(
  id: SectionId,
  index: number,
  data: ResumeData,
  interactive: boolean,
  mode: "screen" | "print",
  showIndex: boolean,
): ReactNode {
  const heading = (titleOverride?: string) => (
    <SectionHeading
      index={index}
      title={titleOverride ?? SECTION_TITLES[id]}
      meta={SECTION_META[id]?.(data)}
      showIndex={showIndex}
    />
  );

  switch (id) {
    case "summary":
      return (
        <>
          {heading()}
          <p className="rv-summary">{data.profile.summary.trim()}</p>
        </>
      );
    case "metrics":
      return (
        <>
          {heading()}
          <MetricBand metrics={data.metrics} interactive={interactive} layoutPrefix="exec" variant="executive" />
        </>
      );
    case "experience":
      return (
        <>
          {heading()}
          <ExperienceList experience={visibleExperience(data)} interactive={interactive} />
        </>
      );
    case "projects":
      return (
        <>
          {heading()}
          <ProjectList projects={data.projects} interactive={interactive} />
        </>
      );
    case "education":
      return (
        <>
          {heading()}
          <EducationList education={data.education} interactive={interactive} />
        </>
      );
    case "skills":
      return (
        <>
          {heading()}
          <SkillPills skills={data.skills} interactive={interactive} layoutPrefix="exec" />
        </>
      );
  }
}

export function ExecutiveView({
  data,
  mode = "screen",
  showMetrics = true,
  photoShape = "circle",
  photoSize = "md",
  showIndex,
}: {
  data: ResumeData;
  mode?: "screen" | "print";
  showMetrics?: boolean;
  photoShape?: PhotoShape;
  photoSize?: PhotoSize;
  /** Section numbers (01, 02 …). Defaults to on for the live preview and off for ATS print. */
  showIndex?: boolean;
}) {
  const interactive = mode === "screen";
  const showSectionIndex = showIndex ?? mode === "screen";
  const sections = orderedVisibleSections(data, { showMetrics });
  // Highlight the section being edited in the studio; print output has no highlight.
  const { activeSection } = useStudioMotion();
  const active = interactive ? activeSection : null;
  const hasPhoto = Boolean(data.profile.photo);

  const sectionNodes = sections
    .map((id, index) => {
      if (mode === "print" && id === "experience" && visibleExperience(data).length === 0) {
        return null;
      }
      const content = renderSectionBody(id, index, data, interactive, mode, showSectionIndex);
      return interactive ? (
        <motion.section
          key={id}
          layout
          layoutId={`exec-section-${id}`}
          className="rv-section"
          data-section={id}
          data-active={active === id ? "true" : undefined}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
          transition={SPRING}
        >
          <div className={cn("rv-sec-body", `rv-sec-${id}`)}>{content}</div>
        </motion.section>
      ) : (
        <section key={id} className="rv-section" data-section={id}>
          <div className={cn("rv-sec-body", `rv-sec-${id}`)}>{content}</div>
        </section>
      );
    })
    .filter(Boolean);

  return (
    <div className="rv-exec">
      <header className={cn("rv-header rv-exec-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <div className="rv-exec-main">
          <div className="rv-exec-heading">
            <h1 className="rv-name">{displayName(data.profile)}</h1>
            {data.profile.headline.trim() ? (
              <p className="rv-headline">{data.profile.headline.trim()}</p>
            ) : null}
          </div>
          <ContactInline profile={data.profile} />
        </div>
      </header>

      {interactive ? (
        <AnimatePresence initial={false}>{sectionNodes}</AnimatePresence>
      ) : (
        <Fragment>{sectionNodes}</Fragment>
      )}
    </div>
  );
}
