# Project notes

freecode reads this file before every change. Add anything it should always remember about this project.

- AETHER // CV is a static-export Next.js 15 app; `out/` is served by GitHub Pages from `gh-pages` (built with `NEXT_PUBLIC_BASE_PATH=/AETHER-CV`) and `main` holds the source. After a base-path build, rebuild locally without the base path so the workspace preview keeps serving `/`.
- Motion lives in `src/lib/motion/motion-tokens.ts` (springs, easings, durations, stagger, `TILT.maxTiltDeg = 5`, `SPATIAL.perspective = 1400`) and `src/components/motion/` (MotionProvider, TiltCard3D, SpatialStage, StudioTransition). Tune feel there, not in components.
- Guardrails: animate only transform/opacity; browser APIs and media queries only inside effects; `useReducedMotion()` + fine-pointer checks in tilt/parallax; `will-change` only during gestures.
- Never wrap inputs, the resume sheet, or anything holding `position: fixed` overlays in a 3D/tilt transform. Modals, toasts and the intro render outside `SpatialStage`.
- `src/app/resume.css` `@media print` flattens `.print-document` and every descendant (`transform: none`, `perspective: none`, transitions 0ms) and hides boot/spatial/glare layers. The print document lives inside `.studio-root`, so never hide `.studio-root` in print.
- Editor accordions use `.accordion-card` (+ `is-open`, `is-hidden-section`, `is-empty-section`, `is-active`) to match globals.css. Active editor section is mirrored to the preview through `useStudioMotion()` and `data-active="true"` on `.rv-section` / `.mx-cell`.
- Import pipeline: AETHER JSON applies directly; JSON Resume (jsonresume.org) is converted in `src/lib/jsonResume.ts` and previewed; PDF/DOCX/TXT go through `fileText.ts` → `resumeTextParser.ts` → review dialog.
- Deploy: `gh auth login --hostname github.com --git-protocol https --web --skip-ssh-key` device flow, push `main`, build with `NEXT_PUBLIC_BASE_PATH=/AETHER-CV`, copy `out/.` to a temp dir, add `.nojekyll`, init `gh-pages`, force-push, poll `gh api repos/artemiz007/AETHER-CV/pages/builds/latest`.
