/**
 * Client-side text extraction for imported resume files.
 * Everything here runs in the browser: PDFs are read with pdf.js and Word
 * documents with mammoth's browser build. No file ever leaves the device.
 */

export type ImportFileKind = "json" | "pdf" | "docx" | "doc" | "text" | "unknown";

export class FileExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileExtractionError";
  }
}

/** Identifies the file type from its extension, falling back to the MIME type. */
export function detectImportKind(file: { name: string; type: string }): ImportFileKind {
  const name = file.name.toLowerCase();
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";
  if (ext === "json") return "json";
  if (ext === "pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (ext === "doc") return "doc";
  if (ext === "txt" || ext === "md" || ext === "text" || ext === "rtf") return "text";

  const mime = file.type.toLowerCase();
  if (mime.includes("json")) return "json";
  if (mime.includes("pdf")) return "pdf";
  if (mime.includes("officedocument.wordprocessingml")) return "docx";
  if (mime === "application/msword") return "doc";
  if (mime.startsWith("text/")) return "text";
  return "unknown";
}

/* ------------------------------ PDF ------------------------------ */

interface PdfPiece {
  str: string;
  x: number;
  y: number;
  width: number;
  size: number;
}

interface PdfTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

/** Groups glyph runs on the same baseline into words and lines. */
function piecesToLines(pieces: PdfPiece[]): string {
  const sorted = [...pieces].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: PdfPiece[][] = [];

  for (const piece of sorted) {
    const tolerance = Math.max(2, piece.size * 0.38);
    const current = lines[lines.length - 1];
    if (current && Math.abs(current[0].y - piece.y) <= tolerance) {
      current.push(piece);
    } else {
      lines.push([piece]);
    }
  }

  const out: string[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
    let text = "";
    let end = -Infinity;
    let size = 10;
    for (const piece of line) {
      const gap = piece.x - end;
      const needsSpace =
        text.length > 0 &&
        gap > Math.max(1.2, size * 0.16) &&
        !/\s$/.test(text) &&
        !/^\s/.test(piece.str);
      text += `${needsSpace ? " " : ""}${piece.str}`;
      end = Math.max(end, piece.x + piece.width);
      size = piece.size || size;
    }
    const clean = text.replace(/\s+/g, " ").trim();
    if (clean) out.push(clean);
  }
  return out.join("\n");
}

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
      }
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  let pdfjs: Awaited<ReturnType<typeof loadPdfjs>>;
  try {
    pdfjs = await loadPdfjs();
  } catch {
    throw new FileExtractionError(
      "The PDF reader could not be loaded. Check your connection and reload the page, then try again.",
    );
  }

  let doc: Awaited<ReturnType<typeof pdfjs.getDocument>["promise"]>;
  try {
    doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const detail = error instanceof Error ? error.message : "";
    if (name === "PasswordException" || /password/i.test(detail)) {
      throw new FileExtractionError(
        "This PDF is password-protected. Remove the password (or export it again without one) and re-import it.",
      );
    }
    if (name === "InvalidPDFException" || /invalid pdf/i.test(detail)) {
      throw new FileExtractionError(
        "This file isn't a readable PDF — it may be damaged or not actually a PDF. Open it in a PDF viewer to confirm, or export it again.",
      );
    }
    throw new FileExtractionError(
      `This PDF could not be read${detail ? ` (${detail.slice(0, 100)})` : ""}. It may be damaged; try exporting it again.`,
    );
  }

  try {
    const pageTexts: string[] = [];
    let glyphCount = 0;
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const pieces: PdfPiece[] = [];
      for (const raw of content.items as PdfTextItem[]) {
        const str = typeof raw.str === "string" ? raw.str : "";
        if (!str.trim()) continue;
        const t = raw.transform ?? [1, 0, 0, 1, 0, 0];
        const size = Math.hypot(t[2], t[3]) || Math.abs(t[3]) || 10;
        pieces.push({
          str,
          x: t[4] ?? 0,
          y: t[5] ?? 0,
          width: typeof raw.width === "number" ? raw.width : 0,
          size,
        });
        glyphCount += str.trim().length;
      }
      const text = piecesToLines(pieces);
      if (text) pageTexts.push(text);
      page.cleanup();
    }

    if (glyphCount < 30 || pageTexts.length === 0) {
      throw new FileExtractionError(
        "No selectable text was found in this PDF. It is probably a scanned image or an exported picture. Use the original document (or run OCR on the scan), then import the text-based PDF or a .docx file.",
      );
    }
    return pageTexts.join("\n");
  } catch (error) {
    if (error instanceof FileExtractionError) throw error;
    throw new FileExtractionError(
      "Text could not be extracted from this PDF. Try exporting it again from the original app, or save it as a .docx and import that.",
    );
  } finally {
    try {
      await doc.destroy();
    } catch {
      /* already destroyed */
    }
  }
}

