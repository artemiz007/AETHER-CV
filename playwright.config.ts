import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke test for the exported static site in `out/`.
 * Build first (`npm run build`), then run `npm run test:e2e`.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chrome",
      // Installed Chrome: present on Windows/macOS dev machines and on GitHub-hosted runners.
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: "node scripts/serve-out.mjs 4173 out",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
