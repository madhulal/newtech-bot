import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/node-sqlite";
import * as schema from "./schema.ts";

function randomPassword(): string {
  return randomBytes(9).toString("base64url");
}

const dbPath = process.env.DATABASE_PATH ?? "./data/quote-aggregator.db";
mkdirSync(dirname(dbPath), { recursive: true });

using sqlite = new DatabaseSync(dbPath);
const applySchemaPath = join(import.meta.dirname, "applySchema.sql");
sqlite.exec(readFileSync(applySchemaPath, "utf-8"));

const db = drizzle({ client: sqlite, schema });

// NOSONAR(typescript:S2068): not a hardcoded credential — read from env or
// generated fresh via randomPassword() above; printed once, never stored
// in plaintext (see §11 of SPEC.md).
const brokerPassword = process.env.SEED_BROKER_PASSWORD ?? randomPassword();
const managerPassword = process.env.SEED_MANAGER_PASSWORD ?? randomPassword();

const brokerUserId = randomUUID();
const managerUserId = randomUUID();

await db.insert(schema.users).values([
  {
    id: brokerUserId,
    email: "broker@newtech-demo.local",
    name: "Demo Broker",
    userType: "staff",
    passwordHash: await bcrypt.hash(brokerPassword, 10),
  },
  {
    id: managerUserId,
    email: "manager@newtech-demo.local",
    name: "Demo Manager",
    userType: "staff",
    passwordHash: await bcrypt.hash(managerPassword, 10),
  },
]);

await db.insert(schema.staff).values([
  { id: randomUUID(), userId: brokerUserId, role: "broker" },
  { id: randomUUID(), userId: managerUserId, role: "manager" },
]);

await db.insert(schema.customers).values([
  {
    id: randomUUID(),
    phone: "0501234567",
    fullName: "Fatima Al Mansoori",
    dateOfBirth: "1988-03-14",
    email: "fatima.almansoori@example.com",
  },
  {
    id: randomUUID(),
    phone: "0559876543",
    fullName: "Omar Khalid",
    dateOfBirth: "1979-11-02",
    email: "omar.khalid@example.com",
  },
]);

console.log("Seed complete.");
console.log("");
console.log("Demo broker login:");
console.log("  email:    broker@newtech-demo.local");
if (process.env.SEED_BROKER_PASSWORD) {
  console.log("  password: (from SEED_BROKER_PASSWORD)");
} else {
  console.log(`  password: ${brokerPassword}`);
}
console.log("");
console.log("Demo manager login:");
console.log("  email:    manager@newtech-demo.local");
if (process.env.SEED_MANAGER_PASSWORD) {
  console.log("  password: (from SEED_MANAGER_PASSWORD)");
} else {
  console.log(`  password: ${managerPassword}`);
}
