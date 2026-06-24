-- Plain DDL applied via db.exec() on startup, because drizzle-kit does not
-- support node:sqlite as a connection target (see CLAUDE.md, non-negotiable 4).
-- This must stay in sync with src/db/schema.ts, which remains the source of
-- truth for TypeScript types and the Auth.js adapter binding.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  image TEXT,
  emailVerified INTEGER,
  passwordHash TEXT,
  userType TEXT NOT NULL CHECK (userType IN ('staff', 'customer')),
  createdAt INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
);

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  providerAccountId TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at INTEGER,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT
);

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('broker', 'manager')),
  createdAt INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  userId TEXT REFERENCES users(id) ON DELETE SET NULL,
  phone TEXT NOT NULL UNIQUE,
  fullName TEXT NOT NULL,
  dateOfBirth TEXT NOT NULL,
  email TEXT,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
);

CREATE TABLE IF NOT EXISTS quoteRequests (
  id TEXT PRIMARY KEY,
  customerId TEXT NOT NULL REFERENCES customers(id),
  staffId TEXT NOT NULL REFERENCES staff(id),
  productType TEXT NOT NULL DEFAULT 'individual_health',
  requestData TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  parentRequestId TEXT REFERENCES quoteRequests(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'complete')),
  createdAt INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
);

CREATE TABLE IF NOT EXISTS quoteResults (
  id TEXT PRIMARY KEY,
  requestId TEXT NOT NULL REFERENCES quoteRequests(id),
  insurerCode TEXT NOT NULL,
  insurerName TEXT NOT NULL,
  tierUsed TEXT NOT NULL CHECK (tierUsed IN ('api', 'rpa', 'agentic', 'manual')),
  status TEXT NOT NULL CHECK (status IN ('success', 'needs_review', 'failed')),
  normalizedData TEXT NOT NULL,
  rawExcerpt TEXT,
  isRecommended INTEGER NOT NULL DEFAULT 0,
  createdAt INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000)
);

CREATE TABLE IF NOT EXISTS auditLog (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL DEFAULT (unixepoch('subsec') * 1000),
  staffId TEXT REFERENCES staff(id),
  action TEXT NOT NULL,
  requestId TEXT,
  details TEXT
);

CREATE INDEX IF NOT EXISTS idx_quoteRequests_customerId ON quoteRequests(customerId);
CREATE INDEX IF NOT EXISTS idx_quoteRequests_parentRequestId ON quoteRequests(parentRequestId);
CREATE INDEX IF NOT EXISTS idx_quoteResults_requestId ON quoteResults(requestId);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
