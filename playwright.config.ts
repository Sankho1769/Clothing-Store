import { defineConfig, devices } from "@playwright/test";
import crypto from "node:crypto";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60 * 1000,
  expect: {
    timeout: 10000,
  },
  workers: 2,
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 5"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testMatch: /hero-visual-regression\.spec\.ts/,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: /hero-visual-regression\.spec\.ts/,
    },
  ],
  webServer: {
    command: "npm run start -- -p 3000",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120 * 1000,
    env: {
      ZEQUEE_ALLOW_LOCAL_E2E_DB: "true",
      ZEQUEE_E2E_HARNESS: "playwright-local",
      ZEQUEE_DEPLOYMENT_STAGE: "local-e2e",
      ZEQUEE_REQUIRE_POSTGRES: "false",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      // Ephemeral secret for the isolated local E2E server only.
      JWT_SECRET: crypto.randomBytes(32).toString("hex"),
      POSTGRES_DIRECT_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
      POSTGRES_POOLER_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
      POSTGRES_ADMIN_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
      POSTGRES_WORKER_URL: "[LOCAL_E2E_PGLITE_PLACEHOLDER]",
    },
  },
});
