import { defineConfig } from "@playwright/test";
export default defineConfig({
  webServer: {
    command: "node scripts/serve-preview.mjs",
    cwd: import.meta.dirname,
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
  },
  testDir: "./tests/preview-e2e",
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: "/tmp/audire-preview-playwright",
  reporter: [
    ["list"],
    ["json", { outputFile: "/tmp/audire-preview-results.json" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:3100",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
