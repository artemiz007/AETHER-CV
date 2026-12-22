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

/** Width bounds for the editor column inside the current workspace. */
function measureBounds(): { min: number; max: number } {
  const workspace = document.querySelector<HTMLElement>(".workspace");
  const total = workspace?.getBoundingClientRect().width ?? window.innerWidth;
  const max = Math.max(
    MIN_EDITOR_WIDTH,
    Math.min(DRAG_MAX_PX, total * MAX_EDITOR_WIDTH_PCT, total - MIN_PREVIEW_WIDTH),
  );
  return { min: MIN_EDITOR_WIDTH, max: Math.round(max) };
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
 */
export function PaneResizer({
  side,
  width,
  onChange,
  onCommit,
  onReset,
}: {
  side: EditorSide;
  width: number;
  onChange: (width: number) => void;
  onCommit: (width: number) => void;
  onReset: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [maxWidth, setMaxWidth] = useState(DRAG_MAX_PX);
  const dragRef = useRef<{ pointerId: number; rect: DOMRect } | null>(null);
  const tweenRef = useRef<number | null>(null);
  const widthRef = useRef(width);
  widthRef.current = width;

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
      document.documentElement.classList.remove("is-pane-resizing");
    };
  }, [stopTween]);

  /** Eases the split to a new width (keyboard, Home/End, double-click reset) over ~0.46s. */
  const tweenTo = useCallback(
    (target: number, after?: () => void) => {
      stopTween();
      const from = widthRef.current;
      const reduced = document.documentElement.dataset.motion === "reduce";
      if (Math.abs(target - from) < 1 || reduced) {
        onChange(target);
        onCommit(target);
        after?.();
        return;
      }
      const duration = 460;
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        if (t < 1) {
          onChange(Math.round(from + (target - from) * eased));
          tweenRef.current = window.requestAnimationFrame(tick);
        } else {
          tweenRef.current = null;
          onChange(target);
          onCommit(target);
          after?.();
        }
      };
      tweenRef.current = window.requestAnimationFrame(tick);
    },
    [onChange, onCommit, stopTween],
  );

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const workspace = event.currentTarget.closest<HTMLElement>(".workspace");
    if (!workspace) return;
    stopTween();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, rect: workspace.getBoundingClientRect() };
    setMaxWidth(measureBounds().max);
    setDragging(true);
    document.documentElement.classList.add("is-pane-resizing");
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const raw = side === "left" ? event.clientX - drag.rect.left : drag.rect.right - event.clientX;
    onChange(clampToWorkspace(raw));
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
    document.documentElement.classList.remove("is-pane-resizing");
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
