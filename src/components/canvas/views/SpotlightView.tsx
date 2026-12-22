"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useStudioMotion } from "@/components/motion/MotionProvider";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import type { ReactNode } from "react";
import {
  MetricBand,
  MetricText,
  ProfilePhoto,
  SectionHeading,
  SkillPills,
} from "@/components/canvas/views/shared";
import {
  contactItems,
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

/** Sections that read best in the tinted sidebar; everything else flows in the main column. */
const SIDEBAR_SECTIONS: SectionId[] = ["skills", "education", "metrics"];

const SP_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected projects",
  education: "Education",
  skills: "Expertise",
};

function SideHeading({ id, index }: { id: SectionId; index: number }) {
  return (
    <div className="rv-section-head sp-side-head">
      <span className="rv-sec-index" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <h2 className="rv-section-title sp-side-title">{SP_TITLES[id]}</h2>
      <span className="rv-section-rule" aria-hidden="true" />
    </div>
  );
}

function SideEducation({ item }: { item: EducationItem }) {
  const dates = dateRange(item.startDate, item.endDate, false);
  const school = [item.school.trim(), item.location.trim()].filter(Boolean).join(" · ");
  return (
    <article className="sp-edu">
      <h3 className="sp-edu-degree">{item.degree.trim() || "Untitled credential"}</h3>
      {school ? <p className="sp-edu-school">{school}</p> : null}
      {dates ? <span className="sp-edu-dates">{dates}</span> : null}
      {item.details.trim() ? <p className="sp-edu-details">{item.details.trim()}</p> : null}
    </article>
  );
}

