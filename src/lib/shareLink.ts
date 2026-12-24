/**
 * Read-only share links. The whole resume snapshot is packed into the URL hash,
 * so the link works without a server and the data never leaves the person who
 * opens it. Canvases are compressed (zlib) to keep links short and QR-friendly:
 *   #rz=<base64url(zlib(JSON))>  current format
 *   #r=<base64url(JSON)>         older links, still accepted
 * Large photos are dropped from the link to keep it short.
 */
import { strFromU8, strToU8, unzlibSync, zlibSync } from "fflate";
import { parseSnapshot } from "./validation";
import type { ResumeSnapshot } from "@/types/resume";

export const SHARE_HASH_PREFIX = "#r=";
export const SHARE_HASH_PREFIX_Z = "#rz=";
const MAX_SHARE_PHOTO_CHARS = 30_000;
const MAX_SHARE_ENCODED_CHARS = 400_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(index, index + chunk)));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export interface EncodedShare {
  encoded: string;
  photoDropped: boolean;
}

/** Removes entity `id` fields from shared resume data; ids are random and hurt compression.
 *  parseSnapshot() creates fresh ids when a shared copy is opened. */
function stripDataIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripDataIds);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (key === "id") continue;
      out[key] = stripDataIds(entry);
    }
    return out;
  }
  return value;
}

/** Packs a snapshot into a URL-safe, compressed string. Drops an oversized photo and ids. */
export function encodeShareSnapshot(snapshot: ResumeSnapshot): EncodedShare {
  const photo = snapshot.data.profile.photo;
  const photoDropped = Boolean(photo && photo.length > MAX_SHARE_PHOTO_CHARS);
  const working: ResumeSnapshot = {
    data: {
      ...snapshot.data,
      profile: { ...snapshot.data.profile, photo: photoDropped ? "" : photo },
    },
    design: snapshot.design,
    // The target job description is private job-search context; a shared CV does not need it.
    targetJD: "",
  };
  const json = JSON.stringify({
    v: 1,
    snapshot: { ...working, data: stripDataIds(working.data) },
  });
  const compressed = zlibSync(strToU8(json), { level: 9 });
  return { encoded: bytesToBase64Url(compressed), photoDropped };
}

export interface ShareLinkResult {
  url: string;
  photoDropped: boolean;
  tooLarge: boolean;
}

export function buildShareUrl(snapshot: ResumeSnapshot, baseUrl: string): ShareLinkResult {
  const { encoded, photoDropped } = encodeShareSnapshot(snapshot);
  const tooLarge = encoded.length > MAX_SHARE_ENCODED_CHARS;
  const clean = baseUrl.split("#")[0];
  return { url: `${clean}${SHARE_HASH_PREFIX_Z}${encoded}`, photoDropped, tooLarge };
}

/** Reads a shared snapshot from a location hash. Returns null when absent or invalid. */
export function decodeShareSnapshot(hash: string): ResumeSnapshot | null {
  if (!hash) return null;
  const compressed = hash.startsWith(SHARE_HASH_PREFIX_Z);
  const plain = !compressed && hash.startsWith(SHARE_HASH_PREFIX);
  if (!compressed && !plain) return null;
  const encoded = hash.slice((compressed ? SHARE_HASH_PREFIX_Z : SHARE_HASH_PREFIX).length);
  if (!encoded || encoded.length > MAX_SHARE_ENCODED_CHARS) return null;
  try {
    const bytes = base64UrlToBytes(encoded);
    const text = compressed ? strFromU8(unzlibSync(bytes)) : new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text) as { v?: unknown; snapshot?: unknown };
    if (!parsed || parsed.v !== 1 || !parsed.snapshot) return null;
    return parseSnapshot(parsed.snapshot);
  } catch {
    return null;
  }
}
