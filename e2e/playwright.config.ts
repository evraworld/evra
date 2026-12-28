import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.EVRA_URL ?? "http://localhost:3000";

// Runs against the server that is already up, except in CI, which starts the production build itself.
// Serial, generous timeouts, one retry.
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  retries: 1,
  timeout: 3 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    navigationTimeout: 60_000,
    actionTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: process.env.CI ? { command: "npm --prefix .. start", url: `${baseURL}/signin`, timeout: 60_000, stdout: "pipe" } : undefined,
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 13"], browserName: "chromium" }, testMatch: /(auth-onboarding|accessibility|settings)\.spec\.ts/ },
  ],
});
