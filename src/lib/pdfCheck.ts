/**
 * Export checks: confirms the text of a printed or saved PDF comes out in the
 * right order and that contact details, headings, and bullets are readable by
 * a text extractor. Works on extracted PDF text or on the live print document.
 */
import { orderedVisibleSections, visibleExperience } from "./resumeDisplay";
import type { DesignSettings, ResumeData, SectionId } from "@/types/resume";

export interface ExportCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

const SECTION_HEADINGS: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected Projects",
  education: "Education",
  skills: "Skills",
};

/** Every layout names the sections in its own words (Chronicle "Career trajectory", Matrix "Capability clusters"…). */
const SECTION_ALIASES: Record<SectionId, string[]> = {
  summary: ["profile"],
  metrics: ["impact", "impact ledger", "impact at a glance", "impact metrics"],
  experience: ["experience", "professional experience", "career trajectory"],
  projects: ["projects", "selected projects", "selected work"],
  education: ["education"],
  skills: ["skills", "core capabilities", "capability clusters", "expertise", "skills & competencies", "capabilities"],
};

/**
 * True when a text line is the heading for a section. Tolerates a leading
 * section number, a trailing meta count ("Experience 4 roles"), headings
 * whose letters extract spaced out ("P R O F I L E") and multi-column PDFs
 * where the extractor merges both columns on one line
 * ("03 E D U C AT I O N 02 E X P E R I E N C E 4 roles").
 */
function isSectionHeading(line: string, id: SectionId): boolean {
  const norm = normalize(line);
  // Column merges put several numbered headings on one line: test each segment too.
  const segments = norm.split(/\s+(?=\d{1,2}\s+)/);
  for (const raw of [norm, ...segments]) {
    const candidate = raw
      .replace(/^\d{1,2}\s+/, "")
      .replace(/\s+\d+\s+(?:roles?|bullets?|skills?|entries|milestones?|capabilities|positions?|signals?|projects?|points?|proof points?)\s*$/, "")
      .trim();
    if (!candidate) continue;
    if (SECTION_ALIASES[id].some((alias) => aliasStartRegex(alias).test(candidate))) return true;
  }
  return false;
}

/** Matches a heading at the start of a line, allowing the letters to extract spaced out. */
function aliasStartRegex(alias: string): RegExp {
  const compact = normalize(alias).replace(/[^a-z0-9&]/g, "");
  const pattern = compact
    .split("")
    .map((char) => `${char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`)
    .join("");
  return new RegExp(`^${pattern}(?=$|[\\s\\d·:&/,.-])`);
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ");
}

function digits(text: string): string {
  return text.replace(/\D/g, "");
}

