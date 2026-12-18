import type { MetadataRoute } from "next";

// Emitted as a static /manifest.webmanifest by `next build` (output: "export").
export const dynamic = "force-static";

// NEXT_PUBLIC_BASE_PATH is only set for subpath hosting (GitHub Pages project site, e.g. "/AETHER-CV").
// Every URL in the manifest is prefixed so start_url, scope and icons resolve under the subpath.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

/**
 * Web App Manifest for Chromium installability (Chrome, Edge, Chrome for
 * Android). The exported site lives at `${basePath}/`, so:
 *   start_url / scope / id = `${basePath}/`   (the installed app opens the studio)
 *   icons                  = `${basePath}/icons/...`
 * Registration in the app: see `src/components/PwaRegistrar.tsx` + `public/sw.js`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${basePath}/`,
    name: "AETHER // CV",
    short_name: "AETHER CV",
    description:
      "A futuristic, telemetry-driven resume studio with live layouts, ATS analysis and crisp PDF export. Works offline; resume data stays in this browser.",
    lang: "en",
    dir: "ltr",
    start_url: `${basePath}/`,
    scope: `${basePath}/`,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0b1020",
    theme_color: "#0b1020",
    categories: ["productivity", "business", "utilities"],
    icons: [
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-maskable-192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: `${basePath}/icons/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
