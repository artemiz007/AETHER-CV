/**
 * Profile photo helpers. Everything runs in the browser: an uploaded image is
 * decoded, capped in resolution, cropped square (zoom / pan / 90° rotation) on
 * an offscreen canvas and stored as a small JPEG data URL. Nothing is uploaded
 * anywhere.
 */
import { PHOTO_DATA_URL_MAX } from "./design";
import { clamp } from "./utils";

export const PHOTO_ACCEPT = "image/png,image/jpeg,image/webp";
/** Largest source file accepted from the file picker. */
export const PHOTO_INPUT_MAX_BYTES = 16 * 1024 * 1024;
/** Square size (px) of the stored portrait. */
export const PHOTO_OUTPUT_SIZE = 512;
/** Longest decoded edge kept in memory while editing. */
const WORKING_MAX_EDGE = 1600;
const MAX_ROTATION_ZOOM = 3;
const EXPORT_SIZES = [PHOTO_OUTPUT_SIZE, 448, 384, 320] as const;
const EXPORT_QUALITIES = [0.86, 0.8, 0.74] as const;

export const PHOTO_ZOOM = { min: 1, max: MAX_ROTATION_ZOOM, step: 0.01 } as const;

export interface PhotoSource {
  /** Decoded, size-capped pixels ready for canvas drawing. */
  image: HTMLCanvasElement;
  name: string;
  width: number;
  height: number;
}

export interface PhotoTransform {
  /** 1 = the photo just covers the square; up to 3 zooms in. */
  zoom: number;
  /** Pan offsets as a fraction of the square's edge. */
  offsetX: number;
  offsetY: number;
  /** Clockwise degrees: 0, 90, 180 or 270. */
  rotation: number;
}

export const DEFAULT_PHOTO_TRANSFORM: PhotoTransform = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
};

function normalizeRotation(value: number): number {
  const snapped = Math.round(value / 90) * 90;
  return ((snapped % 360) + 360) % 360;
}

/** Layout of the drawn image inside the square for a given transform. */
function geometry(source: Pick<PhotoSource, "width" | "height">, transform: PhotoTransform, size: number) {
  const zoom = clamp(transform.zoom, PHOTO_ZOOM.min, PHOTO_ZOOM.max);
  const rotation = normalizeRotation(transform.rotation);
  const swap = rotation === 90 || rotation === 270;
  const fitWidth = swap ? source.height : source.width;
  const fitHeight = swap ? source.width : source.height;
  const base = Math.max(size / fitWidth, size / fitHeight);
  const drawWidth = source.width * base * zoom;
  const drawHeight = source.height * base * zoom;
  // Half-extents of the rotated image measured along the screen axes.
  const halfX = (swap ? drawHeight : drawWidth) / 2;
  const halfY = (swap ? drawWidth : drawHeight) / 2;
  return {
    zoom,
    rotation,
    drawWidth,
    drawHeight,
    limitX: Math.max(0, (halfX - size / 2) / size),
    limitY: Math.max(0, (halfY - size / 2) / size),
  };
}

/**
 * Keeps zoom and rotation in range and clamps the pan so the square is always
 * fully covered by the photo (no blank corners).
 */
export function clampPhotoTransform(
  source: Pick<PhotoSource, "width" | "height">,
  transform: PhotoTransform,
): PhotoTransform {
  const geo = geometry(source, transform, PHOTO_OUTPUT_SIZE);
  return {
    zoom: geo.zoom,
    rotation: geo.rotation,
    offsetX: clamp(Number.isFinite(transform.offsetX) ? transform.offsetX : 0, -geo.limitX, geo.limitX),
    offsetY: clamp(Number.isFinite(transform.offsetY) ? transform.offsetY : 0, -geo.limitY, geo.limitY),
  };
}

/** Quarter-turn rotation; pan resets because the cover-fit limits change. */
export function rotatePhotoTransform(transform: PhotoTransform, direction: 1 | -1): PhotoTransform {
  return {
    zoom: transform.zoom,
    offsetX: 0,
    offsetY: 0,
    rotation: normalizeRotation(transform.rotation + direction * 90),
  };
}

/** Draws the cropped square into `ctx` at `size` × `size` pixels. */
export function drawPhoto(
  ctx: CanvasRenderingContext2D,
  source: PhotoSource,
  transform: PhotoTransform,
  size: number,
): PhotoTransform {
  const safe = clampPhotoTransform(source, transform);
  const geo = geometry(source, safe, size);
  ctx.save();
  // JPEG has no alpha channel, so transparent PNG/WebP areas land on white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2 + safe.offsetX * size, size / 2 + safe.offsetY * size);
  ctx.rotate((geo.rotation * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source.image, -geo.drawWidth / 2, -geo.drawHeight / 2, geo.drawWidth, geo.drawHeight);
  ctx.restore();
  return safe;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("This image could not be decoded. Try a different JPG, PNG, or WebP file."));
    image.src = src;
  });
}

/** Decodes an image URL/data URL and copies it into a size-capped canvas. */
export async function preparePhotoSource(src: string, name: string): Promise<PhotoSource> {
  const image = await loadImageElement(src);
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  if (naturalWidth < 16 || naturalHeight < 16) {
    throw new Error("That image is too small to use as a profile photo.");
  }
  const scale = Math.min(1, WORKING_MAX_EDGE / Math.max(naturalWidth, naturalHeight));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot process images for a profile photo.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  return { image: canvas, name, width, height };
}

/** Validates a picked file and decodes it for the crop editor. */
export async function readPhotoFile(file: File): Promise<PhotoSource> {
  const type = (file.type || "").toLowerCase();
  if (!/^image\/(png|jpe?g|webp)$/.test(type)) {
    throw new Error("Unsupported file type. Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > PHOTO_INPUT_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `That image is ${mb} MB. Choose one under ${Math.round(PHOTO_INPUT_MAX_BYTES / (1024 * 1024))} MB — it is cropped to a small square anyway.`,
    );
  }
  const url = URL.createObjectURL(file);
  try {
    return await preparePhotoSource(url, file.name);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Re-opens an already stored portrait (a data URL) for re-cropping. */
export async function readPhotoDataUrl(dataUrl: string): Promise<PhotoSource> {
  return preparePhotoSource(dataUrl, "Saved photo");
}

/**
 * Renders the cropped square to a JPEG data URL, stepping the export size and
 * quality down until it fits under PHOTO_DATA_URL_MAX.
 */
export function cropPhotoToDataUrl(
  source: PhotoSource,
  transform: PhotoTransform,
  target = PHOTO_OUTPUT_SIZE,
): string {
  const sizes = [target, ...EXPORT_SIZES.filter((size) => size < target)];
  let canvas: HTMLCanvasElement | null = null;
  for (const size of sizes) {
    if (!canvas) {
      canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser cannot process images for a profile photo.");
    }
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot process images for a profile photo.");
    drawPhoto(ctx, source, transform, size);
    for (const quality of EXPORT_QUALITIES) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= PHOTO_DATA_URL_MAX) return url;
    }
  }
  throw new Error("The photo could not be compressed under the storage limit. Try zooming in or using a simpler image.");
}

/** Decoded byte size of a base64 data URL. */
export function photoBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return 0;
  const base64 = dataUrl.slice(comma + 1).replace(/=+$/, "");
  return Math.round((base64.length * 3) / 4);
}

/** Human-readable size of the stored photo, e.g. "38 KB". */
export function formatPhotoSize(dataUrl: string): string {
  if (!dataUrl) return "";
  const bytes = photoBytes(dataUrl);
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
