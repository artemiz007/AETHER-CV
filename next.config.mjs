import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
// NEXT_PUBLIC_BASE_PATH is only set for subpath hosting such as GitHub Pages
// project sites (e.g. "/AETHER-CV"). It stays empty for local dev and root hosting.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  basePath: basePath || undefined,
  // Pin the workspace root to this project so Next ignores lockfiles in parent
  // folders (e.g. C:\Users\<name>\package-lock.json).
  outputFileTracingRoot: projectRoot,
};

export default nextConfig;
