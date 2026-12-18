# AETHER // CV

A futuristic, telemetry-driven resume studio. Edit on the left, watch the live resume redraw on the right, and export an ATS-friendly PDF — everything runs in the browser, and your content stays on your device.

**Live site:** https://artemiz007.github.io/AETHER-CV/

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

## Features

- **Split workspace** — a structured editor with three tabs (**Content**: accordions for identity, summary, impact metrics, experience, projects, education, and skills; **Style**: the design deck for layout, paper theme, density, typeface, size and mode; **ATS match**: analyzer, Perfect CV checklist and the score badge) beside a live canvas. Below `lg` widths the two panes switch with a tabbed toggle.
- **Left / right hand switch** — a two-key **Hand** switch in the top bar mirrors the workspace: **Left** (default) keeps the editor on the left of the preview, **Right** moves the editor to the right so the preview sits on the left. On phones below `lg` the Editor / Live preview tabs swap order to match. The choice is saved in `localStorage` (`aether-cv-hand-v1`, `src/lib/layoutPrefs.ts`), is independent of the resume snapshot (not exported, survives Clear all), and applies through `data-editor-side` on `.app-shell` in `globals.css` — the panes are reordered with grid `order`, never remounted, so scroll position and focus are kept.
- **Five resume layouts** — *Executive Editorial* (structured and ATS-safe), *Chronicle Timeline* (career trajectory and milestones), *Impact Matrix* (bento grid built around outcomes), *Spotlight Sidebar* (tinted, photo-led left rail beside a wider main column), and *Classic Ledger* (centred, ruled, single-column traditional format). Switching animates with a 3D flip and respects `prefers-reduced-motion`.
- **Profile photo with a built-in cropper** — upload a JPG, PNG, or WebP in Identity and crop it in a modal editor: drag to reposition, zoom, rotate in 90° steps, and preview the exact frame before applying. The square crop is stored locally as a compact JPEG data URL (512 px, under ~900 KB, re-croppable later); nothing is uploaded. Photo frame shape (circle, rounded, square) and size (small, medium, large) are set in the design deck, and the portrait appears in all five layouts and in the printed PDF.
- **Typography controls** — six typefaces (Inter, Space Grotesk, Manrope, Lora, Georgia, JetBrains Mono), a global text size, line spacing, and an independent size multiplier for each of the six sections. Every control shows resolved values as you change them (body `13.4px`, name `40px`, leading `1.55`, section `104% · 13.9px`), and the deck summarises the active typeface and sizes. Density presets stay independent: size and spacing multipliers stack on top of Compact / Balanced / Airy.
- **Paper themes, accents and colour picker** — five paper themes (Crisp, Archive, Nocturne, Slate, Sage), six preset accents, plus a custom theme-colour picker with a hex field. Picked colours are contrast-adjusted per paper (lightened on Nocturne, deepened on light stocks). A 3D **Light / Dark** switch flips the resume between the light paper stocks and the dark Nocturne stock. Three density settings, A4 or Letter paper, dashed page-break guides, and a toggle for the impact metric band are also in the deck. Layout order is fully rearranged with up/down controls, and any section except Experience can be hidden.
- **Perfect CV checklist** — the ATS tab turns the score into a ten-point finish-line list (contact details, headline, 40–90 word summary, complete roles and dates, two or more bullets per role, quantified bullets, grouped skills, headline metrics, and an ATS score of 75+), each failing item with a concrete next step.
- **Telemetry bar** — live word count, completion percentage, and ATS readability index, all updating as you type.
- **ATS analyzer** — a client-side engine that scores impact, action verbs, contact details, keyword overlap, and clarity. Paste a target job description to see matched and missing keywords, then jump straight to the section that needs work.
- **Bullet rewriter** — "Enhance" suggests outcome-first, concise, and metric-led rewrites for any bullet. This is a local preset engine (no network calls); apply a suggestion and the preview and ATS score refresh instantly.
- **JSON import / export** — export your resume, design, and target job description as a versioned backup, and import it back with strict validation. Import also accepts a bare snapshot or bare resume data, and rejected files get a specific reason: the exact field and expected type or the JSON error location. **[JSON Resume](https://jsonresume.org) documents** (`basics`, `work`, `education`, `skills`, `languages`, `projects`) are converted automatically and opened in the review dialog before anything changes.
- **PDF, Word (.docx), and text import** — pick a PDF, a Word `.docx`, or a `.txt`/`.md` resume and the browser extracts its text, maps it heuristically into profile, summary, experience, education, skills, projects, and impact metrics, and opens a **review dialog** showing exactly what was read (plus notes on anything uncertain) before you replace your content. Layout settings and the target job description are kept.
- **Intro and About overlays** — a greeting screen appears on the first visit (replay it from the brand mark or the About dialog), and an About dialog covers the project, the developer's bio and stack, links to the developer's portfolio, and a **donation box** — wired and styled, currently showing a "not set up yet" placeholder until support links are added in `src/lib/support.ts`.
- **Motion and 3D depth** — a spring-based motion system built on Framer Motion: a boot curtain with staggered startup steps, a multi-layer parallax backdrop behind a flat canvas, pointer-tracking 3D tilt cards with specular glare (limited to ±5°) on view, theme, light/dark and ATS score cards, 3D flip transitions between the five layouts, a 3D Light/Dark theme switch whose sun and moon icons spin on selection, a glossy hue-ring colour orb, spring-detent controls, and shared-layout indicators. All of it honours `prefers-reduced-motion` and switches off for touch/coarse pointers.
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

Greeting and About overlays are ordinary React components (`src/components/ui/IntroScreen.tsx`, `AboutDialog.tsx`); the first-visit flag is stored in `localStorage` under `aether-cv-intro-v1`.

## Customising the resume

| What | Where it lives | Notes |
| --- | --- | --- |
| Typefaces | `FONT_OPTIONS` in `src/lib/design.ts` + `.resume-sheet.font-*` in `src/app/resume.css` | Inter, Space Grotesk, Manrope and Lora load through `next/font/google` in `src/app/layout.tsx`; Georgia is a system face. |
| Text size, line spacing, section sizes | `TYPOGRAPHY_LIMITS` in `src/lib/design.ts` | Ranges: text 0.86–1.2, leading 0.90–1.15, section 0.78–1.30. Density px values live in `DENSITY_BASE` and the matching `.density-*` CSS rules — keep both in sync. |
| Section scaling | `.rv-sec-body.rv-sec-<id>` in `src/app/resume.css` | Each view wraps a section in `.rv-sec-body rv-sec-<id>`; the inline `--sec-<id>` variable multiplies the sheet's body size, and em-based rules cascade. |
| Paper themes & accents | `THEME_OPTIONS` / `ACCENT_OPTIONS` in `src/lib/design.ts` + `.theme-*` / `.accent-*` rules in `src/app/resume.css` | Print output stays Editorial / Crisp / cyan regardless. |
| Custom accent colour | `accentCssVars()` in `src/lib/design.ts` | Applied as inline `--accent*` / `--tint*` variables on the sheet when the accent is `custom`; contrast-adjusted per paper. |
| Photo limits | `PHOTO_*` constants in `src/lib/photo.ts` | Inputs up to 16 MB are accepted, decoded, cropped to a 512 px square JPEG (quality steps down until under `PHOTO_DATA_URL_MAX`), and stored as a data URL. |
| Donation box | `SUPPORT_CONFIG` in `src/lib/support.ts` | Set `enabled: true` and paste `https://` links (Ko-fi, Buy Me a Coffee, GitHub Sponsors, custom) and/or a UPI id. Only https links are rendered; the box opens them in a new tab and never processes payments. |

## Motion and depth system

Everything that moves is tuned from one typed file, [`src/lib/motion/motion-tokens.ts`](src/lib/motion/motion-tokens.ts):

| Token | Where to tune | Current values |
| --- | --- | --- |
| `SPRINGS` | Feel of shared-layout pills, cards and accordion reordering | `snappy` 520/34/0.65, `studio` 380/32/0.8 (default), `gentle` 170/24/1, `detent` 700/30/0.55 (stiffness/damping/mass) |
| `EASINGS` | Entrances and exits of panels, boot, overlays | `out` `[0.22, 1, 0.36, 1]`, `in` `[0.4, 0, 1, 1]`, `inOut` |
| `DURATIONS` | Fades and reveals | `instant` 0.12s, `quick` 0.2s, `base` 0.32s, `slow` 0.46s, `exit` 0.24s |
| `STAGGER` | Cascade of lists, intro highlights, boot steps | `micro` 0.025s, `tight` 0.045s, `base` 0.085s |
| `TILT` | Card tilt ceiling, spring, glare, hover/press scale | `maxTiltDeg: 5`, `perspective: 1400`, theme cards 3.5°, spring 260/22/0.55 |
| `SPATIAL` | Backdrop depth and parallax travel | `perspective: 1400`, spring 60/20/0.9, layer travel aura 6px / beams 12px / grid 20px |
| `DETENTS` | Button hover/press scale | press `0.96`, hover `1.025`, subtle `1.012` |

The building blocks live in `src/components/motion/`:

- **`MotionProvider.tsx`** — studio-level context holding the section currently being edited (`useStudioMotion()`), so the editor and the preview stay in sync.
- **`TiltCard3D.tsx`** — `useMotionValue` → `useSpring` → `useTransform` on `rotateX`/`rotateY`, clamped to `maxTiltDeg` (5°). Optional glare layer follows the pointer. It returns to rest when the pointer leaves, never runs for reduced motion, touch, or coarse pointers, and keeps `will-change` only during the hover gesture. Used on the layout and theme preview cards and the ATS score card — never on inputs or the resume sheet.
- **`SpatialStage.tsx`** — a `perspective: 1400px` stage with an `isolation: isolate` stacking context: decorative aura, blueprint grid and light-beam layers sit at `z-index: 0` and drift a few pixels with the pointer (`usePointerParallax()`), while content sits flat at `z-index: 1`. Modals, toasts and the intro are rendered outside the stage, so no decorative layer can cover a dialog or field.
- **`StudioTransition.tsx`** — wrappers around `AnimatePresence`: `mode="popLayout"` for tab panels and list items (an item being removed is pinned in place while its siblings glide up), `mode="wait"` for panel swaps, and an opacity-only crossfade for the boot → studio handoff.

Where each effect is used:

- **Boot** (`BootScreen.tsx`): four staggered startup steps, an ambient aura and a slowly drifting grid, then a crossfade into the studio. The curtain is held for `BOOT_HOLD_MS` (2500 ms, `src/lib/boot-timing.ts`) so the brand, subtitle and four steps (220 ms apart) play out in sequence — skipped when reduced motion is set. The loading bar is a determinate meter: its fill runs left to right at a constant rate from `BOOT_BAR_DELAY_S` (0.5 s) for `BOOT_BAR_FILL_S` (2.0 s), so it reads 100% at the same instant the hold timer lifts the curtain. Both `ResumeStudio.tsx` (timer) and `BootScreen.tsx` (fill) read those constants, so changing the hold keeps the bar in sync — if the hold changes, rescale `BOOT_DELAY`, `BOOT_STAGGER` and `STEP_STAGGER` in `BootScreen.tsx` to match.
- **Layout switches** (`ResumeSheet.tsx`): the outgoing layout tips away and the incoming one swings in along the Y axis (26° hinge, 1400px perspective, 0.46s in / 0.18s out). At rest the frame has no transform, so the paper stays crisp. Direction follows the layout order (Editorial → Chronicle → Matrix).
- **Shared-layout indicators**: `editor-tab-pill`, `active-view-pill`, `active-theme-pill`, `active-density-pill`, `active-paper-pill`, `mobile-pane-pill`, `canvas-view-pill`, plus the `exec-section-*`, `chron-section-*`, `matrix-cell-*`, `*-metric-*` and `*-skill-*` pills inside the resume.
- **Lists**: adding, removing and reordering experience, bullets, education, projects, metrics and skills uses `popLayout` + `layout="position"` so neighbours close the gap immediately.
- **Editor ↔ preview sync**: opening or focusing an accordion highlights the matching block on the sheet (drawn with an outline only — no layout, spacing or pagination change) and scrolls it into view. Print output never receives the highlight.

Guardrails: only `transform`, `opacity` and `outline-color` are animated; hooks, media queries and listeners run inside effects only (server-rendered HTML matches the first client render); `<MotionConfig reducedMotion="user">` wraps the app and the tilt/parallax hooks also check `useReducedMotion()` and `(hover: hover) and (pointer: fine)`. In `@media print`, `.print-document` and all of its descendants get `transform: none`, `perspective: none`, `transition-duration: 0ms` and `animation: none`, and the boot screen, spatial backdrop and glare layers are hidden.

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
  app/                 layout, page, global styles, resume + print stylesheet
  components/
    editor/            accordion forms, ATS panel, design deck, enhance modal
    canvas/            resume sheet, toolbar, print document, five views (Executive, Chronicle, Matrix, Spotlight, Ledger)
    motion/            MotionProvider, TiltCard3D, SpatialStage, StudioTransition
    ui/                modal, toasts, form controls, confirm dialog, boot + intro, donate box, primitives
  lib/                 ATS analyzer, perfect-CV checklist, validation, sample data, display helpers,
                       photo crop helpers, donation config (support.ts)
    motion/            motion-tokens.ts — springs, easings, durations, stagger, tilt/spatial limits
  store/               Zustand store with localStorage persistence
  types/               shared resume and design types
  worker.ts            optional thin Worker serving the static export
```

## How it works

- **Static export.** `next.config.mjs` sets `output: "export"`, so the build produces plain HTML, CSS, JS, and fonts in `out/` — deployable to any static host.
- **Subpath hosting.** Set `NEXT_PUBLIC_BASE_PATH` to serve from a subpath (for example `/AETHER-CV` for GitHub Pages project sites). Leave it unset for root hosting.
- **Store.** `useResumeStore` holds `data`, `design`, and `targetJD`. Only those three are persisted; on load the snapshot is validated and migrated rather than trusted blindly.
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

## License

No license has been added yet. All rights reserved by the repository owner unless a license is added.
