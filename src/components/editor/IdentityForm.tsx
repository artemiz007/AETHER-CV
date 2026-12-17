"use client";

import { TextField } from "@/components/ui/FormControls";
import { TEXT_LIMITS } from "@/lib/design";
import { useResumeStore } from "@/store/useResumeStore";

export function IdentityForm() {
  const profile = useResumeStore((state) => state.data.profile);
  const setProfileField = useResumeStore((state) => state.setProfileField);

  return (
    <div className="form-stack">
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
    </div>
  );
}
