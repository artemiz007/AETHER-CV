/**
 * Read-only share links. The whole resume snapshot is packed into the URL hash
 * (#r=...), so the link works without a server and the data never leaves the
 * person who opens it. Large photos are dropped from the link to keep it short.
 */
import { parseSnapshot } from "./validation";
import type { ResumeSnapshot } from "@/types/resume";

export const SHARE_HASH_PREFIX = "#r=";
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

/** Packs a snapshot into a URL-safe string. Drops an oversized photo. */
export function encodeShareSnapshot(snapshot: ResumeSnapshot): EncodedShare {
  let working = snapshot;
  let photoDropped = false;
  const photo = snapshot.data.profile.photo;
  if (photo && photo.length > MAX_SHARE_PHOTO_CHARS) {
    photoDropped = true;
    working = {
      ...snapshot,
      data: { ...snapshot.data, profile: { ...snapshot.data.profile, photo: "" } },
    };
  }
  const json = JSON.stringify({ v: 1, snapshot: working });
  const encoded = bytesToBase64Url(new TextEncoder().encode(json));
  return { encoded, photoDropped };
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
  return { url: `${clean}${SHARE_HASH_PREFIX}${encoded}`, photoDropped, tooLarge };
}

/** Reads a shared snapshot from a location hash. Returns null when absent or invalid. */
export function decodeShareSnapshot(hash: string): ResumeSnapshot | null {
  if (!hash || !hash.startsWith(SHARE_HASH_PREFIX)) return null;
  const encoded = hash.slice(SHARE_HASH_PREFIX.length);
  if (!encoded || encoded.length > MAX_SHARE_ENCODED_CHARS) return null;
  try {
    const bytes = base64UrlToBytes(encoded);
    const text = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text) as { v?: unknown; snapshot?: unknown };
    if (!parsed || parsed.v !== 1 || !parsed.snapshot) return null;
    return parseSnapshot(parsed.snapshot);
  } catch {
    return null;
  }
}
