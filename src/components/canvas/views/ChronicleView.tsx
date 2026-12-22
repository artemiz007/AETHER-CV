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
  SectionHeading,
  SkillPills,
} from "@/components/canvas/views/shared";
import { getBulletSignals } from "@/lib/atsAnalyzer";
import {
  displayName,
  formatMonth,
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

const CHRON_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact ledger",
  experience: "Career trajectory",
  projects: "Selected projects",
  education: "Education",
  skills: "Core capabilities",
};

function DateColumn({ start, end }: { start: string; end: string }) {
  if (!start && !end) {
    return (
      <div className="chron-date">
        <span className="chron-date-empty">—</span>
      </div>
    );
  }
  return (
    <div className="chron-date">
      <span>{start || "Start"}</span>
      <span className="chron-date-rule" aria-hidden="true" />
      <span className="chron-date-end">{end || "End"}</span>
    </div>
  );
}

function ExperienceItem({
  exp,
  index,
}: {
  exp: ExperienceItem;
  index: number;
}) {
  const startLabel = formatMonth(exp.startDate);
  const endLabel = exp.current ? "Present" : formatMonth(exp.endDate);
  const companyLine = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(" · ");
  const bullets = exp.bullets.filter((bullet) => bullet.text.trim().length > 0);
  const callouts = bullets.filter((bullet) => getBulletSignals(bullet.text).hasMetric).slice(0, 2);
  const calloutIds = new Set(callouts.map((bullet) => bullet.id));
  const regular = bullets.filter((bullet) => !calloutIds.has(bullet.id));

  return (
    <motion.article
      layout="position"
      className="chron-item"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -14, transition: { duration: 0.16 } }}
      transition={{ ...SPRING, delay: Math.min(index, 5) * 0.04 }}
    >
      <DateColumn start={startLabel} end={endLabel} />
      <div className="chron-rail" aria-hidden="true">
        <motion.span
          className={index === 0 ? "chron-node is-current" : "chron-node"}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...SPRING, delay: 0.08 + Math.min(index, 4) * 0.05 }}
        />
      </div>
      <div className="chron-body">
        <div className="chron-role-head">
          <h3 className="chron-role">{exp.role.trim() || "Untitled role"}</h3>
          {companyLine ? <p className="chron-company">{companyLine}</p> : null}
        </div>

        {callouts.length > 0 ? (
          <div className="chron-callouts">
            {callouts.map((bullet) => (
              <div key={bullet.id} className="chron-callout">
                <span className="chron-callout-mark" aria-hidden="true" />
                <p>
                  <MetricText text={bullet.text.trim()} />
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {regular.length > 0 ? (
          <ul className="rv-bullets chron-bullets">
            {regular.map((bullet) => (
              <li key={bullet.id}>
                <MetricText text={bullet.text.trim()} />
              </li>
            ))}
          </ul>
        ) : null}

        {bullets.length === 0 ? (
          <p className="rv-item-empty">No bullets yet. Add one in the editor to show your impact.</p>
        ) : null}
      </div>
    </motion.article>
  );
}

function ProjectMilestone({
  project,
  index,
}: {
  project: ProjectItem;
  index: number;
}) {
  return (
    <motion.article
      layout="position"
      className="chron-project"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
      transition={{ ...SPRING, delay: Math.min(index, 4) * 0.04 }}
    >
      <span className="chron-project-top">
        <h3 className="chron-project-name">{project.name.trim() || "Untitled project"}</h3>
        {project.link.trim() ? <span className="chron-project-link">{project.link.trim()}</span> : null}
      </span>
      {project.stack.trim() ? <p className="chron-project-stack">{project.stack.trim()}</p> : null}
      {project.description.trim() ? (
        <p className="chron-project-desc">
          <MetricText text={project.description.trim()} />
        </p>
      ) : null}
    </motion.article>
  );
}

function EducationMilestone({
  item,
  index,
}: {
  item: EducationItem;
  index: number;
}) {
  return (
    <motion.article
      layout="position"
      className="chron-item chron-edu"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.14 } }}
      transition={{ ...SPRING, delay: Math.min(index, 4) * 0.04 }}
    >
      <DateColumn start={formatMonth(item.startDate)} end={formatMonth(item.endDate)} />
      <div className="chron-rail" aria-hidden="true">
        <span className="chron-node is-hollow" />
      </div>
      <div className="chron-body">
        <h3 className="chron-role">{item.degree.trim() || "Untitled credential"}</h3>
        <p className="chron-company">
          {[item.school.trim(), item.location.trim()].filter(Boolean).join(" · ") || "School not set"}
        </p>
        {item.details.trim() ? <p className="chron-edu-details">{item.details.trim()}</p> : null}
      </div>
    </motion.article>
  );
}

