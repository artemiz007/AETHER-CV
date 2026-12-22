"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Command, CornerDownLeft, Search } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

export interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

/** Command palette (Ctrl/⌘ + K): search every layout, theme, tab, and export action. */
export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return actions.slice(0, 40);
    const terms = needle.split(/\s+/);
    return actions
      .filter((action) => {
        const haystack = `${action.group} ${action.label} ${action.hint ?? ""}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, 40);
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>("[data-active='true']");
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results.length]);

  const runAction = (action: PaletteAction | undefined) => {
    if (!action) return;
    onClose();
    // Let the dialog close first so actions that open another dialog (shortcuts) work cleanly.
    window.setTimeout(() => action.run(), 0);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (results.length ? (index - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      runAction(results[activeIndex] ?? results[0]);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Command palette"
      eyebrow="Ctrl / ⌘ + K"
      description="Jump to a tab, layout, paper theme, or action. Type to filter, ↑ ↓ to move, Enter to run."
      size="md"
      closeLabel="Close command palette"
    >
      <div className="palette">
        <label className="palette-search">
          <Search size={15} aria-hidden="true" />
          <span className="visually-hidden">Search commands</span>
          <input
            data-autofocus
            type="text"
            className="palette-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search commands: layout, theme, export, fit page…"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-results"
            aria-activedescendant={results[activeIndex] ? `palette-${results[activeIndex].id}` : undefined}
          />
        </label>

        <div ref={listRef} id="palette-results" className="palette-list" role="listbox" aria-label="Commands">
          {results.length === 0 ? (
            <p className="palette-empty">No command matches “{query.trim()}”. Try “layout”, “theme”, “fit”, or “export”.</p>
          ) : (
            results.map((action, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={action.id}
                  id={`palette-${action.id}`}
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-active={active ? "true" : undefined}
                  className={cn("palette-item", active && "is-active")}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runAction(action)}
                >
                  <span className="palette-group">{action.group}</span>
                  <span className="palette-label">{action.label}</span>
                  {action.hint ? <span className="palette-hint">{action.hint}</span> : null}
                  {active ? <CornerDownLeft size={13} aria-hidden="true" className="palette-enter" /> : null}
                </button>
              );
            })
          )}
        </div>
        <p className="palette-foot">
          <Command size={12} aria-hidden="true" />
          All commands run in this browser. Nothing leaves your device.
        </p>
      </div>
    </Modal>
  );
}

export interface ShortcutGroup {
  title: string;
  items: Array<{ keys: string; label: string }>;
}

/** Keyboard shortcut list shown by the palette or the "?" key. */
export function ShortcutsDialog({
  open,
  onClose,
  groups,
}: {
  open: boolean;
  onClose: () => void;
  groups: ShortcutGroup[];
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      eyebrow="Studio shortcuts"
      description="Shortcuts are off while you type in a field. On macOS use ⌘ where Ctrl is shown."
      size="md"
      closeLabel="Close keyboard shortcuts"
    >
      <div className="shortcut-grid">
        {groups.map((group) => (
          <section key={group.title} className="shortcut-group" aria-label={group.title}>
            <h3 className="shortcut-title">{group.title}</h3>
            <dl className="shortcut-list">
              {group.items.map((item) => (
                <div className="shortcut-row" key={`${group.title}-${item.keys}-${item.label}`}>
                  <dt>
                    <kbd className="shortcut-kbd">{item.keys}</kbd>
                  </dt>
                  <dd>{item.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
