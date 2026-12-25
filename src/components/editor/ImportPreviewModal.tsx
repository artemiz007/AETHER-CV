"use client";

import { AlertTriangle, CheckCircle2, FileText, Mail, MapPin, Phone, Globe, Linkedin } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { profileLabel } from "@/lib/resumeDisplay";
import type { ImportSource, ParsedResume } from "@/lib/resumeTextParser";

const DATE_FMT = (value: string): string => {
  if (!value) return "";
  const monthYear = /^(\d{4})-(\d{2})$/.exec(value);
  if (monthYear) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const index = Number(monthYear[2]) - 1;
    return `${months[index] ?? monthYear[2]} ${monthYear[1]}`;
  }
  return value;
};

function dateSpan(start: string, end: string, current: boolean): string {
  const from = DATE_FMT(start);
  const to = current ? "Present" : DATE_FMT(end);
  if (from && to) return `${from} – ${to}`;
  return from || to || "";
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="import-stat">
      <span className="import-stat-value tabular-nums">{value}</span>
      <span className="import-stat-label">{label}</span>
    </div>
  );
}

export function ImportPreviewModal({
  parsed,
  fileName,
  source = "text",
  onCancel,
  onConfirm,
}: {
  parsed: ParsedResume | null;
  fileName: string;
  source?: ImportSource;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const open = parsed !== null;
  const data = parsed?.data;
  const profile = data?.profile;
  const warnings = parsed?.warnings ?? [];

  const contacts = profile
    ? [
        { icon: Mail, value: profile.email, label: "Email" },
        { icon: Phone, value: profile.phone, label: "Phone" },
        { icon: MapPin, value: profile.location, label: "Location" },
        { icon: Linkedin, value: profile.linkedin, label: "LinkedIn" },
        { icon: Globe, value: profile.website, label: "Website" },
        ...profile.profiles
          .filter((link) => link.url.trim().length > 0)
          .map((link) => ({ icon: Globe, value: link.url, label: profileLabel(link.url, link.label) })),
      ].filter((item) => item.value)
    : [];

  const bulletCount = data?.experience.reduce((total, item) => total + item.bullets.length, 0) ?? 0;
  const skillsByCategory = new Map<string, string[]>();
  for (const skill of data?.skills ?? []) {
    const list = skillsByCategory.get(skill.category) ?? [];
    list.push(skill.name);
    skillsByCategory.set(skill.category, list);
  }

  const isJsonResume = source === "jsonresume";
  const isLinkedIn = source === "linkedin";
  const title = fileName
    ? isJsonResume
      ? `Review ${fileName} before importing`
      : `Review what was read from ${fileName}`
    : isJsonResume
      ? "Review the converted resume"
      : "Review the extracted resume";
  const eyebrow = isJsonResume
    ? "Import preview · JSON Resume converted"
    : isLinkedIn
      ? "Import preview · LinkedIn PDF read"
      : "Import preview · nothing changed yet";
  const description = isJsonResume
    ? "This file is a JSON Resume document (jsonresume.org), so its fields were converted to AETHER's structure: basics → profile, work → experience, education, skills, languages, and projects. Check what was mapped below, then replace your current resume content or cancel. Your design settings stay as they are, and any target job description from the old resume is cleared."
    : isLinkedIn
      ? "This file looks like a LinkedIn profile PDF export, so it was read with the LinkedIn parser: the header, Summary, Experience (company, title, dates, bullets), Education, and Skills. LinkedIn layouts vary between accounts and dates — check every role, date, and bullet below, then replace your current resume content or cancel. Your design settings stay as they are, and any target job description from the old resume is cleared."
      : "This is a best-effort reading of the file's text. Check each section below, then replace your current resume content or cancel. Your design settings stay as they are, and any target job description from the old resume is cleared.";

  return (
    <Modal
      open={open}
      onClose={onCancel}
      eyebrow={eyebrow}
      title={title}
      description={description}
      size="lg"
      closeLabel="Cancel import"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} data-autofocus>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            <CheckCircle2 size={15} aria-hidden="true" />
            Replace resume with this data
          </button>
        </>
      }
    >
      {parsed && data && profile ? (
        <div className="import-preview">
          <div className="import-identity">
            <span className="import-identity-icon" aria-hidden="true">
              <FileText size={18} />
            </span>
            <div className="import-identity-copy">
              <span className="import-name">
                {profile.fullName || <em>No name found</em>}
              </span>
              {profile.headline ? <span className="import-headline">{profile.headline}</span> : null}
            </div>
          </div>

          <div className="import-contacts">
            {contacts.length > 0 ? (
              contacts.map(({ icon: Icon, value, label }) => (
                <span className="import-contact" key={label} title={label}>
                  <Icon size={12} aria-hidden="true" />
                  <span>{value}</span>
                </span>
              ))
            ) : (
              <span className="import-contact is-empty">No contact details were found.</span>
            )}
          </div>

          <div className="import-stat-grid">
            <Stat value={data.experience.length} label={data.experience.length === 1 ? "role" : "roles"} />
            <Stat value={bulletCount} label={bulletCount === 1 ? "bullet" : "bullets"} />
            <Stat value={data.skills.length} label={data.skills.length === 1 ? "skill" : "skills"} />
            <Stat value={data.education.length} label="education" />
            <Stat value={data.projects.length} label={data.projects.length === 1 ? "project" : "projects"} />
            <Stat value={data.metrics.length} label={data.metrics.length === 1 ? "metric" : "metrics"} />
            <Stat value={profile.summary ? "Yes" : "—"} label="summary" />
          </div>

          {profile.summary ? (
            <section className="import-section">
              <h3 className="import-section-title">Summary</h3>
              <p className="import-summary">{profile.summary}</p>
            </section>
          ) : null}

          {data.experience.length > 0 ? (
            <section className="import-section">
              <h3 className="import-section-title">Experience</h3>
              <ul className="import-role-list">
                {data.experience.map((item) => (
                  <li className="import-role" key={item.id}>
                    <span className="import-role-main">
                      <strong>{item.role || "Role title not found"}</strong>
                      {item.company ? <span> · {item.company}</span> : null}
                    </span>
                    <span className="import-role-meta">
                      {dateSpan(item.startDate, item.endDate, item.current)}
                      {item.location ? ` · ${item.location}` : ""}
                      {` · ${item.bullets.length} ${item.bullets.length === 1 ? "bullet" : "bullets"}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.skills.length > 0 ? (
            <section className="import-section">
              <h3 className="import-section-title">Skills</h3>
              <div className="import-skill-groups">
                {Array.from(skillsByCategory.entries()).map(([category, names]) => (
                  <div className="import-skill-group" key={category}>
                    <span className="import-skill-cat">{category}</span>
                    <span className="import-chips">
                      {names.map((name) => (
                        <span className="import-chip" key={name}>
                          {name}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {data.education.length > 0 ? (
            <section className="import-section">
              <h3 className="import-section-title">Education</h3>
              <ul className="import-role-list">
                {data.education.map((item) => (
                  <li className="import-role" key={item.id}>
                    <span className="import-role-main">
                      <strong>{item.degree || "Degree not found"}</strong>
                      {item.school ? <span> · {item.school}</span> : null}
                    </span>
                    <span className="import-role-meta">{dateSpan(item.startDate, item.endDate, false)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.projects.length > 0 ? (
            <section className="import-section">
              <h3 className="import-section-title">Projects</h3>
              <ul className="import-role-list">
                {data.projects.map((item) => (
                  <li className="import-role" key={item.id}>
                    <span className="import-role-main">
                      <strong>{item.name}</strong>
                      {item.stack ? <span> · {item.stack}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.metrics.length > 0 ? (
            <section className="import-section">
              <h3 className="import-section-title">Impact metrics</h3>
              <ul className="import-role-list">
                {data.metrics.map((item) => (
                  <li className="import-role" key={item.id}>
                    <span className="import-role-main">
                      <strong className="tabular-nums">{item.value}</strong>
                      <span> · {item.label}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {warnings.length > 0 ? (
            <section className="import-warn" aria-label="Review notes">
              <span className="import-warn-icon" aria-hidden="true">
                <AlertTriangle size={15} />
              </span>
              <div>
                <h3 className="import-warn-title">Notes from this import — check before applying</h3>
                <ul className="import-warn-list">
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
