"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Minus, Moon, Plus, RotateCcw, Sun } from "lucide-react";
import { TiltCard3D } from "@/components/motion/TiltCard3D";
import {
  ACCENT_PRESETS,
  DEFAULT_CUSTOM_ACCENT,
  DENSITY_OPTIONS,
  FONT_OPTIONS,
  PAPER_OPTIONS,
  PAPER_IDS,
  PHOTO_SHAPE_OPTIONS,
  PHOTO_SIZE_OPTIONS,
  SECTION_IDS,
  STYLE_PRESETS,
  THEME_OPTIONS,
  TYPOGRAPHY_LIMITS,
  VIEW_OPTIONS,
  fontStack,
  formatMultiplier,
  formatPercent,
  formatPx,
  matchesStylePreset,
  normalizeHexColor,
  roundScale,
  sectionPx,
  sectionScale,
  textMetrics,
  themeMode,
  withSectionScale,
} from "@/lib/design";
import { DETENTS, SPRINGS, TILT } from "@/lib/motion/motion-tokens";
import { clamp, cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import type { SectionAccent, SectionId, ThemeId, ViewMode } from "@/types/resume";
import { Switch } from "@/components/ui/FormControls";

const SPRING = SPRINGS.studio;
const TAP = DETENTS.press;
const LIFT = DETENTS.hoverSubtle;

/** The two paper modes offered by the 3D Light / Dark switch. */
const MODE_OPTIONS: Array<{
  id: "light" | "dark";
  label: string;
  hint: string;
}> = [
  { id: "light", label: "Light", hint: "Paper stocks" },
  { id: "dark", label: "Dark", hint: "Nocturne" },
];

/** Section colour modes offered in the Style tab. */
const SECTION_ACCENT_OPTIONS: Array<{ id: SectionAccent; label: string; hint: string }> = [
  { id: "accent", label: "Match accent", hint: "Section titles use the resume accent colour" },
  { id: "custom", label: "Custom", hint: "A separate colour just for section titles" },
  { id: "ink", label: "Ink only", hint: "Neutral headings, no section colour" },
];

/** Short names for the per-section size rows. */
const SECTION_SIZE_LABELS: Record<SectionId, string> = {
  summary: "Summary",
  metrics: "Metrics",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
};

function ViewThumb({ view }: { view: ViewMode }) {
  if (view === "editorial") {
    return (
      <span className="view-thumb view-thumb-editorial" aria-hidden="true">
        <i className="vt-heading" />
        <i className="vt-line vt-w80" />
        <i className="vt-line vt-w64" />
        <i className="vt-rule" />
        <i className="vt-line vt-w72" />
        <i className="vt-line vt-w58" />
      </span>
    );
  }
  if (view === "chronicle") {
    return (
      <span className="view-thumb view-thumb-chronicle" aria-hidden="true">
        <i className="vt-rail" />
        <i className="vt-node vt-n1" />
        <i className="vt-node vt-n2" />
        <i className="vt-node vt-n3" />
        <i className="vt-line vt-c1" />
        <i className="vt-line vt-c2" />
        <i className="vt-line vt-c3" />
      </span>
    );
  }
  if (view === "matrix") {
    return (
      <span className="view-thumb view-thumb-matrix" aria-hidden="true">
        <i className="vt-cell vt-a" />
        <i className="vt-cell vt-b" />
        <i className="vt-cell vt-c" />
        <i className="vt-cell vt-d" />
        <i className="vt-cell vt-e" />
      </span>
    );
  }
  if (view === "spotlight") {
    return (
      <span className="view-thumb view-thumb-spotlight" aria-hidden="true">
        <i className="vt-side" />
        <i className="vt-avatar" />
        <i className="vt-side-line vt-s1" />
        <i className="vt-side-line vt-s2" />
        <i className="vt-main-line vt-m1" />
        <i className="vt-main-line vt-m2" />
        <i className="vt-main-line vt-m3" />
        <i className="vt-main-line vt-m4" />
        <i className="vt-main-line vt-m5" />
      </span>
    );
  }
  if (view === "meridian") {
    return (
      <span className="view-thumb view-thumb-meridian" aria-hidden="true">
        <i className="vt-band" />
        <i className="vt-band-line vt-b1" />
        <i className="vt-band-line vt-b2" />
        <i className="vt-mr-label vt-ml1" />
        <i className="vt-mr-line vt-m1" />
        <i className="vt-mr-line vt-m2" />
        <i className="vt-mr-label vt-ml2" />
        <i className="vt-mr-line vt-m3" />
        <i className="vt-mr-line vt-m4" />
      </span>
    );
  }
  if (view === "atelier") {
    return (
      <span className="view-thumb view-thumb-atelier" aria-hidden="true">
        <i className="vt-at-name" />
        <i className="vt-at-head" />
        <i className="vt-at-rule" />
        <i className="vt-at-line vt-al1" />
        <i className="vt-at-line vt-al2" />
        <i className="vt-at-line vt-al3" />
      </span>
    );
  }
  return (
    <span className="view-thumb view-thumb-ledger" aria-hidden="true">
      <i className="vt-ledger-name" />
      <i className="vt-ledger-rule" />
      <i className="vt-ledger-rule is-thin" />
      <i className="vt-ledger-line vt-l1" />
      <i className="vt-ledger-line vt-l2" />
      <i className="vt-ledger-line vt-l3" />
      <i className="vt-ledger-line vt-l4" />
    </span>
  );
}

/** Labelled range with − / + steppers and a formatted value read-out. */
function RangeControl({
  id,
  label,
  display,
  value,
  min,
  max,
  step,
  onChange,
  decreaseLabel,
  increaseLabel,
}: {
  id: string;
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const nudge = (direction: -1 | 1) =>
    onChange(clamp(roundScale(value + direction * step), min, max));
  return (
    <div className="type-control">
      <div className="type-control-head">
        <label className="type-control-label" htmlFor={id}>
          {label}
        </label>
        <output className="type-control-value" htmlFor={id}>
          {display}
        </output>
      </div>
      <div className="type-control-row">
        <button
          type="button"
          className="type-step"
          onClick={() => nudge(-1)}
          disabled={value <= min + 0.0001}
          aria-label={decreaseLabel}
        >
          <Minus size={13} aria-hidden="true" />
        </button>
        <input
          id={id}
          className="type-range"
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) =>
            onChange(clamp(roundScale(Number(event.target.value)), min, max))
          }
          aria-valuetext={display}
        />
        <button
          type="button"
          className="type-step"
          onClick={() => nudge(1)}
          disabled={value >= max - 0.0001}
          aria-label={increaseLabel}
        >
          <Plus size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function DesignDeck() {
  const design = useResumeStore((state) => state.design);
  const setDesign = useResumeStore((state) => state.setDesign);
  const resetDesign = useResumeStore((state) => state.resetDesign);
  const hasPhoto = useResumeStore((state) => state.data.profile.photo.length > 0);

  const metrics = textMetrics(design);
  const limits = TYPOGRAPHY_LIMITS;

  // Light / dark paper switch: Dark selects Nocturne, Light returns to the last light stock.
  const mode = themeMode(design.theme);
  const lastLightThemeRef = useRef<ThemeId>("crisp");
  useEffect(() => {
    if (themeMode(design.theme) === "light") lastLightThemeRef.current = design.theme;
  }, [design.theme]);
  const switchMode = (next: "light" | "dark") => {
    if (next === mode) return;
    setDesign({ theme: next === "dark" ? "nocturne" : lastLightThemeRef.current });
  };

  // Custom accent colour: the native picker applies instantly; the hex field applies on a full 6-digit value.
  const [hexDraft, setHexDraft] = useState(design.customAccent.toUpperCase());
  useEffect(() => {
    setHexDraft(design.customAccent.toUpperCase());
  }, [design.customAccent]);
  const hexValid = /^#[0-9a-fA-F]{6}$/.test(hexDraft);
  const customActive = design.accent === "custom";
  const pickCustom = (raw: string) => {
    const next = normalizeHexColor(raw) ?? DEFAULT_CUSTOM_ACCENT;
    setDesign({ accent: "custom", customAccent: next });
  };
  const handleHexInput = (raw: string) => {
    const digits = raw.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 6);
    setHexDraft(`#${digits}`);
    if (digits.length === 6) setDesign({ accent: "custom", customAccent: `#${digits.toLowerCase()}` });
  };
  // Section colour: same picker pattern as the custom accent, applies to headings, rules and markers.
  const [sectionHexDraft, setSectionHexDraft] = useState(design.sectionAccentHex.toUpperCase());
  useEffect(() => {
    setSectionHexDraft(design.sectionAccentHex.toUpperCase());
  }, [design.sectionAccentHex]);
  const sectionHexValid = /^#[0-9a-fA-F]{6}$/.test(sectionHexDraft);
  const sectionCustom = design.sectionAccent === "custom";
  const pickSectionColour = (raw: string) => {
    const next = normalizeHexColor(raw) ?? DEFAULT_CUSTOM_ACCENT;
    setDesign({ sectionAccent: "custom", sectionAccentHex: next });
  };
  const handleSectionHexInput = (raw: string) => {
    const digits = raw.replace(/[^0-9a-fA-F]/g, "").toUpperCase().slice(0, 6);
    setSectionHexDraft(`#${digits}`);
    if (digits.length === 6) setDesign({ sectionAccent: "custom", sectionAccentHex: `#${digits.toLowerCase()}` });
  };
  const sectionAccentOption =
    SECTION_ACCENT_OPTIONS.find((option) => option.id === design.sectionAccent) ?? SECTION_ACCENT_OPTIONS[0];
  const tunedSections = SECTION_IDS.filter((id) => Math.abs(sectionScale(design, id) - 1) >= 0.005).length;
  const activeFont = FONT_OPTIONS.find((option) => option.id === design.fontFamily) ?? FONT_OPTIONS[0];

  return (
    <section className="design-deck" aria-labelledby="design-deck-title">
      <div className="deck-head">
        <div>
          <h2 id="design-deck-title" className="deck-title">
            Layout &amp; typography
          </h2>
          <p className="deck-sub">Changes apply to the live canvas instantly.</p>
        </div>
        <motion.button
          type="button"
          className="deck-reset"
          onClick={resetDesign}
          title="Reset every style setting to the Editorial / Crisp / Inter defaults"
          whileHover={LIFT}
          whileTap={TAP}
          transition={DETENTS.transition}
        >
          <RotateCcw size={12} aria-hidden="true" />
          Reset style
        </motion.button>
      </div>

      <div className="deck-block preset-block">
        <div className="group-head">
          <span className="group-label" id="preset-label">
            Style presets
          </span>
          <span className="group-readout">One click: colour + type</span>
        </div>
        <div className="preset-grid" role="group" aria-labelledby="preset-label">
          {STYLE_PRESETS.map((preset) => {
            const active = matchesStylePreset(design, preset);
            return (
              <button
                key={preset.id}
                type="button"
                className={cn("preset-btn", active && "is-active")}
                aria-pressed={active}
                aria-label={`${preset.label}: ${preset.hint}`}
                title={preset.hint}
                onClick={() => setDesign(preset.patch)}
              >
                <span className="preset-swatch" aria-hidden="true">
                  {preset.swatches.map((swatch, index) => (
                    <i key={index} style={{ backgroundColor: swatch }} />
                  ))}
                </span>
                <span className="preset-copy">
                  <span className="preset-name">{preset.label}</span>
                  <span className="preset-hint">{preset.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="view-grid" role="group" aria-label="Resume view mode">
        {VIEW_OPTIONS.map((option) => {
          const active = design.template === option.id;
          return (
            <TiltCard3D key={option.id} className="tilt-card-view" glare maxTilt={TILT.heroTiltDeg}>
              <button
                type="button"
                className={cn("view-card", active && "is-active")}
                aria-pressed={active}
                aria-label={`${option.label}: ${option.hint}`}
                onClick={() => setDesign({ template: option.id })}
              >
                {active ? (
                  <motion.span
                    layoutId="active-view-pill"
                    className="view-card-active"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="view-card-index">{option.index}</span>
                <ViewThumb view={option.id} />
                <span className="view-card-copy">
                  <span className="view-card-name">{option.shortLabel}</span>
                  <span className="view-card-hint">{option.hint}</span>
                </span>
              </button>
            </TiltCard3D>
          );
        })}
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="mode-label">
            Theme mode
          </span>
          <span className="group-readout">
            {mode === "dark" ? "Dark · Nocturne" : "Light · paper stock"}
          </span>
        </div>
        <div className="mode-switch" role="group" aria-labelledby="mode-label">
          {MODE_OPTIONS.map((option) => {
            const active = mode === option.id;
            const Icon = option.id === "light" ? Sun : Moon;
            return (
              <TiltCard3D key={option.id} className="tilt-card-mode" glare maxTilt={TILT.themeTiltDeg}>
                <motion.button
                  type="button"
                  className={cn("mode-key", `mode-key-${option.id}`, active && "is-active")}
                  aria-pressed={active}
                  aria-label={`${option.label} paper theme: ${option.hint}`}
                  onClick={() => switchMode(option.id)}
                  whileTap={TAP}
                  transition={DETENTS.transition}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-mode-pill"
                      className={cn("mode-key-active", `mode-key-active-${option.id}`)}
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <motion.span
                    className="mode-key-icon"
                    style={{ transformPerspective: 600 }}
                    animate={{ rotateY: active ? 360 : 0 }}
                    transition={SPRING}
                    aria-hidden="true"
                  >
                    <Icon size={16} />
                  </motion.span>
                  <span className="mode-key-copy">
                    <span className="mode-key-name">{option.label}</span>
                    <span className="mode-key-hint">{option.hint}</span>
                  </span>
                </motion.button>
              </TiltCard3D>
            );
          })}
        </div>
        <p className="group-hint">
          Dark flips the resume to the Nocturne ink-black stock; Light returns to the last light paper you used.
        </p>
      </div>

      <div className="deck-block">
        <span className="group-label" id="theme-label">
          Paper theme
        </span>
        <div className="theme-row" role="group" aria-labelledby="theme-label">
          {THEME_OPTIONS.map((theme) => {
            const active = design.theme === theme.id;
            return (
              <TiltCard3D key={theme.id} className="tilt-card-theme" maxTilt={TILT.themeTiltDeg} lift={1}>
                <button
                  type="button"
                  className={cn("theme-choice", active && "is-active")}
                  aria-pressed={active}
                  aria-label={`${theme.label} theme: ${theme.hint}`}
                  title={theme.hint}
                  onClick={() => setDesign({ theme: theme.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-theme-pill"
                      className="theme-choice-active"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="theme-swatch" aria-hidden="true">
                    {theme.swatches.map((swatch, index) => (
                      <i key={index} style={{ backgroundColor: swatch }} />
                    ))}
                  </span>
                  <span className="theme-name">{theme.label}</span>
                </button>
              </TiltCard3D>
            );
          })}
        </div>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="accent-label">
            Accent colour
          </span>
          <span className="group-readout">
            {customActive ? `Custom · ${design.customAccent.toUpperCase()}` : "Preset"}
          </span>
        </div>
        <div className="accent-row" role="group" aria-labelledby="accent-label">
          {ACCENT_PRESETS.map((accent) => {
            const active = design.accent === accent.id;
            return (
              <motion.button
                key={accent.id}
                type="button"
                className={cn("accent-choice", active && "is-active")}
                aria-pressed={active}
                aria-label={`${accent.label} accent`}
                title={`${accent.label} accent`}
                onClick={() => setDesign({ accent: accent.id })}
                whileHover={LIFT}
                whileTap={TAP}
                transition={DETENTS.transition}
              >
                <span className="accent-dot" style={{ backgroundColor: accent.screenHex }} aria-hidden="true" />
                <span className="accent-name">{accent.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className={cn("accent-custom-row", customActive && "is-active")}>
          <label className={cn("accent-picker", customActive && "is-active")}>
            <span className="accent-picker-orb" aria-hidden="true">
              <span
                className="accent-picker-chip"
                style={{ backgroundColor: design.customAccent }}
              />
            </span>
            <span className="accent-picker-copy">
              <span className="accent-picker-name">Colour picker</span>
              <span className="accent-picker-hint">Pick any theme colour</span>
            </span>
            <input
              type="color"
              className="accent-picker-input"
              value={design.customAccent}
              aria-label="Pick a custom accent colour"
              onChange={(event) => pickCustom(event.target.value)}
            />
          </label>
          <label className={cn("accent-hex", !hexValid && "is-invalid")} title="Hex colour, e.g. 7C3AED">
            <span className="accent-hex-hash" aria-hidden="true">
              #
            </span>
            <input
              className="accent-hex-input"
              value={hexDraft.replace("#", "")}
              onChange={(event) => handleHexInput(event.target.value)}
              maxLength={6}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="characters"
              inputMode="text"
              aria-label="Custom accent hex colour, six hex digits"
              aria-invalid={!hexValid}
            />
          </label>
        </div>
        <p className="group-hint">
          The picked colour is contrast-adjusted per paper — lightened on Nocturne, deepened on light stocks — so
          headings, rules, and highlights stay readable.
        </p>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="section-colour-label">
            Section colour
          </span>
          <span className="group-readout">
            {sectionAccentOption.label}
            {design.sectionTint ? " · tinted headings" : ""}
          </span>
        </div>
        <div className="segmented seg-3" role="group" aria-labelledby="section-colour-label">
          {SECTION_ACCENT_OPTIONS.map((option) => {
            const active = design.sectionAccent === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={cn("segmented-btn", active && "is-active")}
                aria-pressed={active}
                aria-label={`${option.label}: ${option.hint}`}
                title={option.hint}
                onClick={() => setDesign({ sectionAccent: option.id })}
              >
                {active ? (
                  <motion.span
                    layoutId="active-section-accent-pill"
                    className="segmented-pill"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
        {sectionCustom ? (
          <div className="accent-custom-row is-active">
            <label className="accent-picker is-active">
              <span className="accent-picker-orb" aria-hidden="true">
                <span className="accent-picker-chip" style={{ backgroundColor: design.sectionAccentHex }} />
              </span>
              <span className="accent-picker-copy">
                <span className="accent-picker-name">Section colour picker</span>
                <span className="accent-picker-hint">Pick any colour for section titles</span>
              </span>
              <input
                type="color"
                className="accent-picker-input"
                value={design.sectionAccentHex}
                aria-label="Pick a custom section colour"
                onChange={(event) => pickSectionColour(event.target.value)}
              />
            </label>
            <label className={cn("accent-hex", !sectionHexValid && "is-invalid")} title="Hex colour, e.g. 7C3AED">
              <span className="accent-hex-hash" aria-hidden="true">
                #
              </span>
              <input
                className="accent-hex-input"
                value={sectionHexDraft.replace("#", "")}
                onChange={(event) => handleSectionHexInput(event.target.value)}
                maxLength={6}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="characters"
                inputMode="text"
                aria-label="Custom section colour hex, six hex digits"
                aria-invalid={!sectionHexValid}
              />
            </label>
          </div>
        ) : null}
        <div className="toggle-row toggle-row-compact">
          <div>
            <span className="toggle-title" id="section-tint-label">
              Tinted section headings
            </span>
            <span className="toggle-hint">Soft colour band behind each section title</span>
          </div>
          <Switch
            checked={design.sectionTint}
            onChange={(checked) => setDesign({ sectionTint: checked })}
            label="Tint section headings"
          />
        </div>
        <p className="group-hint">
          Section colour styles the section titles, rules, bullet markers, skill labels and metric numbers. The name,
          headline and contact row keep the main accent.
        </p>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="font-label">
            Typeface
          </span>
          <span className="group-readout">{activeFont.label}</span>
        </div>
        <div className="font-grid" role="group" aria-labelledby="font-label">
          {FONT_OPTIONS.map((option) => {
            const active = design.fontFamily === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={cn("font-choice", active && "is-active")}
                aria-pressed={active}
                aria-label={`${option.label}: ${option.hint}`}
                title={option.hint}
                onClick={() => setDesign({ fontFamily: option.id })}
              >
                {active ? (
                  <motion.span
                    layoutId="active-font-pill"
                    className="font-choice-active"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className="font-choice-sample"
                  style={{ fontFamily: fontStack(option.id) }}
                  aria-hidden="true"
                >
                  Aa
                </span>
                <span className="font-choice-copy">
                  <span className="font-choice-name" style={{ fontFamily: fontStack(option.id) }}>
                    {option.label}
                  </span>
                  <span className="font-choice-hint">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="type-summary" aria-label="Resolved typography sizes">
          <span>
            <b>{formatPx(metrics.basePx)}</b> body
          </span>
          <span>
            <b>{formatPx(metrics.namePx)}</b> name
          </span>
          <span>
            <b>{metrics.lineHeight.toFixed(2)}</b> leading
          </span>
          <span>
            <b>{formatPercent(metrics.textScale)}</b> scale
          </span>
        </div>

        <RangeControl
          id="deck-text-scale"
          label="Text size"
          display={`${formatPercent(metrics.textScale)} · body ${formatPx(metrics.basePx)}`}
          value={metrics.textScale}
          min={limits.textScale.min}
          max={limits.textScale.max}
          step={limits.textScale.step}
          onChange={(value) => setDesign({ textScale: value })}
          decreaseLabel="Decrease text size"
          increaseLabel="Increase text size"
        />
        <RangeControl
          id="deck-line-spacing"
          label="Line spacing"
          display={`${formatMultiplier(metrics.lineSpacing)} · leading ${metrics.lineHeight.toFixed(2)}`}
          value={metrics.lineSpacing}
          min={limits.lineSpacing.min}
          max={limits.lineSpacing.max}
          step={limits.lineSpacing.step}
          onChange={(value) => setDesign({ lineSpacing: value })}
          decreaseLabel="Tighten line spacing"
          increaseLabel="Loosen line spacing"
        />
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="section-size-label">
            Section sizes
          </span>
          <span className="group-readout">
            {tunedSections > 0 ? `${tunedSections} tuned` : "All 100%"}
          </span>
        </div>
        <div className="sec-sizes" role="group" aria-labelledby="section-size-label">
          {SECTION_IDS.map((id) => {
            const value = sectionScale(design, id);
            const px = sectionPx(metrics.basePx, value);
            const name = SECTION_SIZE_LABELS[id];
            const tuned = Math.abs(value - 1) >= 0.005;
            const canDecrease = value > limits.sectionScale.min + 0.0001;
            const canIncrease = value < limits.sectionScale.max - 0.0001;
            const setValue = (next: number | null) =>
              setDesign({ sectionScales: withSectionScale(design, id, next) });
            return (
              <div className="sec-size-row" key={id}>
                <span className="sec-size-name" id={`sec-size-${id}`}>
                  {name}
                </span>
                <div className="sec-size-ctrl" role="group" aria-labelledby={`sec-size-${id}`}>
                  <button
                    type="button"
                    className="type-step type-step-sm"
                    aria-label={`Decrease ${name} size`}
                    disabled={!canDecrease}
                    onClick={() =>
                      setValue(
                        Math.max(limits.sectionScale.min, roundScale(value - limits.sectionScale.step)),
                      )
                    }
                  >
                    <Minus size={12} aria-hidden="true" />
                  </button>
                  <span className="sec-size-value" aria-live="polite">
                    <b>{formatPercent(value)}</b>
                    <i>{formatPx(px)}</i>
                  </span>
                  <button
                    type="button"
                    className="type-step type-step-sm"
                    aria-label={`Increase ${name} size`}
                    disabled={!canIncrease}
                    onClick={() =>
                      setValue(
                        Math.min(limits.sectionScale.max, roundScale(value + limits.sectionScale.step)),
                      )
                    }
                  >
                    <Plus size={12} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="sec-size-reset"
                    aria-label={`Reset ${name} size to 100%`}
                    title="Reset to 100%"
                    disabled={!tuned}
                    onClick={() => setValue(null)}
                  >
                    <RotateCcw size={11} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="group-hint">
          Each section scales on top of the global text size. Heading and body scale together; spacing between
          sections stays put.
        </p>
      </div>

      <div className="deck-split deck-split-2">
        <div className="deck-block">
          <span className="group-label" id="density-label">
            Density
          </span>
          <div className="segmented seg-3" role="group" aria-labelledby="density-label">
            {DENSITY_OPTIONS.map((option) => {
              const active = design.density === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  onClick={() => setDesign({ density: option.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-density-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="deck-block">
          <span className="group-label" id="paper-label">
            Paper
          </span>
          <div className="segmented seg-2" role="group" aria-labelledby="paper-label">
            {PAPER_IDS.map((paper) => {
              const active = design.paperSize === paper;
              return (
                <button
                  key={paper}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  onClick={() => setDesign({ paperSize: paper })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-paper-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{PAPER_OPTIONS[paper].label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="photo-shape-label">
            Photo frame
          </span>
          <span className="group-readout">{hasPhoto ? "Shape · size" : "No photo yet"}</span>
        </div>
        <div className="deck-split deck-split-2">
          <div className="segmented seg-3" role="group" aria-labelledby="photo-shape-label">
            {PHOTO_SHAPE_OPTIONS.map((option) => {
              const active = design.photoShape === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  disabled={!hasPhoto}
                  onClick={() => setDesign({ photoShape: option.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-photo-shape-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
          <div className="segmented seg-3" role="group" aria-label="Photo size">
            {PHOTO_SIZE_OPTIONS.map((option) => {
              const active = design.photoSize === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={cn("segmented-btn", active && "is-active")}
                  aria-pressed={active}
                  disabled={!hasPhoto}
                  onClick={() => setDesign({ photoSize: option.id })}
                >
                  {active ? (
                    <motion.span
                      layoutId="active-photo-size-pill"
                      className="segmented-pill"
                      transition={SPRING}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        <p className="group-hint">
          {hasPhoto
            ? "Shown on the Editorial, Chronicle, Matrix, and Ledger headers and at the top of the Spotlight sidebar. Print output keeps the photo."
            : "Add a photo in Identity to turn on frame shape and size."}
        </p>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="print-layout-label">
            Print layout
          </span>
          <span className="group-readout">
            {design.printLayout === "current"
              ? `Current · ${VIEW_OPTIONS.find((option) => option.id === design.template)?.shortLabel ?? design.template}`
              : "ATS Editorial"}
          </span>
        </div>
        <div className="segmented seg-2" role="group" aria-labelledby="print-layout-label">
          {([
            { id: "editorial", label: "ATS Editorial" },
            { id: "current", label: "Current layout" },
          ] as const).map((option) => {
            const active = design.printLayout === option.id;
            return (
              <button
                key={option.id}
                type="button"
                className={cn("segmented-btn", active && "is-active")}
                aria-pressed={active}
                onClick={() => setDesign({ printLayout: option.id })}
              >
                {active ? (
                  <motion.span
                    layoutId="active-print-pill"
                    className="segmented-pill"
                    transition={SPRING}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
        <p className="group-hint">
          ATS Editorial prints the crisp single-column layout on white paper. Current layout prints the view and paper
          theme shown on screen.
        </p>
        <div className="toggle-row toggle-row-compact">
          <div>
            <span className="toggle-title" id="print-footer-label">
              Page footer
            </span>
            <span className="toggle-hint">Name on the left, “Page X of Y” on the right of every printed page</span>
          </div>
          <Switch
            checked={design.printFooter}
            onChange={(checked) => setDesign({ printFooter: checked })}
            label="Print the name and page number in the page footer"
          />
        </div>
      </div>

      <div className="deck-block">
        <div className="group-head">
          <span className="group-label" id="page-flow-label">
            Page breaks · print
          </span>
          <span className="group-readout">
            {design.breakBefore.length + design.keepTogether.length > 0
              ? `${design.breakBefore.length + design.keepTogether.length} rule${design.breakBefore.length + design.keepTogether.length === 1 ? "" : "s"}`
              : "Automatic"}
          </span>
        </div>
        <div className="page-flow-list" role="group" aria-labelledby="page-flow-label">
          {SECTION_IDS.map((id) => {
            const startsPage = design.breakBefore.includes(id);
            const kept = design.keepTogether.includes(id);
            const name = SECTION_SIZE_LABELS[id];
            return (
              <div className="page-flow-row" key={id}>
                <span className="page-flow-name">{name}</span>
                <div className="page-flow-keys">
                  <button
                    type="button"
                    className={cn("page-flow-key", startsPage && "is-active")}
                    aria-pressed={startsPage}
                    aria-label={`Start ${name} on a new printed page`}
                    title={startsPage ? "Remove the page break before this section" : "Start this section on a new printed page"}
                    onClick={() =>
                      setDesign({
                        breakBefore: startsPage
                          ? design.breakBefore.filter((item) => item !== id)
                          : [...design.breakBefore, id],
                      })
                    }
                  >
                    New page
                  </button>
                  <button
                    type="button"
                    className={cn("page-flow-key", kept && "is-active")}
                    aria-pressed={kept}
                    aria-label={`Keep ${name} together on one printed page`}
                    title={kept ? "Allow this section to split across pages" : "Keep this section on one printed page"}
                    onClick={() =>
                      setDesign({
                        keepTogether: kept
                          ? design.keepTogether.filter((item) => item !== id)
                          : [...design.keepTogether, id],
                      })
                    }
                  >
                    Keep together
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="group-hint">
          Split warnings and new-page markers appear on the sheet. Rules apply to Print / Save PDF and Word export.
        </p>
      </div>

      <div className="deck-toggles">
        <div className="toggle-row">
          <div>
            <span className="toggle-title" id="guides-label">
              Page-break guides
            </span>
            <span className="toggle-hint">Show dashed page boundaries on canvas</span>
          </div>
          <Switch
            checked={design.showGuides}
            onChange={(checked) => setDesign({ showGuides: checked })}
            label="Show page-break guides"
          />
        </div>
        <div className="toggle-row">
          <div>
            <span className="toggle-title">Impact metric band</span>
            <span className="toggle-hint">Keep the headline numbers above experience</span>
          </div>
          <Switch
            checked={design.showMetrics}
            onChange={(checked) => setDesign({ showMetrics: checked })}
            label="Show impact metrics section"
          />
        </div>
      </div>
    </section>
  );
}
