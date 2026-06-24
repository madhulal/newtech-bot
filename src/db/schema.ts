import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Auth core — shared by staff and customers, shaped to match the Auth.js Drizzle adapter.

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  image: text("image"),
  emailVerified: integer("emailVerified", { mode: "timestamp_ms" }),
  // nullable: an OAuth-only user, or a customer who never signs up, has no password.
  passwordHash: text("passwordHash"),
  userType: text("userType", { enum: ["staff", "customer"] }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
});

// No `sessions` table — JWT strategy doesn't need one.
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
});

// Domain profiles — decoupled from auth so staff/customer fields never pollute `users`.

export const staff = sqliteTable("staff", {
  id: text("id").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role", { enum: ["broker", "manager"] }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
});

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  // nullable: most customers today have no login at all. Linking this to a new
  // `users` row when they sign up is the entire self-service portal migration.
  userId: text("userId").references(() => users.id, { onDelete: "set null" }),
  phone: text("phone").notNull().unique(),
  fullName: text("fullName").notNull(),
  dateOfBirth: text("dateOfBirth").notNull(),
  email: text("email"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
});

// Domain tables

export const quoteRequests = sqliteTable("quoteRequests", {
  id: text("id").primaryKey(),
  customerId: text("customerId")
    .notNull()
    .references(() => customers.id),
  staffId: text("staffId")
    .notNull()
    .references(() => staff.id),
  productType: text("productType").notNull().default("individual_health"),
  requestData: text("requestData").notNull(),
  version: integer("version").notNull().default(1),
  parentRequestId: text("parentRequestId"),
  status: text("status", { enum: ["pending", "complete"] })
    .notNull()
    .default("pending"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
});

export const quoteResults = sqliteTable("quoteResults", {
  id: text("id").primaryKey(),
  requestId: text("requestId")
    .notNull()
    .references(() => quoteRequests.id),
  insurerCode: text("insurerCode").notNull(),
  insurerName: text("insurerName").notNull(),
  tierUsed: text("tierUsed", { enum: ["api", "rpa", "agentic", "manual"] }).notNull(),
  status: text("status", { enum: ["success", "needs_review", "failed"] }).notNull(),
  normalizedData: text("normalizedData").notNull(),
  rawExcerpt: text("rawExcerpt"),
  isRecommended: integer("isRecommended", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("createdAt", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
});

export const auditLog = sqliteTable("auditLog", {
  id: text("id").primaryKey(),
  timestamp: integer("timestamp", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch('subsec') * 1000)`),
  staffId: text("staffId").references(() => staff.id),
  action: text("action").notNull(),
  requestId: text("requestId"),
  // Redacted before write — see src/services/piiRedaction.ts. Never write raw PII here.
  details: text("details"),
});