function SideExperience({ exp }: { exp: ExperienceItem }) {
  const dates = dateRange(exp.startDate, exp.endDate, exp.current);
  const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  return (
    <article className="sp-role">
      <div className="sp-role-head">
        <h3 className="sp-role-title">{exp.role.trim() || "Untitled role"}</h3>
        {dates ? <span className="sp-role-dates">{dates}</span> : null}
      </div>
      {company ? <p className="sp-role-company">{company}</p> : null}
      {bullets.length > 0 ? (
        <ul className="rv-bullets sp-bullets">
          {bullets.map((bullet) => (
            <li key={bullet.id}>
              <MetricText text={bullet.text.trim()} />
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function SideProject({ project }: { project: ProjectItem }) {
  return (
    <article className="sp-project">
      <div className="sp-project-head">
        <h3 className="sp-project-name">{project.name.trim() || "Untitled project"}</h3>
        {project.link.trim() ? <span className="sp-project-link">{project.link.trim()}</span> : null}
      </div>
      {project.stack.trim() ? <p className="sp-project-stack">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="sp-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </article>
  );
}

function renderSide(id: SectionId, index: number, data: ResumeData): ReactNode {
  const heading = <SideHeading id={id} index={index} />;
  switch (id) {
    case "skills":
      return (
        <>
          {heading}
          <SkillPills skills={data.skills} interactive layoutPrefix="spot" />
        </>
      );
    case "education":
      return (
        <>
          {heading}
          {data.education.length === 0 ? (
            <p className="rv-empty-inline">Add a degree in the editor to fill this block.</p>
          ) : (
            <AnimatePresence initial={false}>
              {data.education.map((item, index) => (
                <motion.div
                  key={item.id}
                  layout="position"
                  layoutId={`spot-edu-${item.id}`}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                  transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
                >
                  <SideEducation item={item} />
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </>
      );
    case "metrics":
      return (
        <>
          {heading}
          <MetricBand metrics={data.metrics} interactive layoutPrefix="spot" variant="ledger" />
        </>
      );
    case "summary":
      return (
        <>
          {heading}
          <p className="sp-summary">{data.profile.summary.trim()}</p>
        </>
      );
    case "projects":
      return (
        <>
          {heading}
          <div className="sp-projects">
            <AnimatePresence initial={false}>
              {data.projects.map((project, index) => (
                <motion.div
                  key={project.id}
                  layout="position"
                  layoutId={`spot-project-${project.id}`}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                  transition={{ ...SPRING, delay: Math.min(index, 4) * 0.03 }}
                >
                  <SideProject project={project} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      );
    case "experience":
      return (
        <>
          {heading}
          <p className="rv-empty-inline">Add roles in the editor to fill this block.</p>
        </>
      );
  }
}

function renderMain(id: SectionId, index: number, data: ResumeData): ReactNode {
  const heading = (meta?: string) => <SectionHeading index={index} title={SP_TITLES[id]} meta={meta} />;

  switch (id) {
    case "summary":
      return (
        <>
          {heading()}
          <p className="rv-summary sp-summary-main">{data.profile.summary.trim()}</p>
        </>
      );
    case "metrics":
      return (
        <>
          {heading(`${data.metrics.length} signals`)}
          <MetricBand metrics={data.metrics} interactive layoutPrefix="spot-main" variant="executive" />
        </>
      );
    case "experience": {
      const roles = visibleExperience(data);
      return (
        <>
          {heading(
            `${roles.length} ${roles.length === 1 ? "role" : "roles"}`,
          )}
          {roles.length === 0 ? (
            <p className="rv-empty-inline">
              Your experience will appear here. Add your first role in the editor.
            </p>
          ) : (
            <div className="sp-roles">
              <AnimatePresence initial={false}>
                {roles.map((exp, expIndex) => (
                  <motion.div
                    key={exp.id}
                    layout="position"
                    layoutId={`spot-role-${exp.id}`}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                    transition={{ ...SPRING, delay: Math.min(expIndex, 4) * 0.035 }}
                  >
                    <SideExperience exp={exp} />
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
            <div className="sp-projects sp-projects-main">
              <AnimatePresence initial={false}>
                {data.projects.map((project, projectIndex) => (
                  <motion.div
                    key={project.id}
                    layout="position"
                    layoutId={`spot-project-${project.id}`}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
                    transition={{ ...SPRING, delay: Math.min(projectIndex, 4) * 0.035 }}
                  >
                    <SideProject project={project} />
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
          <div className="sp-edus">
            {data.education.length === 0 ? (
              <p className="rv-empty-inline">Add your education in the editor.</p>
            ) : (
              data.education.map((item) => <SideEducation key={item.id} item={item} />)
            )}
          </div>
        </>
      );
    case "skills":
      return (
        <>
          {heading(`${data.skills.length} skills`)}
          <SkillPills skills={data.skills} interactive layoutPrefix="spot-main" />
        </>
      );
  }
}

/**
 * Spotlight Sidebar: a tinted, photo-led left rail (identity, contact, skills,
 * education, metrics) beside a wider main column (summary, experience,
 * projects). Section order is the user's order, filtered into each column.
 */
export function SpotlightView({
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
  const visible = orderedVisibleSections(data, { showMetrics });
  const sideSections = visible.filter((id) => SIDEBAR_SECTIONS.includes(id));
  const mainSections = visible.filter((id) => !SIDEBAR_SECTIONS.includes(id));
  const contacts = contactItems(data.profile);
  const hasPhoto = Boolean(data.profile.photo);

  return (
    <div className="rv-spot">
      <aside className={cn("sp-side", hasPhoto && "has-photo")} aria-label="Profile sidebar">
        <div className="sp-identity">
          <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
          <h1 className="rv-name sp-name">{displayName(data.profile)}</h1>
          {data.profile.headline.trim() ? (
            <p className="rv-headline sp-headline">{data.profile.headline.trim()}</p>
          ) : null}
        </div>

        {contacts.length > 0 ? (
          <ul className="sp-contact" aria-label="Contact details">
            {contacts.map((item) => (
              <li key={item.key} className="sp-contact-item">
                <span className="sp-contact-label">{item.label}</span>
                {item.href ? (
                  <a
                    className="sp-contact-value sp-contact-link"
                    href={item.href}
                    title={item.label}
                    {...(item.href.startsWith("http")
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {item.value}
                  </a>
                ) : (
                  <span className="sp-contact-value">{item.value}</span>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        <AnimatePresence initial={false}>
          {sideSections.map((id) => (
            <motion.section
              key={id}
              layout
              layoutId={`spot-side-${id}`}
              data-section={id}
              data-active={activeSection === id ? "true" : undefined}
              className={cn("sp-section sp-side-section", `sp-side-${id}`)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
              transition={SPRING}
            >
              <div className={cn("rv-sec-body", `rv-sec-${id}`)}>{renderSide(id, visible.indexOf(id), data)}</div>
            </motion.section>
          ))}
        </AnimatePresence>
      </aside>

      <div className="sp-main">
        <AnimatePresence initial={false}>
          {mainSections.map((id) => (
            <motion.section
              key={id}
              layout
              layoutId={`spot-main-${id}`}
              data-section={id}
              data-active={activeSection === id ? "true" : undefined}
              className={cn("rv-section sp-section sp-main-section", `sp-main-${id}`)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
              transition={SPRING}
            >
              <div className={cn("rv-sec-body", `rv-sec-${id}`)}>
                {renderMain(id, visible.indexOf(id), data)}
              </div>
            </motion.section>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
