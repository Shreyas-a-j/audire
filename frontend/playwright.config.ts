import { defineConfig } from "@playwright/test";
if (process.env.AUDIRE_QA_ISOLATED !== "1")
  throw new Error(
    "E2E writes require AUDIRE_QA_ISOLATED=1 and a separate disposable QA stack. Never target the user's persistent demo.",
  );
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 10000 },
  testIgnore: [
    ...(process.env.AUDIRE_QA_RESTART === "1" ? [] : ["**/restart.spec.ts"]),
    ...(process.env.AUDIRE_QA_PILOT === "1" ? [] : ["**/pilot.spec.ts"]),
  ],
  outputDir: process.env.AUDIRE_QA_OUTPUT ?? "/tmp/audire-phase8-playwright",
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile:
          process.env.AUDIRE_QA_RESULTS ??
          "/tmp/audire-phase8-playwright-results.json",
      },
    ],
  ],
  use: {
    baseURL: process.env.AUDIRE_BASE_URL ?? "http://localhost:3000",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
