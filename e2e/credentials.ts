// Test credentials, kept separate from the random-password demo seed so
// Playwright runs are deterministic. Used by global-setup.ts (to seed the
// test DB) and by spec files that log in via the real UI (auth.spec.ts) —
// those run in a separate worker process from global-setup, so this value
// must be a stable literal, not generated at module-load time: a per-process
// random value would mismatch the hash already written to the DB.
//
// NOSONAR(typescript:S2068): not a real credential — fixture for an
// ephemeral, gitignored local SQLite file recreated by global-setup.ts on
// every run, never a real account.
export const TEST_DB_PATH = "./data/e2e-test.db";

export const PORT = 3100;
export const BASE_URL = `http://localhost:${PORT}`;

export const BROKER_STORAGE_STATE = "e2e/.auth/broker.json";
export const MANAGER_STORAGE_STATE = "e2e/.auth/manager.json";

export const BROKER_CREDENTIALS = {
  email: "broker@newtech-demo.local",
  password: "e2e-test-broker-password", // NOSONAR(typescript:S2068)
};

export const MANAGER_CREDENTIALS = {
  email: "manager@newtech-demo.local",
  password: "e2e-test-manager-password", // NOSONAR(typescript:S2068)
};

export const EXISTING_CUSTOMER_PHONE = "0501234567";
export const EXISTING_CUSTOMER_NAME = "Fatima Al Mansoori";