export function ChronicleView({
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
    const heading = (title = CHRON_TITLES[id], meta?: string) => (
      <SectionHeading index={index} title={title} meta={meta} />
    );

    switch (id) {
      case "summary":
        return (
          <>
            {heading()}
            <blockquote className="chron-summary">
              <span className="chron-summary-mark" aria-hidden="true">
                &ldquo;
              </span>
              <p>{data.profile.summary.trim()}</p>
            </blockquote>
          </>
        );
      case "metrics":
        return (
          <>
            {heading(CHRON_TITLES.metrics, `${data.metrics.length} signals`)}
            <MetricBand
              metrics={data.metrics}
              interactive
              layoutPrefix="chron"
              variant="ledger"
            />
          </>
        );
      case "experience": {
        const roles = visibleExperience(data);
        return (
          <>
            {heading(CHRON_TITLES.experience, `${roles.length} ${roles.length === 1 ? "milestone" : "milestones"}`)}
            {roles.length === 0 ? (
              <p className="rv-empty-inline">
                Your career trajectory will appear here. Add your first role in the editor.
              </p>
            ) : (
              <div className="chron-timeline">
                <motion.span
                  className="chron-line"
                  aria-hidden="true"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
                />
                <AnimatePresence initial={false}>
                  {roles.map((exp, expIndex) => (
                    <ExperienceItem key={exp.id} exp={exp} index={expIndex} />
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
            {heading(CHRON_TITLES.projects, `${data.projects.length} proof ${data.projects.length === 1 ? "point" : "points"}`)}
            <div className="chron-projects">
              <AnimatePresence initial={false}>
                {data.projects.map((project, projectIndex) => (
                  <ProjectMilestone key={project.id} project={project} index={projectIndex} />
                ))}
              </AnimatePresence>
            </div>
          </>
        );
      case "education":
        return (
          <>
            {heading()}
            <div className="chron-education">
              <AnimatePresence initial={false}>
                {data.education.map((item, eduIndex) => (
                  <EducationMilestone key={item.id} item={item} index={eduIndex} />
                ))}
              </AnimatePresence>
            </div>
          </>
        );
      case "skills":
        return (
          <>
            {heading(CHRON_TITLES.skills, `${data.skills.length} capabilities`)}
            <div className="chron-skills">
              <SkillPills skills={data.skills} interactive layoutPrefix="chron" />
            </div>
          </>
        );
    }
  };

  return (
    <div className="rv-chron">
      <header className={cn("rv-header rv-chron-header", hasPhoto && "has-photo")}>
        <ProfilePhoto profile={data.profile} shape={photoShape} size={photoSize} />
        <div className="rv-chron-main">
          <div className="rv-chron-heading">
            <h1 className="rv-name">{displayName(data.profile)}</h1>
            {data.profile.headline.trim() ? (
              <p className="rv-headline">{data.profile.headline.trim()}</p>
            ) : null}
          </div>
          <ContactInline profile={data.profile} />
        </div>
      </header>

      <AnimatePresence initial={false}>
        {sections.map((id, index) => (
          <motion.section
            key={id}
            layout
            layoutId={`chron-section-${id}`}
            className="rv-section"
            data-section={id}
            data-active={activeSection === id ? "true" : undefined}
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
