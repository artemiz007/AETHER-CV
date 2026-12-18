"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Crop, RotateCcw, RotateCw, Trash2, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  DEFAULT_PHOTO_TRANSFORM,
  PHOTO_ZOOM,
  clampPhotoTransform,
  cropPhotoToDataUrl,
  drawPhoto,
  rotatePhotoTransform,
  type PhotoSource,
  type PhotoTransform,
} from "@/lib/photo";
import { cn } from "@/lib/utils";
import type { PhotoShape, PhotoSize } from "@/types/resume";

const PREVIEW_PX = 512;
const ZOOM_NUDGE = 0.1;

/**
 * Basic profile-photo editor: drag to pan, zoom, quarter-turn rotation, with a
 * live square preview in the shape the resume will use. Applying renders the
 * crop to a small JPEG data URL; nothing leaves the browser.
 */
export function PhotoEditorModal({
  open,
  source,
  hasExisting,
  shape,
  size,
  onClose,
  onApply,
  onRemove,
}: {
  open: boolean;
  source: PhotoSource | null;
  hasExisting: boolean;
  shape: PhotoShape;
  size: PhotoSize;
  onClose: () => void;
  onApply: (dataUrl: string) => void;
  onRemove: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(
    null,
  );
  const [transform, setTransform] = useState<PhotoTransform>(DEFAULT_PHOTO_TRANSFORM);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  // Every time the dialog opens with a new image, start from a centered, full-frame crop.
  useEffect(() => {
    if (!open) return;
    setTransform(DEFAULT_PHOTO_TRANSFORM);
    setError("");
    setDragging(false);
    dragRef.current = null;
  }, [open, source]);

  // Repaint the live preview whenever the crop changes.
  useEffect(() => {
    if (!open || !source) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawPhoto(ctx, source, transform, PREVIEW_PX);
  }, [open, source, transform]);

  const update = useCallback(
    (next: PhotoTransform) => {
      setTransform(source ? clampPhotoTransform(source, next) : next);
      setError("");
    },
    [source],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!source || event.button > 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: transform.offsetX,
      offsetY: transform.offsetY,
    };
    setDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !source || drag.pointerId !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    update({
      ...transform,
      offsetX: drag.offsetX + (event.clientX - drag.x) / rect.width,
      offsetY: drag.offsetY + (event.clientY - drag.y) / rect.height,
    });
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag && event.currentTarget.hasPointerCapture(drag.pointerId)) {
      event.currentTarget.releasePointerCapture(drag.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const handleApply = () => {
    if (!source) return;
    try {
      const dataUrl = cropPhotoToDataUrl(source, transform);
      onApply(dataUrl);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The photo could not be processed. Try another image.");
    }
  };

  const zoomPercent = Math.round(transform.zoom * 100);
  const sizeLabel = size === "sm" ? "Small" : size === "lg" ? "Large" : "Medium";

  return (
    <Modal
      open={open && source !== null}
      onClose={onClose}
      eyebrow="Identity · Photo"
      title="Edit profile photo"
      description="Drag to reposition, zoom in, or rotate. The square crop is stored only in this browser."
      size="lg"
      closeLabel="Close photo editor"
      footer={
        <>
          {hasExisting ? (
            <button
              type="button"
              className="btn btn-ghost photo-remove-btn"
              onClick={() => {
                onRemove();
                onClose();
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              Remove photo
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleApply} disabled={!source}>
            <Crop size={14} aria-hidden="true" />
            Apply crop
          </button>
        </>
      }
    >
      <div className="photo-editor">
        <div className="photo-editor-stage-col">
          <div
            className={cn(
              "photo-stage",
              `photo-stage-${shape}`,
              `photo-stage-${size}`,
              dragging && "is-dragging",
            )}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="application"
            aria-label="Crop area. Drag to reposition the photo."
          >
            <canvas ref={canvasRef} width={PREVIEW_PX} height={PREVIEW_PX} className="photo-stage-canvas" />
            <span className="photo-stage-grid" aria-hidden="true" />
          </div>
          <p className="photo-editor-caption">
            Preview · {shape === "circle" ? "Circle" : shape === "rounded" ? "Rounded" : "Square"} · {sizeLabel} on
            the resume
          </p>
        </div>

        <div className="photo-editor-controls">
          <div className="photo-control-block">
            <div className="photo-control-head">
              <label className="group-label" htmlFor="photo-zoom">
                Zoom
              </label>
              <output className="photo-control-value" htmlFor="photo-zoom">
                {zoomPercent}%
              </output>
            </div>
            <div className="photo-zoom-row">
              <button
                type="button"
                className="type-step"
                aria-label="Zoom out"
                onClick={() => update({ ...transform, zoom: transform.zoom - ZOOM_NUDGE })}
                disabled={transform.zoom <= PHOTO_ZOOM.min + 0.0001}
              >
                <ZoomOut size={14} aria-hidden="true" />
              </button>
              <input
                id="photo-zoom"
                className="type-range"
                type="range"
                min={PHOTO_ZOOM.min}
                max={PHOTO_ZOOM.max}
                step={PHOTO_ZOOM.step}
                value={transform.zoom}
                onChange={(event) => update({ ...transform, zoom: Number(event.target.value) })}
                aria-valuetext={`${zoomPercent}%`}
              />
              <button
                type="button"
                className="type-step"
                aria-label="Zoom in"
                onClick={() => update({ ...transform, zoom: transform.zoom + ZOOM_NUDGE })}
                disabled={transform.zoom >= PHOTO_ZOOM.max - 0.0001}
              >
                <ZoomIn size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="photo-control-block">
            <span className="group-label">Rotate</span>
            <div className="photo-rotate-row">
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => update(rotatePhotoTransform(transform, -1))}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Left 90°
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => update(rotatePhotoTransform(transform, 1))}
              >
                <RotateCw size={14} aria-hidden="true" />
                Right 90°
              </button>
            </div>
          </div>

          <div className="photo-control-block">
            <span className="group-label">Position</span>
            <p className="photo-control-hint">
              Drag the photo to move it inside the square. Panning stops at the image edges so no blank corners
              appear.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-subtle"
              onClick={() => update(DEFAULT_PHOTO_TRANSFORM)}
            >
              <Undo2 size={14} aria-hidden="true" />
              Reset crop
            </button>
          </div>

          <div className="photo-transform-readout" aria-live="polite">
            <span>Zoom {zoomPercent}%</span>
            <span>Rotation {transform.rotation}°</span>
            <span>Export 512 px JPEG</span>
          </div>

          {error ? (
            <p className="photo-editor-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