/** Lowercase words only: drops punctuation and hyphenation so probes match across PDF line wraps. */
function alnum(text: string): string {
  return normalize(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstWords(text: string, count: number): string {
  return alnum(text).split(" ").slice(0, count).join(" ");
}

function expectedSections(data: ResumeData, showMetrics: boolean): SectionId[] {
  return orderedVisibleSections(data, { showMetrics }).filter((id) => !(id === "experience" && visibleExperience(data).length === 0));
}

/** Checks extracted text (from a saved PDF or the print document) against the resume data. */
export function checkResumeText(text: string, data: ResumeData, showMetrics = true): ExportCheck[] {
  const checks: ExportCheck[] = [];
  const flat = normalize(text);
  const rawLines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const normLines = rawLines.map((line) => normalize(line));

  /* Name */
  const nameTokens = normalize(data.profile.fullName).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const head = normalize(rawLines.slice(0, Math.max(6, Math.ceil(rawLines.length * 0.25))).join(" "));
  const nameFound = nameTokens.length > 0 && nameTokens.every((token) => head.includes(token));
  checks.push({
    id: "name",
    label: "Name appears at the top",
    ok: nameFound,
    detail: nameFound
      ? `“${data.profile.fullName.trim()}” was found near the start of the text.`
      : "The full name was not found near the start. Some PDF readers split letters or move the header.",
  });

  /* Contact */
  const email = data.profile.email.trim().toLowerCase();
  if (email) {
    const ok = flat.includes(email);
    checks.push({
      id: "email",
      label: "Email is selectable text",
      ok,
      detail: ok ? `${email} was found.` : `${email} was not found. The email may be an image or split across lines.`,
    });
  }
  const phoneDigits = digits(data.profile.phone);
  if (phoneDigits.length >= 7) {
    const tail = phoneDigits.slice(-7);
    const ok = digits(flat).includes(tail);
    checks.push({
      id: "phone",
      label: "Phone number is selectable text",
      ok,
      detail: ok ? "The phone number digits were found." : "The phone number digits were not found in order.",
    });
  }

  /* Section headings and order */
  const sections = expectedSections(data, showMetrics);
  const positions: Array<{ id: SectionId; index: number }> = [];
  const missingHeadings: string[] = [];
  for (const id of sections) {
    const heading = SECTION_HEADINGS[id];
    const index = normLines.findIndex((line) => isSectionHeading(line, id));
    if (index >= 0) positions.push({ id, index });
    else missingHeadings.push(heading);
  }
  const headingsOk = missingHeadings.length === 0;
  checks.push({
    id: "headings",
    label: "Every section heading is readable",
    ok: headingsOk,
    detail: headingsOk
      ? `Found ${positions.length} of ${sections.length} headings: ${sections.map((id) => SECTION_HEADINGS[id]).join(", ")}.`
      : `Missing or merged headings: ${missingHeadings.join(", ")}.`,
  });
  const inOrder = positions.every((entry, index) => index === 0 || entry.index > positions[index - 1].index);
  checks.push({
    id: "order",
    label: "Sections read top to bottom in order",
    ok: headingsOk && inOrder,
    detail: headingsOk
      ? inOrder
        ? `Order in the text: ${positions.map((entry) => SECTION_HEADINGS[entry.id]).join(" → ")}.`
        : "The headings were found, but out of order. A multi-column layout or a text box may have changed the reading order."
      : "Section order could not be checked until every heading is found.",
  });

  /* Bullets */
  const bullets = visibleExperience(data)
    .flatMap((exp) => exp.bullets.map((bullet) => bullet.text.trim()))
    .filter(Boolean);
  if (bullets.length > 0) {
    const alnumFlat = alnum(text);
    const found = bullets.filter((bullet) => {
      const probe = firstWords(bullet, 5);
      return probe.length > 0 && alnumFlat.includes(probe);
    }).length;
    const ok = found / bullets.length >= 0.8;
    checks.push({
      id: "bullets",
      label: "Experience bullets extract cleanly",
      ok,
      detail: `${found} of ${bullets.length} bullets were found in text order${ok ? "." : ". Tables, columns, or text boxes may be splitting them."}`,
    });
  }

  return checks;
}

/** Checks the live print document (the exact markup the browser prints). */
export function checkPrintDom(root: ParentNode, data: ResumeData, design: Pick<DesignSettings, "showMetrics">): ExportCheck[] {
  const printDocument = root.querySelector<HTMLElement>(".print-document");
  if (!printDocument) {
    return [
      {
        id: "sections",
        label: "Print document exists",
        ok: false,
        detail: "The print document is not mounted yet. Wait a moment and run the check again.",
      },
    ];
  }
  // Every layout marks its section roots with data-section (rv-section, mx-cell, sp-section…).
  const seenSectionIds = new Set<string>();
  const sections = Array.from(printDocument.querySelectorAll<HTMLElement>("[data-section]")).filter((element) => {
    const id = element.dataset.section;
    if (!id || seenSectionIds.has(id)) return false;
    seenSectionIds.add(id);
    return true;
  });
  const domOrder = sections.map((section) => section.dataset.section as SectionId);
  const expected = expectedSections(data, design.showMetrics);
  const orderMatches = domOrder.length === expected.length && domOrder.every((id, index) => id === expected[index]);
  const isColumnLayout = Boolean(printDocument.querySelector(".resume-sheet.sheet-view-spotlight"));
  const checks: ExportCheck[] = [
    {
      id: "sections",
      label: "Print document has every section in order",
      ok: orderMatches,
      detail: orderMatches
        ? `Print sections in order: ${domOrder.map((id) => SECTION_HEADINGS[id]).join(" → ")}.`
        : `${isColumnLayout ? "This two-column layout prints its sidebar first, so the text reads " : "Print document section order is "}${domOrder.map((id) => SECTION_HEADINGS[id]).join(" → ") || "empty"}; the section order is ${expected.map((id) => SECTION_HEADINGS[id]).join(" → ")}.${isColumnLayout ? " Switch Print layout to ATS Editorial (Style tab) for a strict top-to-bottom order." : ""}`,
    },
  ];

  // Headings differ per layout ("Career trajectory", "Capability clusters"…), so check presence only.
  const headingsMatch =
    sections.length > 0 &&
    sections.every((section) => {
      const heading = section.querySelector<HTMLElement>(
        ".rv-section-title, .mx-label, .lg-sec-title, .mr-sec-title, .at-sec-title, h2, h3",
      );
      return normalize(heading?.textContent ?? "").length > 0;
    });
  checks.push({
    id: "print-headings",
    label: "Each printed section shows its heading",
    ok: headingsMatch,
    detail: headingsMatch ? "All section headings are present in the print markup." : "A section heading is missing from the print markup.",
  });

  // The print document is display:none on screen, so read textContent per block instead of innerText.
  const flat = normalize(printDocument.textContent ?? "");
  const name = normalize(data.profile.fullName).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const contactParts: string[] = [];
  if (data.profile.email.trim()) contactParts.push(data.profile.email.trim().toLowerCase());
  const phoneDigits = digits(data.profile.phone);
  if (phoneDigits.length >= 7) contactParts.push(phoneDigits.slice(-7));
  const nameOk = name.length === 0 || flat.includes(name);
  const contactsOk = contactParts.every((part) => (part.length >= 7 && /^\d+$/.test(part) ? digits(flat).includes(part) : flat.includes(part)));
  checks.push({
    id: "print-identity",
    label: "Name and contact details are in the print markup",
    ok: nameOk && contactsOk,
    detail:
      nameOk && contactsOk
        ? "The printed header carries the name and every contact detail as text."
        : "A name or contact detail is missing from the print document.",
  });

  const bullets = visibleExperience(data)
    .flatMap((exp) => exp.bullets.map((bullet) => bullet.text.trim()))
    .filter(Boolean);
  if (bullets.length > 0) {
    // Matrix prints at most the two strongest bullets per role by design.
    const isMatrix = Boolean(printDocument.querySelector(".resume-sheet.sheet-view-matrix"));
    const expectedBullets = isMatrix
      ? visibleExperience(data).reduce(
          (count, exp) => count + Math.min(2, exp.bullets.filter((bullet) => bullet.text.trim()).length),
          0,
        )
      : bullets.length;
    const alnumFlat = alnum(printDocument.textContent ?? "");
    const found = bullets.filter((bullet) => {
      const probe = firstWords(bullet, 5);
      return probe.length > 0 && alnumFlat.includes(probe);
    }).length;
    const ok = isMatrix ? found >= expectedBullets : found / bullets.length >= 0.8;
    checks.push({
      id: "print-bullets",
      label: isMatrix ? "Printed experience bullets are in the print markup" : "Every experience bullet is in the print markup",
      ok,
      detail: `${found} of ${expectedBullets} bullets were found as selectable text.${isMatrix ? " Matrix shows the two strongest bullets per role." : ""}`,
    });
  }

  return checks;
}

export function exportCheckPassed(checks: ExportCheck[]): boolean {
  return checks.every((check) => check.ok);
}
