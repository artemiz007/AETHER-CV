"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ImagePlus, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { PhotoEditorModal } from "@/components/editor/PhotoEditorModal";
import { TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { MAX_PROFILE_LINKS } from "@/lib/resumeDisplay";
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

/** Quick-add labels for the profile link list. Every link can still be renamed by hand. */
const PROFILE_PRESETS = ["LinkedIn", "GitHub", "X", "Dribbble", "Behance", "Portfolio"] as const;

export function IdentityForm() {
  const profile = useResumeStore((state) => state.data.profile);
  const design = useResumeStore((state) => state.design);
  const setProfileField = useResumeStore((state) => state.setProfileField);
  const addProfileLink = useResumeStore((state) => state.addProfileLink);
  const updateProfileLink = useResumeStore((state) => state.updateProfileLink);
  const removeProfileLink = useResumeStore((state) => state.removeProfileLink);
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

      {/* Phone and Location need the full half-row: three columns clipped both values
          ("+1 (415) 555-01", "San Francisco, C") inside the 440px editor pane. */}
      <div className="form-grid cols-2">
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
      </div>

      <TextField
        label="Website"
        value={profile.website}
        onValueChange={(value) => setProfileField("website", value)}
        placeholder="yourname.dev"
        optional
        maxLength={TEXT_LIMITS.medium}
      />

      <TextField
        label="LinkedIn"
        value={profile.linkedin}
        onValueChange={(value) => setProfileField("linkedin", value)}
        placeholder="linkedin.com/in/yourname"
        hint="Shown as a clickable link. Add more LinkedIn or other platform profiles below."
        optional
        maxLength={TEXT_LIMITS.medium}
      />

      <div className="profile-links">
        <div className="profile-links-head">
          <span className="profile-links-title">Profiles &amp; links</span>
          <span className="profile-links-count">
            {profile.profiles.length}/{MAX_PROFILE_LINKS}
          </span>
        </div>
        <p className="profile-links-hint">
          Add GitHub, X, Dribbble, a portfolio, or another LinkedIn page. Each filled link is clickable in the
          preview, Print / Save PDF, and exports.
        </p>

        {profile.profiles.length > 0 ? (
          <div className="profile-link-list">
            {profile.profiles.map((link, index) => (
              <div className="profile-link-row" key={link.id}>
                <input
                  className="input"
                  value={link.label}
                  placeholder="Label"
                  aria-label={`Profile ${index + 1} label`}
                  maxLength={TEXT_LIMITS.short}
                  autoComplete="off"
                  onChange={(event) => updateProfileLink(link.id, { label: event.target.value })}
                />
                <input
                  className="input"
                  value={link.url}
                  placeholder="github.com/yourname"
                  aria-label={`Profile ${index + 1} link`}
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={TEXT_LIMITS.medium}
                  onChange={(event) => updateProfileLink(link.id, { url: event.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={`Remove ${link.label.trim() || "profile"} link`}
                  title="Remove link"
                  onClick={() => removeProfileLink(link.id)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="profile-link-add" role="group" aria-label="Add a profile link">
          {PROFILE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="profile-add-chip"
              disabled={profile.profiles.length >= MAX_PROFILE_LINKS}
              aria-label={preset === "X" ? "Add an X profile" : `Add a ${preset} profile`}
              onClick={() => addProfileLink(preset)}
            >
              <Plus size={12} aria-hidden="true" />
              {preset}
            </button>
          ))}
          <button
            type="button"
            className="profile-add-chip"
            disabled={profile.profiles.length >= MAX_PROFILE_LINKS}
            aria-label="Add a custom profile link"
            onClick={() => addProfileLink("")}
          >
            <Plus size={12} aria-hidden="true" />
            Custom link
          </button>
        </div>
      </div>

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
