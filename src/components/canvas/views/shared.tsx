"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { contactItems, groupSkills } from "@/lib/resumeDisplay";
import { SPRINGS } from "@/lib/motion/motion-tokens";
import { cn } from "@/lib/utils";
import type {
  MetricItem,
  PhotoShape,
  PhotoSize,
  Profile,
  SkillItem,
} from "@/types/resume";

const SPRING = SPRINGS.studio;
const METRIC_SCAN_SOURCE =
  /(?:[$€£]\s?)?\d[\d,.]*(?:\s?(?:%|x|ms|k|m|b|s|hrs?|hours?|days?|weeks?|months?|markets?|customers?|users?|accounts?|transactions?|engineers?|releases?|minutes?|defects?|clients?|teams?|squads?))?\+?/i;

/** Renders text with quantified fragments wrapped in a subtle telemetry highlight. */
export function MetricText({ text }: { text: string }) {
  const scanner = new RegExp(METRIC_SCAN_SOURCE.source, "gi");
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  while ((match = scanner.exec(text)) !== null) {
    const start = match.index;
    const token = match[0];
    const end = start + token.length;
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";
    if (/[A-Za-z0-9]/.test(before) || /[A-Za-z0-9]/.test(after)) {
      scanner.lastIndex = start + 1;
      continue;
    }
    if (start > cursor) nodes.push(text.slice(cursor, start));
    nodes.push(
      <strong key={`metric-${key}`} className="metric-token">
        {token}
      </strong>,
    );
    key += 1;
    cursor = end;
  }

  if (cursor === 0) return <>{text}</>;
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

export function SectionHeading({
  index,
  title,
  meta,
  showIndex = true,
}: {
  index: number;
  title: string;
  meta?: string;
  showIndex?: boolean;
}) {
  return (
    <div className="rv-section-head">
      {showIndex ? (
        <span className="rv-sec-index" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>
      ) : null}
      <h2 className="rv-section-title">{title}</h2>
      {meta ? <span className="rv-section-meta">{meta}</span> : null}
      <span className="rv-section-rule" aria-hidden="true" />
    </div>
  );
}

/**
 * Profile portrait. Renders nothing when no photo is set, so headers collapse
 * cleanly for people who prefer a photo-free resume. Size and shape come from
 * the design settings (circle / rounded / square, small / medium / large).
 */
export function ProfilePhoto({
  profile,
  shape = "circle",
  size = "md",
}: {
  profile: Profile;
  shape?: PhotoShape;
  size?: PhotoSize;
}) {
  if (!profile.photo) return null;
  const name = profile.fullName.trim();
  return (
    <span className={cn("rv-photo-wrap", `photo-${shape}`, `photo-${size}`)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL portrait, never remote */}
      <img className="rv-photo" src={profile.photo} alt={name ? `Portrait of ${name}` : "Profile photo"} />
    </span>
  );
}

export function ContactInline({ profile }: { profile: Profile }) {
  const items = contactItems(profile);
  if (items.length === 0) return null;
  return (
    <div className="rv-contact">
      {items.map((item) =>
        item.href ? (
          <a
            key={item.key}
            className="rv-contact-item rv-contact-link"
            href={item.href}
            title={item.label}
            {...(item.href.startsWith("http")
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
          >
            {item.value}
          </a>
        ) : (
          <span key={item.key} className="rv-contact-item">
            {item.value}
          </span>
        ),
      )}
    </div>
  );
}

export function MetricBand({
  metrics,
  interactive,
  layoutPrefix,
  variant = "executive",
}: {
  metrics: MetricItem[];
  interactive: boolean;
  layoutPrefix: string;
  variant?: "executive" | "ledger";
}) {
  if (metrics.length === 0) {
    return <p className="rv-empty-inline">Add two to four headline numbers to build your metric band.</p>;
  }

  const style = {
    "--metric-cols": variant === "ledger" ? Math.min(metrics.length, 2) : Math.min(metrics.length, 4),
  } as CSSProperties;

  const renderContent = (metric: MetricItem) => (
    <>
      <span className="rv-metric-value">{metric.value.trim() || "—"}</span>
      <span className="rv-metric-label">{metric.label.trim() || "Untitled metric"}</span>
      {metric.detail.trim() ? (
        <span className="rv-metric-detail">{metric.detail.trim()}</span>
      ) : null}
    </>
  );

  const className = `rv-metrics rv-metrics-${variant}`;

  if (!interactive) {
    return (
      <div className={className} style={style}>
        {metrics.map((metric) => (
          <div key={metric.id} className="rv-metric">
            {renderContent(metric)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={className} style={style}>
      <AnimatePresence initial={false}>
        {metrics.map((metric) => (
          <motion.div
            key={metric.id}
            layout
            layoutId={`${layoutPrefix}-metric-${metric.id}`}
            className="rv-metric"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
            transition={SPRING}
          >
            {renderContent(metric)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function SkillPills({
  skills,
  interactive,
  layoutPrefix,
}: {
  skills: SkillItem[];
  interactive: boolean;
  layoutPrefix: string;
}) {
  const groups = groupSkills(skills);

  if (groups.length === 0) {
    return <p className="rv-empty-inline">Add skills in the editor to build your capability map.</p>;
  }

  if (!interactive) {
    return (
      <div className="rv-skills">
        {groups.map((group) => (
          <div className="skill-group" key={group.category}>
            <span className="skill-group-label">{group.category}</span>
            <div className="pill-row">
              {group.items.map((skill) => (
                <span className="resume-pill" key={skill.id}>
                  {skill.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rv-skills">
      <AnimatePresence initial={false}>
        {groups.map((group) => (
          <motion.div
            key={group.category}
            layout
            className="skill-group"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={SPRING}
          >
            <span className="skill-group-label">{group.category}</span>
            <div className="pill-row">
              <AnimatePresence initial={false}>
                {group.items.map((skill) => (
                  <motion.span
                    key={skill.id}
                    layout
                    layoutId={`${layoutPrefix}-skill-${skill.id}`}
                    className="resume-pill"
                    initial={{ opacity: 0, scale: 0.86 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.86, transition: { duration: 0.12 } }}
                    transition={SPRING}
                  >
                    {skill.name}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
