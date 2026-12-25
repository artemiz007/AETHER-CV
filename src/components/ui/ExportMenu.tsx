"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileJson,
  FileText,
  FileType2,
  Globe,
  Printer,
} from "lucide-react";
import {
  exportDocxResume,
  exportHtmlResume,
  exportJsonBackup,
  exportMarkdownResume,
  exportTextResume,
} from "@/lib/exportResume";
import { DETENTS, SPRINGS } from "@/lib/motion/motion-tokens";
import type { ToastTone } from "@/types/resume";

type ExportKind = "pdf" | "docx" | "json" | "md" | "txt" | "html";

const EXPORT_ITEMS: Array<{
  kind: ExportKind;
  ext: string;
  label: string;
  hint: string;
  icon: typeof FileText;
}> = [
  { kind: "pdf", ext: ".pdf", label: "PDF", hint: "Print / Save as PDF", icon: Printer },
  { kind: "docx", ext: ".docx", label: "Word", hint: "Editable Word document", icon: FileText },
  { kind: "html", ext: ".html", label: "HTML", hint: "Standalone ATS-safe page", icon: Globe },
  { kind: "md", ext: ".md", label: "Markdown", hint: "Plain Markdown text", icon: FileCode2 },
  { kind: "txt", ext: ".txt", label: "Plain text", hint: "For online application forms", icon: FileType2 },
  { kind: "json", ext: ".json", label: "JSON backup", hint: "Resume, layout and target job", icon: FileJson },
];

/**
 * The one primary Export action: a single dropdown for .pdf, .docx, .json,
 * .md, .txt and .html. Other bars no longer repeat export/print/download buttons.
 */
export function ExportMenu({
  onPrint,
  onNotify,
  onOpen,
}: {
  onPrint: () => void;
  onNotify: (message: string, tone?: ToastTone) => void;
  /** Called when the dropdown opens, so a host overlay such as the tour can step aside. */
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    const frame = window.requestAnimationFrame(() => itemRefs.current[0]?.focus({ preventScroll: true }));
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const run = (kind: ExportKind) => {
    close(true);
    switch (kind) {
      case "pdf":
        onPrint();
        return;
      case "docx": {
        const filename = exportDocxResume();
        onNotify(`Word document downloaded (${filename}).`, "success");
        return;
      }
      case "html": {
        const filename = exportHtmlResume();
        onNotify(`HTML resume downloaded (${filename}).`, "success");
        return;
      }
      case "md": {
        const filename = exportMarkdownResume();
        onNotify(`Markdown resume downloaded (${filename}).`, "success");
        return;
      }
      case "txt": {
        const filename = exportTextResume();
        onNotify(`Plain-text resume downloaded (${filename}).`, "success");
        return;
      }
      case "json": {
        exportJsonBackup();
        onNotify("Resume exported as a JSON backup.", "success");
        return;
      }
    }
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => item !== null);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1 + items.length) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      close();
    }
  };

  return (
    <div className="export-menu" ref={wrapRef}>
      <motion.button
        ref={triggerRef}
        type="button"
        className="btn btn-primary top-export-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="top-export-menu"
        aria-label="Export resume"
        title="Export: PDF, Word, HTML, Markdown, text or JSON backup"
        onClick={() => {
          if (!open) onOpen?.();
          setOpen((value) => !value);
        }}
        whileTap={DETENTS.press}
        transition={SPRINGS.detent}
      >
        <Download size={15} aria-hidden="true" />
        <span className="top-export-label">Export</span>
        <ChevronDown size={13} className={open ? "export-chevron is-open" : "export-chevron"} aria-hidden="true" />
      </motion.button>

      {open ? (
        <motion.div
          id="top-export-menu"
          className="export-menu-list"
          role="menu"
          aria-label="Export formats"
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          onKeyDown={onMenuKeyDown}
        >
          {EXPORT_ITEMS.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.kind}
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                role="menuitem"
                className="export-menu-item"
                onClick={() => run(item.kind)}
              >
                <span className="export-menu-icon" aria-hidden="true">
                  <Icon size={15} />
                </span>
                <span className="export-menu-copy">
                  <span className="export-menu-label">
                    {item.label} <code>{item.ext}</code>
                  </span>
                  <span className="export-menu-hint">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </motion.div>
      ) : null}
    </div>
  );
}
