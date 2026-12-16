import { defineConfig, devices } from "@playwright/test";

const { CI, E2E_BASE_URL, E2E_HAPPY } = process.env;

// Runs against production by default — these specs are read-only smoke checks
// of the live lead funnel. Override for a local/preview build:
//   E2E_BASE_URL=http://localhost:4321 npx playwright test
// E2E_HAPPY=1 adds the full submission, for test builds only (BUILD_PROFILE=test).
export default defineConfig({
  testDir: "./e2e",
  // A full submission needs a test build, so it is left out unless asked for.
  testIgnore: E2E_HAPPY === "1" ? [] : ["happy-path.spec.ts"],
  fullyParallel: true,
  retries: CI ? 1 : 0,
  reporter: CI ? "github" : "list",
  // The live page's `load` event can take 20s+ (large hero art, Turnstile CDN
  // script), so specs navigate on domcontentloaded and get a roomier budget.
  timeout: 60_000,
  use: {
    baseURL: E2E_BASE_URL ?? "https://gr8gray.dev",
    navigationTimeout: 45_000,
    trace: "retain-on-failure",
  },
  // The iPhone project checks size, touch and user agent in Chromium. It does
  // not reproduce Safari's own rendering bugs.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-android", use: { ...devices["Pixel 7"] } },
    {
      name: "mobile-ios",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
});
