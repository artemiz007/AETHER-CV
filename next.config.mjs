/** @type {import('next').NextConfig} */
// NEXT_PUBLIC_BASE_PATH is only set for subpath hosting such as GitHub Pages
// project sites (e.g. "/AETHER-CV"). It stays empty for local dev and root hosting.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  basePath: basePath || undefined,
};

export default nextConfig;
