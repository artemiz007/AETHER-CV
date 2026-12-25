# AETHER // CV

A futuristic, telemetry-driven resume studio. Edit on the left, watch the live resume redraw on the right, and export an ATS-friendly PDF — everything runs in the browser, and your content stays on your device.

**Live site:** https://artemiz007.github.io/AETHER-CV/

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

## Features

- **Split workspace** — a structured editor with three tabs (**Content**: accordions for identity, summary, impact metrics, experience, projects, education, and skills; **Style**: the design deck for layout, paper theme, density, typeface, size and mode; **ATS match**: analyzer, Perfect CV checklist and the score badge) beside a live canvas. Below `lg` widths the two panes switch with a tabbed toggle.
- **Left / right hand switch** — a two-key **Hand** switch in the top bar mirrors the workspace: **Left** (default) keeps the editor on the left of the preview, **Right** moves the editor to the right so the preview sits on the left. On phones and tablets below `lg` — the single-pane mobile view — the Hand switch is hidden and the Editor / Live preview tabs always keep that order, so a saved **Right** choice only applies once the workspace is wide enough to show both panes. The choice is saved in `localStorage` (`aether-cv-hand-v1`, `src/lib/layoutPrefs.ts`), is independent of the resume snapshot (not exported, survives Clear all), and applies through `data-editor-side` on `.app-shell` in `globals.css` — the panes are reordered with grid `order`, never remounted, so scroll position and focus are kept.
- **Liquid Glass interface, two app themes & five accents** — the shell (top bar, telemetry bar, switches, segmented controls, accordion cards, modals, toasts, intro) is built from frosted glass surfaces with specular edge highlights, while the editor column, inputs and modals stay high-opacity so text keeps its contrast. A compact **Light / Black** switch in the top bar changes the app chrome only: *Light* (daylight paper glass with crisp dark ink, the default) or *Black* (true OLED black). Next to it an **Accent** capsule with five colour keys — Sky (default), Violet, Emerald, Amber, Rose — recolours the chrome (buttons, pills, focus rings, active cards, ambient glows); the resume sheet keeps its own accent. Next to the accent capsule a **Motion** switch picks **Full** or **Reduced** effects; on its default *auto* setting the app already turns motion down by itself when the operating system asks for reduced motion or when the device looks low-end (Save-Data on, 2 cores or fewer, 2 GB RAM or less, or 4 of both), and the Full key locks off while the OS requests reduced motion. The choices are saved with the workspace preferences (`themeMode`, `appAccent` and `motionPref` in `aether-cv-v1`, not part of the exported resume), applied as `data-theme` / `data-accent` / `data-motion` on `<html>` before first paint by a tiny inline script (no flash), and the theme is mirrored to the browser's `theme-color`. Resume paper themes are separate and never follow the app theme; print output is always flat.
- **Installable PWA with offline app shell** — a web app manifest (`/manifest.webmanifest`), 192/512 px icons plus maskable variants, an Apple touch icon, and a service worker (`/sw.js`) that precaches the shell and caches hashed `_next/static/` assets as they are used. In Chromium browsers an **Install App** button appears in the top bar once the browser offers installation; the app then opens in its own window and starts offline. The service worker only handles static files — resume data stays in `localStorage` and is never sent or cached by it.
- **Five resume layouts** — *Executive Editorial* (structured and ATS-safe), *Chronicle Timeline* (career trajectory and milestones), *Impact Matrix* (bento grid built around outcomes), *Spotlight Sidebar* (tinted, photo-led left rail beside a wider main column), and *Classic Ledger* (centred, ruled, single-column traditional format). Switching animates with a 3D flip and respects `prefers-reduced-motion`.
- **Profile photo with a built-in cropper** — upload a JPG, PNG, or WebP in Identity and crop it in a modal editor: drag to reposition, zoom, rotate in 90° steps, and preview the exact frame before applying. The square crop is stored locally as a compact JPEG data URL (512 px, under ~900 KB, re-croppable later); nothing is uploaded. Photo frame shape (circle, rounded, square) and size (small, medium, large) are set in the design deck, and the portrait appears in all seven layouts and in the printed PDF.
- **Typography controls** — six typefaces (Inter, Space Grotesk, Manrope, Lora, Georgia, JetBrains Mono), a global text size, line spacing, and an independent size multiplier for each of the six sections. Every control shows resolved values as you change them (body `13.4px`, name `40px`, leading `1.55`, section `104% · 13.9px`), and the deck summarises the active typeface and sizes. Density presets stay independent: size and spacing multipliers stack on top of Compact / Balanced / Airy.
- **Paper themes, accents and colour picker** — five paper themes (Crisp, Archive, Nocturne, Slate, Sage), six preset accents, plus a custom theme-colour picker with a hex field. Picked colours are contrast-adjusted per paper (lightened on Nocturne, deepened on light stocks). A 3D **Light / Dark** switch flips the resume between the light paper stocks and the dark Nocturne stock. Three density settings, A4 or Letter paper, dashed page-break guides, and a toggle for the impact metric band are also in the deck. Layout order is fully rearranged with up/down controls, and any section except Experience can be hidden.
- **Perfect CV checklist** — the ATS tab turns the score into a ten-point finish-line list (contact details, headline, 40–90 word summary, complete roles and dates, two or more bullets per role, quantified bullets, grouped skills, headline metrics, and an ATS score of 75+), each failing item with a concrete next step.
- **Telemetry bar** — live word count, completion percentage, and ATS readability index, all updating as you type.
- **ATS analyzer** — a client-side engine that scores impact, action verbs, contact details, keyword overlap, and clarity. Paste a target job description to see matched and missing keywords, then jump straight to the section that needs work. With your own API key saved in Tools → AI settings, **Review with AI** asks your model to check ATS friendliness, score the five areas, and write concrete fixes for the CV; without a key the local engine stays in charge.
- **Job-link import (ATS tab)** — paste a job link instead of the description text and the studio reads the posting itself and fills the target role description, so the same keyword match, checklist and score run against the real ad. Links on **Greenhouse** (`boards.greenhouse.io`, `job-boards.greenhouse.io`, EU hosts and `embed/job_app` links), **Lever** (`jobs.lever.co`), **Ashby** (`jobs.ashbyhq.com`) and **SmartRecruiters** (`jobs.smartrecruiters.com`) are read through their public job feeds and rebuilt as clean plain text (title, sections, bullets) with an "Imported from …" summary showing role, company, location and word count. Other career pages are tried directly. LinkedIn, Indeed, Glassdoor, ZipRecruiter, Workday, Monster, Wellfound, Dice, Naukrigulf and Google Careers block cross-origin reads, so those links get a clear message asking for the pasted text instead. The read is done by the visitor's browser straight from the job site — no proxy, nothing sent to AETHER, cookies omitted — and the source lives in `src/lib/jobLink.ts`.
- **Bullet rewriter** — "Enhance" suggests outcome-first, concise, and metric-led rewrites for any bullet. This is a local preset engine (no network calls); apply a suggestion and the preview and ATS score refresh instantly.
- **JSON import / export** — export your resume, design, and target job description as a versioned backup, and import it back with strict validation. Import also accepts a bare snapshot or bare resume data, and rejected files get a specific reason: the exact field and expected type or the JSON error location. **[JSON Resume](https://jsonresume.org) documents** (`basics`, `work`, `education`, `skills`, `languages`, `projects`) are converted automatically and opened in the review dialog before anything changes.
- **PDF, Word (.docx), and text import** — pick a PDF, a Word `.docx`, or a `.txt`/`.md` resume and the browser extracts its text, maps it heuristically into profile, summary, experience, education, skills, projects, and impact metrics, and opens a **review dialog** showing exactly what was read (plus notes on anything uncertain) before you replace your content. Layout settings and the target job description are kept.
- **Intro and About overlays** — a greeting screen opens immediately after the boot curtain on the first visit (replay it from the brand mark or the About dialog), and an About dialog covers the project, the developer's bio and stack, links to the developer's portfolio, and a **donation box** — wired and styled, currently showing a "not set up yet" placeholder until support links are added in `src/lib/support.ts`.
- **Motion and 3D depth ("Depth Deck")** — a spring-based motion system built on Framer Motion where every surface shares one perspective: a 3D room backdrop (a rotor leaning with the pointer, carrying an aura, light beams, a perspective floor grid and drifting glass shards) behind the workspace; a 3D stage floor and floating plinth shadow under the resume sheet; pointer-tracking 3D tilt cards with lift shadow, sliding sheen, glare and accent rim light on the layout, paper-theme, outer-theme and ATS score cards and on closed accordion headers (up to ±10°, most cards 5–8.5°); panels that fold down from their top edge; accordions whose chevron flips around X and whose body unfolds from its top edge; a deeper page-turn between the seven layouts; split-flap telemetry read-outs; tactile hover/press detents on buttons and switch keys (a small scale lift, no zoom on the icon-only top-bar actions); dialogs, toasts, the boot curtain and the greeting that arrive from depth on a perspective floor. Everything settles flat at rest so text stays crisp; it honours `prefers-reduced-motion` and switches pointer-driven tilt/parallax off for touch/coarse pointers, and print output is always flat.
- **Editor ↔ preview sync** — the accordion you open or focus is outlined on the live resume, and the canvas scrolls that block into view without moving focus out of the editor.
- **Print / Save PDF** — a dedicated print stylesheet renders the crisp Editorial layout on white paper with clean page breaks, whatever theme you are using on screen. Every transform, perspective and transition is reset for print, and the decorative layers are removed.
- **Private by default** — no account, no backend, no analytics. State is persisted to `localStorage` under `aether-cv-v1`.

## Importing resumes

| Format | How it is read | Notes |
| --- | --- | --- |
| `.json` (AETHER) | Validated and applied immediately | AETHER export, bare snapshot, or bare resume data. Up to 600 KB. |
| `.json` (JSON Resume) | Converted by `src/lib/jsonResume.ts`, then shown in the review dialog | `basics` → profile, `work` → experience (`summary` becomes the first bullet, `highlights` → bullets, `endDate: "Present"` or a missing end date → current role), `education` → degree (`studyType — area`), `skills[].keywords` → individual skills, `languages` → skills under Languages, `projects` → projects. Sections AETHER has no field for (`volunteer`, `awards`, `certificates`, `publications`, `interests`, `references`) are skipped and listed in the import notes. |
| `.pdf` | [pdf.js](https://mozilla.github.io/pdf.js/) rebuilds lines from glyph positions | Text-based PDFs up to 10 MB. Password-protected and scanned/image-only PDFs are rejected with a specific message. |
| `.docx` | [Mammoth](https://github.com/mwilliamson/mammoth.js) converts to HTML, then to plain lines | Up to 10 MB. Legacy `.doc` files are not supported — save as `.docx` first. |
| `.txt` / `.md` | Read directly as UTF-8 text | Up to 1.5 MB. |

Extraction and parsing run entirely in the browser — no file is uploaded. The text-to-resume mapping is heuristic: it recognises common section headings (Summary, Experience, Education, Skills, Projects, Highlights/Achievements, and common synonyms), contact details, date ranges (`Mar 2021 – Present`, `2019 - 2022`, `06/2018 – 05/2020`), bullet markers, and skill categories. It never invents content, and anything uncertain is listed in the review dialog before you apply. Cover letters and non-resume documents are rejected with an explanation, and nothing changes until you confirm.

Known limits: multi-column layouts are read in text-extraction order, which can interleave columns; tables and text boxes may lose their visual grouping; legacy `.doc`, scanned PDFs (no OCR), and image-only Word files cannot be read.

## Tech stack

Next.js 15 (App Router, static export) · React 19 · TypeScript · Tailwind CSS with hand-written design tokens · Framer Motion · Zustand (with `persist`) · lucide-react · pdf.js (`pdfjs-dist`) · Mammoth.

Greeting and About overlays are ordinary React components (`src/components/ui/IntroScreen.tsx`, `AboutDialog.tsx`). The first-visit flag lives in `localStorage` under `aether-cv-intro-v1` and is read through `src/lib/introPref.ts` (`shouldShowIntro` / `markIntroSeen`). `Workspace` reads it in its `useState` initializer, so on a first visit the intro mounts in the same render as the studio (right as the boot curtain's exit finishes) with an opaque backdrop while its card still springs in; Enter or Escape writes `seen`. Replays from the brand mark or the About dialog fade in over the studio. When storage throws, the intro is shown.

## Customising the resume

| What | Where it lives | Notes |
| --- | --- | --- |
| Typefaces | `FONT_OPTIONS` in `src/lib/design.ts` + `.resume-sheet.font-*` in `src/app/resume.css` | All families are self-hosted latin woff2 files in `src/app/fonts/` with `@font-face` rules in `src/app/fonts.css` (generated by `scripts/fetch-fonts.mjs`); Georgia is a system face. The build never downloads fonts. |
| Text size, line spacing, section sizes | `TYPOGRAPHY_LIMITS` in `src/lib/design.ts` | Ranges: text 0.86–1.2, leading 0.90–1.15, section 0.78–1.30. Density px values live in `DENSITY_BASE` and the matching `.density-*` CSS rules — keep both in sync. |
| Section scaling | `.rv-sec-body.rv-sec-<id>` in `src/app/resume.css` | Each view wraps a section in `.rv-sec-body rv-sec-<id>`; the inline `--sec-<id>` variable multiplies the sheet's body size, and em-based rules cascade. |
| Paper themes & accents | `THEME_OPTIONS` / `ACCENT_OPTIONS` in `src/lib/design.ts` + `.theme-*` / `.accent-*` rules in `src/app/resume.css` | Print output stays Editorial / Crisp / cyan regardless. |
| App themes (Light / Black) | `APP_THEMES` / `APP_THEME_META` in `src/lib/appTheme.ts`; tokens under `:root` (Light, the default) and `html[data-theme="black"]` at the end of `src/app/globals.css` | Chrome only — the resume sheet sets its own `--ink` / `--panel` / `--muted` inside `.resume-sheet`, so paper never follows the app theme. `appThemeColor(mode)` feeds `<meta name="theme-color">`; update `layout.tsx` `viewport.themeColor` if the Light background changes. |
| App accents (Sky / Violet / Emerald / Amber / Rose) | `APP_ACCENTS` / `APP_ACCENT_META` in `src/lib/appTheme.ts`; `html[data-accent="…"]` and `html[data-theme="black"][data-accent="…"]` blocks in `src/app/globals.css` | Each accent sets `--accent`, `--accent-2`, `--accent-rgb`, `--accent-2-rgb` and `--accent-bright`; fills and rings use `rgba(var(--accent-rgb), α)`, so adding a sixth accent is one JS entry plus two CSS blocks. Text on the accent gradient (`.btn-primary`, `.about-avatar`) uses `--accent-ink` over `--accent-grad` (white on the deep Light accents, dark on the bright Black accents). |
| Glass surfaces | `--glass-*`, `--spec-*`, `--field-bg`, `--topbar-bg`, `--scrim` tokens and `.glass-panel` / `.glass-pill` / `.glass-hairline` utilities at the end of `src/app/globals.css` | Keep blur off inputs, the editor column and the resume sheet; a final `@media print` block zeroes `backdrop-filter`, shadows and filters on every glass class. |
| PWA icons | `scripts/generate_icons.py` → `public/icons/{icon-192,icon-512,icon-maskable-192,icon-maskable-512,apple-touch-icon}.png` | Pure-stdlib Python (`python3 scripts/generate_icons.py`), regenerates every PNG from the `icon.svg` colours. Manifest and icon links are emitted by `src/app/manifest.ts` and `src/app/layout.tsx` with the base path applied. |
| Custom accent colour | `accentCssVars()` in `src/lib/design.ts` | Applied as inline `--accent*` / `--tint*` variables on the sheet when the accent is `custom`; contrast-adjusted per paper. |
| Photo limits | `PHOTO_*` constants in `src/lib/photo.ts` | Inputs up to 16 MB are accepted, decoded, cropped to a 512 px square JPEG (quality steps down until under `PHOTO_DATA_URL_MAX`), and stored as a data URL. |
| Job-link sources | `src/lib/jobLink.ts` (`parseJobLink`, `ATS_READERS`, `BLOCKED_PORTALS`) + `src/components/editor/JobLinkImport.tsx` | Each ATS adapter maps one URL shape to its public feed; add a portal by extending `classifyAts` and `ATS_READERS`. Only plain CORS-safe requests are sent (no custom headers). A pasted link is fetched only from the job site itself. |
| Donation link | `DONATION_URL` in `src/lib/support.ts` | The About dialog Support section links to `https://buymeacoffee.com/artemiz007` in a new tab; no payment code or embeds. |

## Motion and depth system

Everything that moves is tuned from one typed file, [`src/lib/motion/motion-tokens.ts`](src/lib/motion/motion-tokens.ts):

| Token | Where to tune | Current values |
| --- | --- | --- |
| `SPRINGS` | Feel of shared-layout pills, cards and accordion reordering | `snappy` 520/34/0.65, `studio` 380/32/0.8 (default), `gentle` 170/24/1, `depth` 210/19/0.7 (3D surfaces settling), `detent` 700/30/0.55, `reveal` 340/32/0.9 (accordion folds; stiffness/damping/mass) |
| `EASINGS` | Entrances and exits of panels, boot, overlays | `out` `[0.22, 1, 0.36, 1]`, `in` `[0.4, 0, 1, 1]`, `inOut` |
| `DURATIONS` | Fades and reveals | `instant` 0.12s, `quick` 0.2s, `base` 0.32s, `slow` 0.46s, `exit` 0.24s |
| `STAGGER` | Cascade of lists, intro highlights, boot steps | `micro` 0.025s, `tight` 0.045s, `base` 0.085s |
| `DEPTH` | One vanishing point for every surface | `perspective`: stage 1400, card 1100, overlay 1500, key 640, boot 1200; `z` lifts: key 8, pill 10, card 20, sheet 36; planes: mid -70, far -180, back -320 |
| `TILT` | Card tilt ceiling, spring, lift, glare | `maxTiltDeg: 10` (hard clamp), `perspective: 1400` (view flip), requests: theme cards 6°, score + view cards 8.5°, closed accordion headers 5°; `spring` 240/20/0.6, `glareSpring` 180/26/0.6, `liftSpring` 300/24/0.6; `hoverScale` 1.024, `tapScale` 0.975, `liftZ` 20 |
| `SPATIAL` | Backdrop room depth, lean and parallax travel | `perspective: 1400`, spring 60/20/0.9, `rotor` ±3.2°/±4.4°, layer travel aura 6 / beams 12 / grid 20 / shards 30 px, `layerZ` aura -320, beams -180, grid -70, shards +36 |
| `DETENTS` | Button/control hover and press detents (2D only — a perspective must never be sprung) | press `scale 0.955, y 1`; hover `scale 1.025, y -1`; `hoverSubtle` `scale 1.012, y -0.5` |
| `OVERLAY_3D` | Depth entrances for overlays | `modal` enter `y 30, scale 0.94, rotateX 10`; `toast` enter `y 24, scale 0.94, rotateX -14` |

The building blocks live in `src/components/motion/`:

- **`MotionProvider.tsx`** — studio-level context holding the section currently being edited (`useStudioMotion()`), so the editor and the preview stay in sync.
- **`TiltCard3D.tsx`** — pointer-tracking 3D card. `useMotionValue` → `useSpring` → `useTransform` drives `rotateX`/`rotateY` (clamped to `maxTiltDeg`, default `TILT.maxTiltDeg` = 10°), while a `liftProgress` spring moves `z`, `scale`, the cast shadow and the accent rim light together. Optional `glare` adds a sliding sheen band and a radial glare that follow the pointer. It owns all of its motion (`whileHover`/`whileTap` are not accepted): props are `maxTilt`, `perspective`, `glare`, `lift`, `liftZ`, `disabled`. It settles flat on pointer leave, never runs for reduced motion, touch or coarse pointers, and adds `.is-tilted` only during hover. Used on view, paper-theme and outer-theme cards (`themeTiltDeg`), the ATS score card (`heroTiltDeg`) and closed accordion headers only (`disabled={open}`) — never on inputs, the resume sheet, switch keys or anything holding a fixed overlay.
- **`SpatialStage.tsx`** — the 3D room behind the workspace: an `isolation: isolate` stage whose decorative `.spatial-rotor` leans with the pointer (`SPATIAL.rotor`) and holds four depth planes — aura (-320px), beams (-180px), a floor grid laid flat with `rotateX: 74` (-70px) and five drifting glass shards (+36px). Only the backdrop is 3D; content sits flat above it. Modals, toasts and the intro are rendered outside the stage so no decorative layer can cover a dialog or field.
- **`FlipNumber.tsx`** — split-flap read-out for TopBar telemetry (Words, Complete, ATS read): the old value tips away and the new one drops in around X, stacked in one grid cell so the slot never jumps. Pops via `AnimatePresence mode="popLayout"`; reduced motion leaves a quick crossfade.
- **Motion switch and low-end mode** (`src/lib/motion/motionPref.ts`, `MotionSwitch.tsx`, `useAppReducedMotion()` in `MotionProvider.tsx`): `motionPref` is `"auto"` (default), `"full"` or `"reduced"`. The effective flag is OS `prefers-reduced-motion` (always wins — the switch then shows Full as locked) OR `"reduced"` OR (`"auto"` and a low-end device: Save-Data, ≤2 logical cores, ≤2 GB device memory, or ≤4 of both). `ResumeStudio` feeds it to `<MotionConfig reducedMotion={… ? "always" : "user"}>`, sets `data-motion` on `<html>` and skips the boot hold when reduced; every tilt/parallax hook reads the same flag.
- **`StudioTransition.tsx`** — wrappers around `AnimatePresence`: `mode="popLayout"` for tab panels and list items (an item being removed is pinned in place while its siblings glide up), `mode="wait"` for panel swaps, and an opacity-only crossfade for the boot → studio handoff.

Where each effect is used:

- **Boot** (`BootScreen.tsx`): four staggered startup steps that flip up onto a tilted runway (`rotateX 36 → 0`, `z -28 → 0` on `DEPTH.perspective.boot`), a brand mark dropping in from behind the plane, an ambient aura and a perspective floor grid (`.boot-atmos-grid`, hinged at the bottom with `rotateX(74deg)`), then a crossfade into the studio. The curtain is held for `BOOT_HOLD_MS` (2500 ms, `src/lib/boot-timing.ts`) so the brand, subtitle and four steps (220 ms apart) play out in sequence — skipped when reduced motion is set. The loading bar is a determinate meter: its fill runs left to right at a constant rate from `BOOT_BAR_DELAY_S` (0.5 s) for `BOOT_BAR_FILL_S` (2.0 s), so it reads 100% at the same instant the hold timer lifts the curtain. Both `ResumeStudio.tsx` (timer) and `BootScreen.tsx` (fill) read those constants, so changing the hold keeps the bar in sync — if the hold changes, rescale `BOOT_DELAY`, `BOOT_STAGGER` and `STEP_STAGGER` in `BootScreen.tsx` to match.
- **Layout switches** (`ResumeSheet.tsx`): a 3D page turn. The incoming layout swings in from the hinge side (rotateY ±38°, `z -90`, scale 0.93) while the outgoing one swings away on the opposite side (∓28°, `z -70`), on `TILT.perspective` (1400px), 0.46s in / 0.2s out. At rest the frame has no transform, so the paper stays crisp. Direction follows the layout order (Editorial → Chronicle → Matrix).
- **Shared-layout indicators**: `editor-tab-pill`, `hand-switch-pill`, `theme-switch-pill`, `active-view-pill`, `active-mode-pill`, `active-font-pill`, `active-theme-pill`, `active-density-pill`, `active-paper-pill`, `active-photo-shape-pill`, `active-photo-size-pill`, `mobile-pane-pill`, `canvas-view-pill`, plus the `exec-section-*`, `chron-section-*`, `matrix-cell-*`, `*-metric-*` and `*-skill-*` pills inside the resume.
- **Hand-switch mirror flip** (`ResumeStudio.tsx`, `handleEditorSideChange`): toggling the Hand switch is a two-beat move driven by `useAnimationControls` on the two `.pane-motion` wrappers — both panes dip toward the side they are heading to and fade (≈0.16 s), the grid order swaps while they are invisible, then each glides in from where it came with `SPRINGS.studio` (transform + opacity only). The panes are never remounted, so scroll position, focus and open fields survive the flip. Reduced motion swaps instantly. The switch's own keys share a `layoutId` pill that glides between Left and Right, and the active icon leans a pixel toward its side.
- **Accordion folds**: a closed header is a tiltable card (`cardTiltDeg`, `liftZ: 6`); opening it switches the tilt off (`disabled={open}`) so fields are never rotated, flips the chevron around X with `SPRINGS.detent`, and unfolds the body from its top edge (`rotateX -12 → 0`, `transformPerspective: 1100`) while its height springs with `SPRINGS.reveal`.
- **Panels, overlays and intro**: tab panels and editor views fold down from their top edge (`rotateX 7 → 0`, scale 0.985 → 1, origin `50% 0%`); modals and toasts rise from depth (`OVERLAY_3D`, origins near their bottom edge, dialogs 1500px / toasts 640px perspective); the greeting card enters with `rotateX 12 → 0` over a perspective floor (`.intro-floor`) while its highlights flip up one by one; the canvas adds a floor grid + light pool (`.canvas-depth`) under a sheet riding on a plinth shadow (`.sheet-scale::before`); the brand mark leans in 3D on hover. The fixed overlay containers themselves never carry a transform.
- **Lists**: adding, removing and reordering experience, bullets, education, projects, metrics and skills uses `popLayout` + `layout="position"` so neighbours close the gap immediately.
- **Editor ↔ preview sync**: opening or focusing an accordion highlights the matching block on the sheet (drawn with an outline only — no layout, spacing or pagination change) and scrolls it into view. Print output never receives the highlight.

Guardrails: only `transform`, `opacity` and `outline-color` are animated, and every 3D transform settles flat at rest; hooks, media queries and listeners run inside effects only (first client render matches the server); reduced motion comes from the Motion switch / OS setting / low-end auto-detection through `useAppReducedMotion()` and drives `<MotionConfig>` (`"always"` when on, `"user"` otherwise), while the tilt/parallax hooks also require `(hover: hover) and (pointer: fine)` (Framer strips the 3D transforms and keeps the opacity fades; the `html[data-motion="reduce"]` block at the end of `globals.css` cuts CSS animations/transitions, the brand lean, the shard/boot-grid drift and the import spinner, exactly like the `prefers-reduced-motion` media query). In `@media print`, `.print-document` and all of its descendants get `transform: none`, `perspective: none`, `transition-duration: 0ms` and `animation: none`, and the boot screen, spatial backdrop, canvas depth, tilt overlays, sheet plinth and glare layers are hidden.

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Type-check, build, and export the static site to `out/` |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm start` | Serve a previously built app |

A sample profile (Maya Chen, Senior Product Engineer) and a sample job description are loaded by default. Use **Load sample** or **Clear all** in the editor footer at any time.

## Project structure

```
src/
  app/                 layout, page, manifest.ts (PWA manifest), global styles, resume + print stylesheet
  components/
    editor/            accordion forms, ATS panel + JobLinkImport, design deck, enhance modal
    canvas/            resume sheet, toolbar, print document, five views (Executive, Chronicle, Matrix, Spotlight, Ledger)
    motion/            MotionProvider (+ useAppReducedMotion), TiltCard3D, SpatialStage, StudioTransition, FlipNumber
    ui/                modal, toasts, form controls, confirm dialog, boot + intro, donate box, primitives,
                       ThemeSwitch, HandSwitch, InstallAppButton
    PwaRegistrar.tsx   registers public/sw.js (production only) and captures the install prompt
  hooks/               useInstallPrompt.ts (browser install prompt via useSyncExternalStore)
  lib/                 ATS analyzer, perfect-CV checklist, validation, sample data, display helpers,
                       photo crop helpers, donation config (support.ts), appTheme.ts, installPrompt.ts,
                       layoutPrefs.ts, jobLink.ts (job-link reader for the ATS tab)
    motion/            motion-tokens.ts — springs, easings, durations, stagger, depth/tilt/spatial limits; motionPref.ts — Full/Reduced/auto motion preference
  store/               Zustand store with localStorage persistence
  types/               shared resume and design types
  worker.ts            optional thin Worker serving the static export
```

## How it works

- **Static export.** `next.config.mjs` sets `output: "export"`, so the build produces plain HTML, CSS, JS, and fonts in `out/` — deployable to any static host.
- **Subpath hosting.** Set `NEXT_PUBLIC_BASE_PATH` to serve from a subpath (for example `/AETHER-CV` for GitHub Pages project sites). Leave it unset for root hosting.
- **Store.** `useResumeStore` holds `data`, `design`, `targetJD`, and the app preferences `themeMode` + `appAccent` + `motionPref`. All are persisted under `aether-cv-v1` (validated with `parseAppTheme` / `parseAppAccent` / `parseAppMotionPref`, falling back to `light` / `sky` / `auto`); on load the resume snapshot is validated and migrated rather than trusted blindly. The app theme, accent and motion choice, like the hand switch, are not part of the exported resume and survive *Clear all*.
- **PWA and offline shell.** `src/app/manifest.ts` is a static route handler (`/manifest.webmanifest`) that prefixes `id`, `start_url`, `scope` and icon URLs with `NEXT_PUBLIC_BASE_PATH`. `public/sw.js` is copied verbatim to `out/sw.js`; all of its URLs are relative to the worker, so the same file works at `/` and at `/AETHER-CV/`. It never caches or transmits resume data, skips non-GET, Range and cross-origin requests, uses network-first for navigations and cache-first for hashed assets. Registration is production-only (`PwaRegistrar.tsx`), after `load`, with `updateViaCache: "none"`; bump `VERSION` in `public/sw.js` to invalidate the shell cache. `src/lib/installPrompt.ts` captures `beforeinstallprompt` from root mount (before the top bar exists) so `InstallAppButton` can show it later.
- **ATS engine.** `src/lib/atsAnalyzer.ts` uses transparent heuristics (quantified bullets, opening action verbs, contact fields, keyword overlap with the job description, and average words per bullet). It is a writing aid, not a guarantee of how any specific applicant tracking system will parse your resume.

## Deploying

**GitHub Pages (current setup).** The live site is served from the `gh-pages` branch of this repository, which holds a prebuilt copy of `out/` made with the base path:

```bash
NEXT_PUBLIC_BASE_PATH=/AETHER-CV npm run build
touch out/.nojekyll
# publish the contents of out/ to the gh-pages branch
```

Then in **Settings → Pages**, set the source to *Deploy from a branch* → `gh-pages` → `/ (root)`.

**Any static host.** Run `npm run build` and upload `out/`. No environment variables or server are required.

## Browser support

Current versions of Chrome, Edge, Firefox, and Safari on desktop and mobile. Print / Save PDF uses the browser's print dialog; choose "Save as PDF" as the destination.

**Installing as an app.** In Chromium browsers (Chrome, Edge, Chrome for Android) an **Install App** button appears in the top bar once the browser offers installation; use it or the install icon in the address bar. On iOS/iPadOS use *Share → Add to Home Screen* (the manifest and `apple-touch-icon` are already wired). Firefox desktop does not fire `beforeinstallprompt`, so the button stays hidden there and the app runs as a normal website. Service workers and installation require HTTPS (or `localhost`).

## License

No license has been added yet. All rights reserved by the repository owner unless a license is added.
