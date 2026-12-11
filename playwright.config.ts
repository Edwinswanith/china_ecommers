import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. They run against the dev server on port 3100, which
 * `npm run dev:test` points at the separate `curio_store_test` database, so
 * orders placed here never touch real data. `npm run e2e` resets that
 * database first, then runs everything.
 */
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const ADMIN_STATE = "e2e/.auth/admin.json";

export default defineConfig({
  testDir: "e2e",
  // Tests share one database, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "store", testIgnore: [/auth\.setup\.ts/, /admin\..*spec\.ts/], use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "admin", testMatch: /admin\..*spec\.ts/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], channel: "chrome", storageState: ADMIN_STATE } },
  ],
  webServer: {
    command: "npm run dev:test",
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
