import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-sqlite";
import * as schema from "./schema";

const dbPath = process.env.DATABASE_PATH ?? "./data/quote-aggregator.db";
mkdirSync(dirname(dbPath), { recursive: true });

const sqlite = new DatabaseSync(dbPath);

// PRODUCTION TODO: SQLite is fine for the PoC; production should migrate to
// Postgres. The schema is written in Drizzle's schema builder specifically so
// this migration is a driver/dialect change, not a redesign.
const currentDir = dirname(fileURLToPath(import.meta.url));
const applySchemaPath = join(currentDir, "applySchema.sql");
sqlite.exec(readFileSync(applySchemaPath, "utf-8"));

export const db = drizzle({ client: sqlite, schema });
