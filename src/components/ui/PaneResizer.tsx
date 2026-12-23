"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  DEFAULT_EDITOR_WIDTH,
  MAX_EDITOR_WIDTH_PCT,
  MIN_EDITOR_WIDTH,
  type EditorSide,
} from "@/lib/layoutPrefs";
import { cn } from "@/lib/utils";

const KEY_STEP = 24;
const MIN_PREVIEW_WIDTH = 320;
const DRAG_MAX_PX = 1600;

/** Width bounds for the editor column inside a workspace of `total` px. */
function boundsFor(total: number): { min: number; max: number } {
  const max = Math.max(
    MIN_EDITOR_WIDTH,
    Math.min(DRAG_MAX_PX, total * MAX_EDITOR_WIDTH_PCT, total - MIN_PREVIEW_WIDTH),
  );
  return { min: MIN_EDITOR_WIDTH, max: Math.round(max) };
}

/** Width bounds for the editor column inside the current workspace. */
function measureBounds(): { min: number; max: number } {
  const workspace = document.querySelector<HTMLElement>(".workspace");
  const total = workspace?.getBoundingClientRect().width ?? window.innerWidth;
  return boundsFor(total);
}

/**
 * PaneResizer — the vertical handle on the inner edge of the editor pane
 * (right edge when the editor is on the left, left edge when mirrored) that
 * resizes the editor column and the live preview together.
 *
 * Drag with a pointer, or focus it and use ←/→ (24 px steps) / Home / End.
 * Double-click resets the split to the default width. Below 1024px the
 * workspace is single-pane and globals.css hides the handle. The width is
 * owned by ResumeStudio and persisted in layoutPrefs; CSS caps the grid track
 * at 62% so the preview always keeps room.
 *
 * Smoothness: every width change writes the `--editor-width` CSS variable on
 * `.app-shell` directly (one rAF-coalesced write per frame) instead of going
 * through React state. Set `html.is-pane-resizing` while the handle moves so
 * the workspace switches to the faster no-transition rules. React state and
 * storage are updated once, when the gesture ends.
 */
export function PaneResizer({
  side,
  width,
  onCommit,
  onReset,
}: {
  side: EditorSide;
  width: number;
  onCommit: (width: number) => void;
  onReset: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [maxWidth, setMaxWidth] = useState(DRAG_MAX_PX);
  const dragRef = useRef<{
    pointerId: number;
    rect: DOMRect;
    bounds: { min: number; max: number };
  } | null>(null);
  const tweenRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<number | null>(null);
  const widthRef = useRef(width);
  // Do not overwrite the live width while a drag is in progress (the parent state is stale then).
  if (!dragRef.current) widthRef.current = width;

  /** Writes a width to the shell variable, the ref and the ARIA value. */
  const applyWidth = useCallback((next: number) => {
    widthRef.current = next;
    const shell = shellRef.current ?? document.querySelector<HTMLElement>(".app-shell");
    if (shell) {
      shellRef.current = shell;
      shell.style.setProperty("--editor-width", `${next}px`);
    }
    rootRef.current?.setAttribute("aria-valuenow", String(Math.round(next)));
  }, []);

  const cancelScheduled = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  const flushScheduled = useCallback(() => {
    rafRef.current = null;
    const next = pendingRef.current;
    pendingRef.current = null;
    if (next !== null) applyWidth(next);
  }, [applyWidth]);

  const stopTween = useCallback(() => {
    if (tweenRef.current !== null) {
      window.cancelAnimationFrame(tweenRef.current);
      tweenRef.current = null;
    }
  }, []);

  const clampToWorkspace = useCallback((raw: number) => {
    const { min, max } = measureBounds();
    setMaxWidth(max);
    return Math.round(Math.min(Math.max(raw, min), max));
  }, []);

  useEffect(() => {
    const sync = () => setMaxWidth(measureBounds().max);
    sync();
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("resize", sync);
      stopTween();
      cancelScheduled();
      document.documentElement.classList.remove("is-pane-resizing", "is-pane-tweening");
    };
  }, [stopTween, cancelScheduled]);

  /** Eases the split to a new width (keyboard, Home/End, double-click reset) over ~0.46s. */
  const tweenTo = useCallback(
    (target: number, after?: () => void) => {
      stopTween();
      const from = widthRef.current;
      const reduced = document.documentElement.dataset.motion === "reduce";
      if (Math.abs(target - from) < 1 || reduced) {
        applyWidth(target);
        window.dispatchEvent(new Event("aether-pane-resize-end"));
        onCommit(target);
        after?.();
        return;
      }
      const duration = 460;
      const start = performance.now();
      document.documentElement.classList.add("is-pane-tweening");
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        if (t < 1) {
          applyWidth(Math.round(from + (target - from) * eased));
          tweenRef.current = window.requestAnimationFrame(tick);
        } else {
          tweenRef.current = null;
          applyWidth(target);
          document.documentElement.classList.remove("is-pane-tweening");
          window.dispatchEvent(new Event("aether-pane-resize-end"));
          onCommit(target);
          after?.();
        }
      };
      tweenRef.current = window.requestAnimationFrame(tick);
    },
    [applyWidth, onCommit, stopTween],
  );

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const workspace = event.currentTarget.closest<HTMLElement>(".workspace");
    if (!workspace) return;
    stopTween();
    cancelScheduled();
    document.documentElement.classList.remove("is-pane-tweening");
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = workspace.getBoundingClientRect();
    const bounds = boundsFor(rect.width);
    shellRef.current = event.currentTarget.closest<HTMLElement>(".app-shell");
    dragRef.current = { pointerId: event.pointerId, rect, bounds };
    setMaxWidth(bounds.max);
    setDragging(true);
    document.documentElement.classList.add("is-pane-resizing");
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const raw = side === "left" ? event.clientX - drag.rect.left : drag.rect.right - event.clientX;
    const next = Math.round(Math.min(Math.max(raw, drag.bounds.min), drag.bounds.max));
    // Coalesce moves into one CSS variable write per animation frame.
    pendingRef.current = next;
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(flushScheduled);
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    cancelScheduled();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
    document.documentElement.classList.remove("is-pane-resizing");
    window.dispatchEvent(new Event("aether-pane-resize-end"));
    onCommit(widthRef.current);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Moving the divider left shrinks a left-hand editor and grows a right-hand one.
    const towardLeft = side === "left" ? -1 : 1;
    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        tweenTo(clampToWorkspace(widthRef.current + towardLeft * KEY_STEP));
        break;
      case "ArrowRight":
        event.preventDefault();
        tweenTo(clampToWorkspace(widthRef.current - towardLeft * KEY_STEP));
        break;
      case "Home":
        event.preventDefault();
        tweenTo(clampToWorkspace(measureBounds().min));
        break;
      case "End":
        event.preventDefault();
        tweenTo(clampToWorkspace(measureBounds().max));
        break;
      default:
        break;
    }
  };

  return (
    <div
      ref={rootRef}
      className={cn("pane-resizer", dragging && "is-dragging")}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the editor and preview panes"
      aria-valuemin={MIN_EDITOR_WIDTH}
      aria-valuemax={maxWidth}
      aria-valuenow={Math.round(width)}
      tabIndex={0}
      title="Drag to resize · Double-click to reset"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={() => tweenTo(DEFAULT_EDITOR_WIDTH, onReset)}
      onKeyDown={handleKeyDown}
      onFocus={() => setMaxWidth(measureBounds().max)}
    >
      <span className="pane-resizer-grip" aria-hidden="true" />
    </div>
  );
}
