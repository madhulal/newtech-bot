import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, PORT, TEST_DB_PATH } from "./e2e/credentials";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_PATH: TEST_DB_PATH,
      AUTH_SECRET: "e2e-test-secret-not-for-production-use-only",
      // Override .env's NEXTAUTH_URL (defaults to port 3000) so Auth.js
      // redirects land on this test server's port instead.
      NEXTAUTH_URL: BASE_URL,
      AUTH_URL: BASE_URL,
    },
  },
});
