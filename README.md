# AETHER // CV

A futuristic, telemetry-driven resume studio. Edit on the left, watch the live resume redraw on the right, and export an ATS-friendly PDF — everything runs in the browser, and your content stays on your device.

**Live site:** https://artemiz007.github.io/AETHER-CV/

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)

## Features

- **Split workspace** — a structured editor (accordions for identity, summary, impact metrics, experience, projects, education, and skills) beside a live canvas. Below `lg` widths the two panes switch with a tabbed toggle.
- **Three resume layouts** — *Executive Editorial* (structured and ATS-safe), *Chronicle Timeline* (career trajectory and milestones), and *Impact Matrix* (bento grid built around outcomes). Switching animates with spring physics, and respects `prefers-reduced-motion`.
- **Live design controls** — three paper themes (Crisp, Archive, Nocturne), four accents, three density settings, A4 or Letter paper, dashed page-break guides, and a toggle for the impact metric band. Layout order is fully rearranged with up/down controls, and any section except Experience can be hidden.
- **Telemetry bar** — live word count, completion percentage, and ATS readability index, all updating as you type.
- **ATS analyzer** — a client-side engine that scores impact, action verbs, contact details, keyword overlap, and clarity. Paste a target job description to see matched and missing keywords, then jump straight to the section that needs work.
- **Bullet rewriter** — "Enhance" suggests outcome-first, concise, and metric-led rewrites for any bullet. This is a local preset engine (no network calls); apply a suggestion and the preview and ATS score refresh instantly.
- **JSON import / export** — export your resume, design, and target job description as a versioned backup, and import it back with strict validation. Import also accepts a bare snapshot or bare resume data, and rejected files get a specific reason: the exact field and expected type or the JSON error location. **[JSON Resume](https://jsonresume.org) documents** (`basics`, `work`, `education`, `skills`, `languages`, `projects`) are converted automatically and opened in the review dialog before anything changes.
- **PDF, Word (.docx), and text import** — pick a PDF, a Word `.docx`, or a `.txt`/`.md` resume and the browser extracts its text, maps it heuristically into profile, summary, experience, education, skills, projects, and impact metrics, and opens a **review dialog** showing exactly what was read (plus notes on anything uncertain) before you replace your content. Layout settings and the target job description are kept.
- **Intro and About overlays** — a greeting screen appears on the first visit (replay it from the brand mark or the About dialog), and an About dialog covers the project, the developer's bio and stack, and links to the developer's portfolio.
- **Print / Save PDF** — a dedicated print stylesheet renders the crisp Editorial layout on white paper with clean page breaks, whatever theme you are using on screen.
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
    canvas/            resume sheet, toolbar, print document, three views
    ui/                modal, toasts, form controls, confirm dialog, primitives
  lib/                 ATS analyzer, validation, sample data, display helpers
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
