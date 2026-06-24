import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";
import {
  BASE_URL,
  BROKER_CREDENTIALS,
  BROKER_STORAGE_STATE,
  MANAGER_CREDENTIALS,
  MANAGER_STORAGE_STATE,
  TEST_DB_PATH,
} from "./credentials";

// Wipes any previous test DB and reseeds with fixed credentials so the
// Playwright suite is deterministic across runs (the demo db:seed script
// generates a random password each time, which e2e tests can't rely on).
function seedTestDatabase() {
  if (existsSync(TEST_DB_PATH)) {
    rmSync(TEST_DB_PATH);
  }

  execFileSync("node", ["--env-file-if-exists=.env", "src/db/seed.ts"], {
    env: {
      ...process.env,
      DATABASE_PATH: TEST_DB_PATH,
      SEED_BROKER_PASSWORD: BROKER_CREDENTIALS.password,
      SEED_MANAGER_PASSWORD: MANAGER_CREDENTIALS.password,
    },
    stdio: "inherit",
  });
}

// Logs in once per role via the real UI and saves the resulting session as
// Playwright storageState. Specs reuse these instead of re-submitting the
// login form per test — both for speed, and because the app's own
// rate-limited /api/auth/* route would otherwise reject a test suite that
// logs in dozens of times within its 10-requests/60s window (every direct,
// unproxied request collapses into the same rate-limit bucket — see the
// PRODUCTION TODO in src/services/rateLimit.ts).
async function saveLoginState(email: string, password: string, storageStatePath: string) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${BASE_URL}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${BASE_URL}/`);
  await page.context().storageState({ path: storageStatePath });
  await browser.close();
}

export default async function globalSetup() {
  seedTestDatabase();

  mkdirSync("e2e/.auth", { recursive: true });
  await saveLoginState(BROKER_CREDENTIALS.email, BROKER_CREDENTIALS.password, BROKER_STORAGE_STATE);
  await saveLoginState(
    MANAGER_CREDENTIALS.email,
    MANAGER_CREDENTIALS.password,
    MANAGER_STORAGE_STATE,
  );
}
