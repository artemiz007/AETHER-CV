/**
 * Minimal Word (.docx) writer that runs in the browser. It builds a valid
 * Office Open XML package as an uncompressed ZIP (stored entries), so no
 * external library or server is needed. Used for the resume and cover letter.
 */
import { PAPER_OPTIONS } from "./design";
import {
  contactItems,
  dateRange,
  displayName,
  groupSkills,
  orderedVisibleSections,
  visibleExperience,
} from "./resumeDisplay";
import type { DesignSettings, PaperSize, ResumeData, SectionId } from "@/types/resume";

export interface DocxParagraph {
  text: string;
  style?: "title" | "heading" | "subheading" | "body" | "bullet" | "meta";
  bold?: boolean;
  italic?: boolean;
}

const TEXT_ENCODER = new TextEncoder();

let crcTable: Uint32Array | null = null;
function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  crcTable = table;
  return table;
}

function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = table[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const time = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((Math.floor(date.getSeconds() / 2)) & 0x1f);
  const day = (((date.getFullYear() - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
  return { time, date: day };
}

/** Builds a ZIP archive with stored (uncompressed) UTF-8 entries. */
export function zipStore(entries: Array<{ name: string; content: string }>): Uint8Array {
  const stamp = dosDateTime(new Date());
  const files = entries.map((entry) => ({
    nameBytes: TEXT_ENCODER.encode(entry.name),
    dataBytes: TEXT_ENCODER.encode(entry.content),
  }));

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const crc = crc32(file.dataBytes);
    const size = file.dataBytes.length;

    const local = new Uint8Array(30 + file.nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 names
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(10, stamp.time, true);
    lv.setUint16(12, stamp.date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, file.nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(file.nameBytes, 30);
    localParts.push(local, file.dataBytes);

    const central = new Uint8Array(46 + file.nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, stamp.time, true);
    cv.setUint16(14, stamp.date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, file.nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(file.nameBytes, 46);
    centralParts.push(central);

    offset += local.length + file.dataBytes.length;
  }

  const centralOffset = offset;
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, centralOffset, true);
  ev.setUint16(20, 0, true);

  const parts = [...localParts, ...centralParts, end];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip control characters that are invalid in XML.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

const ACCENT_HEX = "0E7490";

function paragraphXml(paragraph: DocxParagraph): string {
  const style = paragraph.style ?? "body";
  const props: string[] = [];
  let size = 20;
  let color: string | null = null;
  if (style === "title") {
    size = 40;
    props.push(`<w:b/>`);
  } else if (style === "heading") {
    size = 24;
    color = ACCENT_HEX;
    props.push(`<w:b/>`, `<w:caps/>`);
  } else if (style === "subheading") {
    size = 21;
    props.push(`<w:b/>`);
  } else if (style === "meta") {
    size = 18;
    color = "555555";
  }
  if (paragraph.bold && style !== "title" && style !== "heading" && style !== "subheading") props.push(`<w:b/>`);
  if (paragraph.italic) props.push(`<w:i/>`);
  props.push(`<w:color w:val="${color ?? "1F2937"}"/>`);
  props.push(`<w:sz w:val="${size}"/>`, `<w:szCs w:val="${size}"/>`);

  const spacing: string[] = [];
  if (style === "title") spacing.push(`w:after="60"`);
  else if (style === "heading") spacing.push(`w:before="260"`, `w:after="80"`);
  else if (style === "subheading") spacing.push(`w:before="120"`, `w:after="20"`);
  else if (style === "bullet") spacing.push(`w:after="40"`);
  else spacing.push(`w:after="80"`);

  const pPr: string[] = [`<w:spacing ${spacing.join(" ")}/>`];
  if (style === "bullet") pPr.push(`<w:ind w:left="360" w:hanging="240"/>`);
  if (style === "heading") pPr.push(`<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="D1D5DB"/></w:pBdr>`);

  const text = style === "bullet" ? `•  ${paragraph.text}` : paragraph.text;
  return `<w:p><w:pPr>${pPr.join("")}</w:pPr><w:r><w:rPr>${props.join("")}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function buildDocumentXml(paragraphs: DocxParagraph[], paper: PaperSize): string {
  const dims = paper === "letter" ? { w: 12240, h: 15840, margin: 749 } : { w: 11906, h: 16838, margin: 737 };
  const body = paragraphs.map(paragraphXml).join("");
  const sectPr = `<w:sectPr><w:pgSz w:w="${dims.w}" w:h="${dims.h}"/><w:pgMar w:top="${dims.margin}" w:right="${dims.margin}" w:bottom="${dims.margin}" w:left="${dims.margin}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}${sectPr}</w:body></w:document>`;
}

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Builds a .docx Blob from simple paragraphs. */
export function buildDocxBlob(paragraphs: DocxParagraph[], paper: PaperSize = "a4"): Blob {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const zip = zipStore([
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rels },
    { name: "word/document.xml", content: buildDocumentXml(paragraphs, paper) },
  ]);
  // Copy into a plain ArrayBuffer so the Blob constructor accepts it under strict TypeScript lib types.
  const bytes = zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer;
  return new Blob([bytes], { type: DOCX_MIME });
}

const SECTION_TITLES: Record<SectionId, string> = {
  summary: "Profile",
  metrics: "Impact",
  experience: "Experience",
  projects: "Selected Projects",
  education: "Education",
  skills: "Skills",
};

/** Converts the resume into ATS-friendly Word paragraphs (single column, simple text). */
export function resumeToDocxParagraphs(
  data: ResumeData,
  design: Pick<DesignSettings, "showMetrics">,
): DocxParagraph[] {
  const paragraphs: DocxParagraph[] = [];
  paragraphs.push({ text: displayName(data.profile), style: "title" });
  if (data.profile.headline.trim()) paragraphs.push({ text: data.profile.headline.trim(), style: "meta" });
  const contacts = contactItems(data.profile).map((item) => item.value);
  if (contacts.length) paragraphs.push({ text: contacts.join("  |  "), style: "meta" });

  for (const id of orderedVisibleSections(data, { showMetrics: design.showMetrics })) {
    if (id === "experience" && visibleExperience(data).length === 0) continue;
    paragraphs.push({ text: SECTION_TITLES[id], style: "heading" });
    switch (id) {
      case "summary":
        paragraphs.push({ text: data.profile.summary.trim(), style: "body" });
        break;
      case "metrics":
        for (const metric of data.metrics) {
          const head = [metric.value.trim(), metric.label.trim()].filter(Boolean).join(" — ");
          const detail = metric.detail.trim() ? ` (${metric.detail.trim()})` : "";
          if (head) paragraphs.push({ text: `${head}${detail}`, style: "bullet" });
        }
        break;
      case "experience":
        for (const exp of visibleExperience(data)) {
          const dates = dateRange(exp.startDate, exp.endDate, exp.current);
          const company = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(", ");
          paragraphs.push({ text: [exp.role.trim() || "Untitled role", company].filter(Boolean).join(" — "), style: "subheading" });
          if (dates) paragraphs.push({ text: dates, style: "meta" });
          for (const bullet of exp.bullets) {
            if (bullet.text.trim()) paragraphs.push({ text: bullet.text.trim(), style: "bullet" });
          }
        }
        break;
      case "projects":
        for (const project of data.projects) {
          const title = [project.name.trim() || "Untitled project", project.stack.trim()].filter(Boolean).join(" · ");
          paragraphs.push({ text: title, style: "subheading" });
          if (project.link.trim()) paragraphs.push({ text: project.link.trim(), style: "meta" });
          if (project.description.trim()) paragraphs.push({ text: project.description.trim(), style: "body" });
        }
        break;
      case "education":
        for (const item of data.education) {
          const dates = dateRange(item.startDate, item.endDate, false);
          const line = [item.degree.trim() || "Untitled credential", item.school.trim(), item.location.trim()]
            .filter(Boolean)
            .join(", ");
          paragraphs.push({ text: line, style: "subheading" });
          if (dates) paragraphs.push({ text: dates, style: "meta" });
          if (item.details.trim()) paragraphs.push({ text: item.details.trim(), style: "body" });
        }
        break;
      case "skills":
        for (const group of groupSkills(data.skills)) {
          paragraphs.push({
            text: `${group.category}: ${group.items.map((skill) => skill.name).join(", ")}`,
            style: "body",
          });
        }
        break;
    }
  }
  return paragraphs;
}

/** Cover letter text (as shown in the editor) → Word paragraphs. */
export function coverLetterToDocxParagraphs(letter: string): DocxParagraph[] {
  const lines = letter.replace(/\r\n?/g, "\n").split("\n");
  const paragraphs: DocxParagraph[] = [];
  let first = true;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (first) {
      paragraphs.push({ text: line, style: "subheading" });
      first = false;
    } else {
      paragraphs.push({ text: line, style: "body" });
    }
  }
  return paragraphs;
}

export function paperSizeOf(design: Pick<DesignSettings, "paperSize">): PaperSize {
  return PAPER_OPTIONS[design.paperSize] ? design.paperSize : "a4";
}
