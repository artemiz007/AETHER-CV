"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, Pencil, Trash2, UserRound } from "lucide-react";
import { PhotoEditorModal } from "@/components/editor/PhotoEditorModal";
import { TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { DETENTS } from "@/lib/motion/motion-tokens";
import {
  PHOTO_ACCEPT,
  formatPhotoSize,
  readPhotoDataUrl,
  readPhotoFile,
  type PhotoSource,
} from "@/lib/photo";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";

const TAP = DETENTS.press;

export function IdentityForm() {
  const profile = useResumeStore((state) => state.data.profile);
  const design = useResumeStore((state) => state.design);
  const setProfileField = useResumeStore((state) => state.setProfileField);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<PhotoSource | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);

  const openEditor = (next: PhotoSource) => {
    setSource(next);
    setEditorOpen(true);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      openEditor(await readPhotoFile(file));
    } catch (caught) {
      setPhotoError(caught instanceof Error ? caught.message : "The photo could not be opened.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleEditExisting = async () => {
    if (!profile.photo) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      openEditor(await readPhotoDataUrl(profile.photo));
    } catch (caught) {
      setPhotoError(caught instanceof Error ? caught.message : "The photo could not be opened.");
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <div className="form-stack">
      <div className="photo-field">
        <span className={cn("photo-field-thumb", `photo-${design.photoShape}`)} aria-hidden="true">
          {profile.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL thumbnail, never remote
            <img src={profile.photo} alt="" />
          ) : (
            <UserRound size={22} />
          )}
        </span>
        <div className="photo-field-copy">
          <span className="photo-field-title">Profile photo</span>
          <span className="photo-field-hint">
            {profile.photo
              ? `Square crop · ${formatPhotoSize(profile.photo)} · stored in this browser only`
              : photoBusy
                ? "Opening image…"
                : "JPG, PNG, or WebP. Crop, zoom, and rotate it before saving."}
          </span>
          <div className="photo-field-actions">
            <motion.button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => fileInputRef.current?.click()}
              whileTap={TAP}
              transition={DETENTS.transition}
              disabled={photoBusy}
            >
              <ImagePlus size={14} aria-hidden="true" />
              {profile.photo ? "Replace" : "Upload photo"}
            </motion.button>
            {profile.photo ? (
              <>
                <motion.button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => void handleEditExisting()}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                  disabled={photoBusy}
                >
                  <Pencil size={13} aria-hidden="true" />
                  Edit crop
                </motion.button>
                <motion.button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setPhotoError("");
                    setProfileField("photo", "");
                  }}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Remove
                </motion.button>
              </>
            ) : null}
          </div>
          {photoError ? (
            <span className="photo-field-error" role="alert">
              {photoError}
            </span>
          ) : null}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept={PHOTO_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Reset so picking the same file again still fires a change event.
            event.target.value = "";
            void handleFile(file);
          }}
        />
      </div>

      <div className="form-grid cols-2">
        <TextField
          label="Full name"
          value={profile.fullName}
          onValueChange={(value) => setProfileField("fullName", value)}
          placeholder="Maya Chen"
          maxLength={TEXT_LIMITS.short}
          autoComplete="name"
        />
        <TextField
          label="Email"
          type="email"
          value={profile.email}
          onValueChange={(value) => setProfileField("email", value)}
          placeholder="you@example.com"
          maxLength={TEXT_LIMITS.short}
          autoComplete="email"
        />
      </div>

      <TextField
        label="Headline"
        value={profile.headline}
        onValueChange={(value) => setProfileField("headline", value)}
        placeholder="Senior Product Engineer · Payments & Platform"
        hint="Role + focus · appears directly under your name"
        maxLength={TEXT_LIMITS.medium}
      />

      <div className="form-grid cols-3">
        <TextField
          label="Phone"
          type="tel"
          value={profile.phone}
          onValueChange={(value) => setProfileField("phone", value)}
          placeholder="+1 (415) 555-0148"
          optional
          maxLength={TEXT_LIMITS.short}
          autoComplete="tel"
        />
        <TextField
          label="Location"
          value={profile.location}
          onValueChange={(value) => setProfileField("location", value)}
          placeholder="San Francisco, CA"
          optional
          maxLength={TEXT_LIMITS.short}
          autoComplete="address-level2"
        />
        <TextField
          label="Website"
          value={profile.website}
          onValueChange={(value) => setProfileField("website", value)}
          placeholder="yourname.dev"
          optional
          maxLength={TEXT_LIMITS.medium}
        />
      </div>

      <TextField
        label="LinkedIn"
        value={profile.linkedin}
        onValueChange={(value) => setProfileField("linkedin", value)}
        placeholder="linkedin.com/in/yourname"
        optional
        maxLength={TEXT_LIMITS.medium}
      />

      <PhotoEditorModal
        open={editorOpen && source !== null}
        source={source}
        hasExisting={Boolean(profile.photo)}
        shape={design.photoShape}
        size={design.photoSize}
        onClose={() => setEditorOpen(false)}
        onApply={(dataUrl) => setProfileField("photo", dataUrl)}
        onRemove={() => setProfileField("photo", "")}
      />
    </div>
  );
}
