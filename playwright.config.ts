import { defineConfig, devices } from "@playwright/test";

import { testDatabaseUrl } from "./tests/integration/test-database";

const PORT = 3100;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  // WebKit can be flaky on CI runners; allow one retry there only.
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 8"] } },
    { name: "iphone", use: { ...devices["iPhone 16"] } },
  ],
  webServer: {
    // End-to-end tests run against a production build backed by the test
    // database, migrated first. Explicit env vars win over .env files.
    command: `npm run db:migrate && npm run build && npm run start -- --port ${PORT}`,
    env: { DATABASE_URL: testDatabaseUrl() },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