/* ------------------------------ Word .docx ------------------------------ */

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "SECTION",
  "ARTICLE",
  "HEADER",
  "FOOTER",
  "BLOCKQUOTE",
  "TABLE",
  "TR",
  "TD",
  "TH",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "UL",
  "OL",
  "DL",
  "DT",
  "DD",
  "PRE",
  "FIGURE",
  "FIGCAPTION",
]);

/** Converts mammoth's HTML into plain lines, keeping list items marked with a bullet. */
function htmlToLines(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const lines: string[] = [];
  let current = "";

  const flush = () => {
    const text = current.replace(/\s+/g, " ").trim();
    if (text && !/^[•\-–—|]+$/.test(text)) lines.push(text);
    current = "";
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      current += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    const tag = element.tagName.toUpperCase();
    if (tag === "BR") {
      flush();
      return;
    }
    if (tag === "LI") {
      flush();
      const parent = element.parentElement;
      const ordered = parent?.tagName.toUpperCase() === "OL";
      let marker = "• ";
      if (ordered && parent) {
        const index = Array.from(parent.children)
          .filter((child) => child.tagName.toUpperCase() === "LI")
          .indexOf(element) + 1;
        marker = `${index}. `;
      }
      // Word wraps list text in <p> or <div> inside <li>; take the whole item as one line so the marker survives.
      const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text) lines.push(`${marker}${text}`);
      return;
    }
    if (tag === "SCRIPT" || tag === "STYLE") return;
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) flush();
    for (const child of Array.from(element.childNodes)) walk(child);
    if (isBlock) flush();
  };

  if (parsed.body) {
    for (const child of Array.from(parsed.body.childNodes)) walk(child);
  }
  flush();
  return lines.join("\n");
}

type MammothModule = typeof import("mammoth/mammoth.browser.min.js");

export async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  let mammoth: MammothModule;
  try {
    const loaded = (await import("mammoth/mammoth.browser.min.js")) as MammothModule & {
      default?: MammothModule;
    };
    // The browser build is a UMD bundle: depending on the bundler its exports sit on the namespace or on `default`.
    const candidate = typeof loaded.convertToHtml === "function" ? loaded : loaded.default;
    if (!candidate || typeof candidate.convertToHtml !== "function") {
      throw new Error("Word reader exports unavailable");
    }
    mammoth = candidate;
  } catch {
    throw new FileExtractionError(
      "The Word reader could not be loaded. Check your connection and reload the page, then try again.",
    );
  }

  try {
    if (typeof DOMParser !== "undefined") {
      const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const text = htmlToLines(result.value ?? "");
      const meaningful = text.replace(/[•\s]/g, "").length;
      if (meaningful >= 20) return text;
    }
    const raw = await mammoth.extractRawText({ arrayBuffer: buffer });
    if ((raw.value ?? "").trim().length >= 20) return raw.value;
    throw new FileExtractionError(
      "No text was found in this Word document. It may contain only images. Make sure the text is selectable in Word, then save and import again.",
    );
  } catch (error) {
    if (error instanceof FileExtractionError) throw error;
    const detail = error instanceof Error ? error.message : "";
    throw new FileExtractionError(
      `This Word file could not be read${detail ? ` (${detail.slice(0, 100)})` : ""}. Make sure it is a .docx document — if it is an older .doc or another format, open it in Word and use Save As → .docx.`,
    );
  }
}

/* ------------------------------ Dispatch ------------------------------ */

export async function extractTextFromFile(
  file: File,
  kind: Exclude<ImportFileKind, "json" | "doc" | "unknown">,
): Promise<string> {
  if (kind === "text") {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    if (text.trim().length < 20) {
      throw new FileExtractionError(
        "This text file is empty or nearly empty, so there's nothing to import.",
      );
    }
    return text;
  }
  const buffer = await file.arrayBuffer();
  if (kind === "pdf") return extractPdfText(buffer);
  return extractDocxText(buffer);
}
