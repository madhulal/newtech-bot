# Quote Aggregator PoC — Build Specification

**Audience:** this document is written to be handed directly to Claude Code (or another coding agent) as a build brief. It assumes no prior context beyond what's written here.

## 1. Context & problem statement

NewTech Insurance Brokers LLC is a UAE-based insurance broker. Their staff currently get a quote for a client by logging into each insurance provider's portal separately, manually re-entering the same customer/risk details into each one, downloading a quote (usually a PDF), and comparing them by hand before recommending one to the client. This is slow and repetitive — the goal is to automate it.

This is an **internal staff tool**, not a customer-facing product, although the auth model is deliberately built to extend to a customer-facing self-service portal later (§5) — that portal itself is not being built now.

Initial insurers in scope: **Qatar Insurance (QIC), Orient Insurance, Takaful Emarat, MedGulf, United Fidelity.** Initial product line: **Individual Health**. (Individual Motor and Small Contractor All Risk are coming later — see §6.3 for why the design must anticipate this without building it yet.)

None of the five insurers' real systems are integrated in this PoC (API access hasn't been confirmed with any of them yet). The PoC proves the **architecture** using simulated connectors that stand in for a real insurer.

## 2. Goals and non-goals

**Goals for this build:**
- Prove the orchestration pattern: one intake form fans out to multiple insurer connectors in parallel.
- Prove the connector abstraction: every connector exposes the same interface regardless of how it gets a quote underneath (API call vs. browser automation vs. manual).
- Prove normalization: wildly different insurer output becomes one comparable shape.
- Build a real, usable staff workflow: login, intake (with customer autofill), comparison, resubmit-with-changes, history, audit trail.
- Build the auth model so that a future customer-facing login is an *addition*, not a redesign.

**Explicit non-goals (do not build):**
- Real connections to QIC, Orient, Takaful Emarat, MedGulf, or United Fidelity. Use simulated connectors (§9).
- A real AI/agentic browser-automation tier. Stub it (§9.3) — do not wire up an actual LLM agent or real browser control.
- A customer-facing self-service portal UI. The data model must support it later (§5) but no customer-facing pages, sign-up flow, or routes exist now.
- A specific OAuth provider wired up end-to-end. Architect for OAuth generically (§6.1) — do not hardcode Microsoft, Google, or any other provider as required, since NewTech hasn't confirmed which one they'll use.
- Production infrastructure: no real secrets vault, no real job queue/worker infra, no real monitoring stack. These get explicit stub points instead (§10).

## 3. Tech stack

| Concern | Choice |
|---|---|
| Framework | **Next.js (App Router)** — both the UI and the API live in one app. Use Route Handlers (`app/api/**/route.ts`) for everything in the API contract (§7) so it stays easy to test independently of React rendering. |
| Runtime | **Node.js 24.x (LTS** as of October 2025 — current, supported choice). See §3a for the specific Node 24 features this spec relies on. |
| Package manager | pnpm |
| Language | TypeScript, `strict: true` |
| Database | SQLite for this PoC (file-based, zero infra). **Drizzle ORM via the `drizzle-orm/node-sqlite` driver**, wrapping Node's built-in `node:sqlite` directly — no native compilation, no extra dependency for the driver itself. See §3a for a real gotcha with this combination and how to work around it. Document in the README that production should migrate to Postgres — the schema is written so that's a driver/dialect change, not a redesign. |
| Auth | **Auth.js (`next-auth` v5)** with `@auth/drizzle-adapter`, **JWT session strategy** (not database sessions — see §6.1 for why this is close to a requirement, not just a preference), Credentials provider as the only login path guaranteed to work out of the box, OAuth providers wired generically (§6.1) |
| Validation | Zod for all request input, and for the Auth.js Credentials `authorize()` input |
| Password hashing | `bcryptjs` (pure JS, no native build step) |
| Unit testing | **Vitest** |
| Linting & formatting | **Biome** (`biome.json` — replaces ESLint+Prettier entirely). Biome does not type-check — keep a separate `pnpm typecheck` script (`tsc --noEmit`) and run it in CI alongside lint. |
| Code quality / security scanning | **SonarQube/SonarCloud** — include `sonar-project.properties`; quality gate: no new blocker/critical issues, meaningful coverage on `src/services/**` |
| CI (document, don't necessarily wire up) | GitHub Actions: `pnpm install` → `pnpm typecheck` → `pnpm biome ci` → `pnpm test -- --coverage` → sonar-scanner |

Run scripts expected in `package.json`: `dev`, `build`, `start`, `test`, `test:coverage`, `lint`, `lint:fix`, `typecheck`, `db:seed`. Pin `"engines": { "node": ">=24.0.0" }` in `package.json`.

**Note for whoever implements this:** Auth.js v5 is the correct major version for the App Router (it has first-class support for it; v4 predates App Router and should not be used). Verify the current stable/RC status of `next-auth@5` and `@auth/drizzle-adapter` at implementation time and pin a real version — don't trust an exact version number written in a spec document.

### 3a. Node.js 24 features this spec actually relies on

Don't just bump the version number — these are the concrete things Node 24 changes for this project:

- **`node:sqlite` no longer needs a flag.** It shipped experimental behind `--experimental-sqlite` in Node 22; by the Node 24.x line it runs without any flag (still marked experimental/release-candidate, not "stable" — fine for a PoC, call this out explicitly if this is ever extended toward production on SQLite rather than migrating to Postgres as planned).
- **Drizzle Kit gotcha:** `drizzle-orm/node-sqlite` works fine for the app's actual queries, but **`drizzle-kit` (the CLI used for `generate`/`push`) does not currently support `node:sqlite` as a connection target** — it only connects via `better-sqlite3`, `bun`, `@libsql/client`, or `@tursodatabase/database`. Workaround for this PoC: don't rely on `drizzle-kit push`. Write the schema once as a plain `.sql` file and apply it with `db.exec()` on startup (the same pattern used successfully in an earlier PoC in this series) — this sidesteps the gap entirely, since Drizzle's query builder doesn't care how the tables got created. Still define the schema in `src/db/schema.ts` using Drizzle's schema builder, both because the adapter needs it and because it's the source of truth for TypeScript types — just don't expect `drizzle-kit push` to run against it in this PoC. Production-on-Postgres should adopt `drizzle-kit` properly, since this gap is specific to the `node:sqlite` driver.
- **Native TypeScript execution for scripts (not the app).** Node has supported running `.ts` files directly since 22.6 (type-stripping only, no type-checking), unflagged for plain erasable syntax since 23.6, and this continues in 24. Use it for `db:seed`: `"db:seed": "node src/db/seed.ts"` — no `tsx` or `ts-node` dependency needed. (This doesn't affect the Next.js app itself, which has its own build pipeline — it's specifically useful for standalone scripts like the seed script.) Keep the seed script free of enums/namespaces, which need an extra flag to strip.
- **`using` for deterministic cleanup.** Node 24 ships ES2025 explicit resource management. Worth using for anything that opens a resource that must be closed — most relevantly the SQLite connection in scripts: `using db = new DatabaseSync(path)` closes it automatically at the end of the block, including on a thrown error. Requires `"lib": ["ES2025"]` (or later) in `tsconfig.json`.
- **`AsyncLocalStorage` is faster by default (`AsyncContextFrame`).** Worth using deliberately, not just benefiting from passively: have the orchestrator set a request-scoped trace ID in `AsyncLocalStorage` before fanning out to connectors, and have `piiRedaction`/`auditLog` read it back automatically instead of threading a `traceId` parameter through every function signature. This is optional polish, not required for the acceptance criteria in §13, but it's a genuinely good fit given how much this project cares about audit correlation.
- **`fetch()` respects `NODE_USE_ENV_PROXY`.** Minor, but worth a one-line README mention if this is ever deployed behind a corporate proxy.

## 4. Architecture overview

```
Staff (browser)
   │
   ▼
Next.js App Router
   │
   ├── middleware.ts — edge-safe route protection, using auth.config.ts (no DB access here)
   ├── app/api/auth/[...nextauth]/route.ts — Auth.js handlers (credentials + any configured OAuth)
   ├── app/api/customers/lookup, app/api/quotes/**, app/api/admin/** — Route Handlers
   │
   ▼
Orchestrator
   │  fans out to every active connector in parallel
   ▼
Insurer Connector (one per insurer) — same interface for all:
   getQuote(request) → NormalizedQuoteResult
   │
   ├── Tier 1: scripted/API attempt (the only tier actually implemented for the PoC's simulated connectors)
   ├── Tier 2: agentic browser-control fallback — STUBBED, not implemented (§9.3)
   └── Tier 3: flagged for manual staff review — implemented as a real status, not a stub
   │
   ▼
Normalizer — maps each connector's raw result into one common shape
   │
   ▼
SQLite (quoteRequests, quoteResults) ← Audit log (every write, redacted)
   │
   ▼
Comparison dashboard (staff reviews, recommends, or resubmits with changes)
```

The single most important property to preserve: **the orchestrator, the normalizer, and every UI component must be completely unaware of whether a given connector used an API, a browser, or returned "needs manual review."** They only ever see `NormalizedQuoteResult`. This is what makes it possible to swap a simulated connector for a real one later without touching anything else.

## 5. Data model

Write this as a Drizzle schema (`src/db/schema.ts`), not raw SQL — this is the source of truth for TypeScript types and what the Auth.js adapter binds to. (Note: applying that schema to the actual database file goes through the plain-SQL workaround in §3a, not `drizzle-kit push` — the schema *definition* and the schema *application* are deliberately separate steps in this PoC.) The shape:

**Auth core — shared by staff and customers, shaped to match what Auth.js's Drizzle adapter expects:**

- **`users`** — `id, email, name, image, emailVerified, passwordHash (nullable), userType ('staff' | 'customer'), createdAt`
  *`passwordHash` is nullable because an OAuth-only user, or a customer who never signs up at all, has none.*
- **`accounts`** — Auth.js standard shape: `id, userId (FK), type, provider, providerAccountId, refresh_token, access_token, expires_at, token_type, scope, id_token, session_state`. This table is what makes OAuth linkage possible later without any other schema change — wire it up now even though no OAuth provider is configured yet.
  *No `sessions` table — JWT strategy doesn't need one (see §6.1).*

**Domain profiles — decoupled from auth on purpose, so staff-specific and customer-specific fields never pollute `users`:**

- **`staff`** — `id, userId (FK, required — every staff member has a login), role ('broker' | 'manager'), createdAt`
- **`customers`** — `id, userId (FK, NULLABLE — most customers today have no login at all), phone (unique), fullName, dateOfBirth, email, createdAt`
  *This nullable FK is the entire reason this refactor is worth doing now: the future self-service portal is "link an existing `customers` row to a new `users` row when they sign up," not a migration.*

**Domain tables (unchanged in shape from the original design):**

- **`quoteRequests`** — `id, customerId (FK → customers.id), staffId (FK → staff.id), productType (default 'individual_health'), requestData (JSON text), version (default 1), parentRequestId (FK, nullable, self-reference), status ('pending' | 'complete'), createdAt`
- **`quoteResults`** — `id, requestId (FK), insurerCode, insurerName, tierUsed ('api' | 'rpa' | 'agentic' | 'manual'), status ('success' | 'needs_review' | 'failed'), normalizedData (JSON text), rawExcerpt (redacted text), isRecommended (boolean, default false), createdAt`
- **`auditLog`** — `id, timestamp, staffId (FK, nullable), action (text), requestId (nullable), details (JSON text, redacted before write)`

Note `quoteRequests.staffId` references the `staff` profile table, not `users` directly — domain tables should depend on domain profiles, not reach into the auth core. `staff.userId` is the only bridge between the two worlds.

### Core TypeScript contracts

```typescript
// The shape every product type's intake form produces. Only individual_health
// is implemented now, but the type is a union on purpose so adding
// individual_motor or small_contractor_all_risk later is additive, not a
// breaking change.
type QuoteRequestData =
  | {
      productType: "individual_health";
      applicant: {
        fullName: string;
        dateOfBirth: string; // ISO date
        phone: string;
        email?: string;
      };
      coverage: {
        tier: "basic" | "standard" | "premium";
        sumInsuredAed: number;
        dependents: number;
        preExistingConditions: boolean;
        preExistingDetails?: string;
        smoker: boolean;
      };
    };
  // Future: | { productType: "individual_motor"; ... }
  // Future: | { productType: "small_contractor_all_risk"; ... }

interface NormalizedQuoteResult {
  insurerCode: string;
  insurerName: string;
  tierUsed: "api" | "rpa" | "agentic" | "manual";
  status: "success" | "needs_review" | "failed";
  premiumAed?: number;
  coverageSummary?: string;
  deductibleAed?: number;
  validityDays?: number;
  rawExcerpt?: string; // short, PII-redacted excerpt for audit display
}

interface InsurerConnector {
  code: string; // e.g. "QIC_SIM"
  name: string; // e.g. "Qatar Insurance (simulated)"
  getQuote(request: QuoteRequestData): Promise<NormalizedQuoteResult>;
}
```

## 6. Functional requirements

### 6.1 Authentication

- **Library:** Auth.js v5 (`next-auth`), **JWT session strategy** — not database sessions.
  - *Why JWT, concretely:* (a) it avoids a database round-trip to validate a session on every request, which matters more than usual given a likely edge/serverless deployment target; (b) Auth.js's Credentials provider — our only guaranteed-working login path — **only supports JWT sessions**, not database sessions, so this is close to a constraint, not just a preference.
  - *Tradeoff to document plainly, not hide:* a forcibly-revoked staff member's token remains valid until it expires, since there's no server-side session row to delete. Mitigate with a short expiry (e.g. a few hours) plus refresh, and leave a `// PRODUCTION TODO:` noting that a denylist (e.g. a `revokedTokens` check by `userType`/`userId` + issued-at time) is the usual fix if instant revocation becomes a real requirement.
- **Config split (the officially recommended v5 pattern, and it matters here specifically because of middleware):**
  - `auth.config.ts` — edge-safe: the `providers` list and an `authorized` callback for route protection. No database imports here, so `middleware.ts` can use it on the edge runtime.
  - `auth.ts` — imports the config, adds the Drizzle adapter, the Credentials provider's `authorize()` function (bcrypt-compares against `users.passwordHash` — this needs DB access, hence it's separated from the edge-safe config), and `jwt`/`session` callbacks that copy `userType` and (for staff) `role` onto the token so the rest of the app can read them without an extra query.
- **OAuth, architected generically, not wired to a specific provider:** add providers to the `providers` array conditionally, based on environment variable presence:
  ```typescript
  const providers: Provider[] = [Credentials({ /* ... */ })];
  if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
    providers.push(Google({ /* ... */ }));
  }
  // Same pattern for Microsoft Entra ID, or any future provider.
  ```
  This way the login page never shows a "Sign in with X" button that quietly does nothing — it only appears once real credentials are supplied. Document this pattern clearly in the README so adding a real provider later is "set two env vars," not "write code."
- **`middleware.ts`** protects every route except `/login` and the Auth.js API routes themselves, redirecting unauthenticated requests to `/login`.
- Seed script creates two demo `users` + linked `staff` rows: one `broker`, one `manager` (see §11 for credentials convention).

### 6.2 Customer lookup / autofill
- On the new-request form, a phone number field with a "Look up" action, hitting `GET /api/customers/lookup?phone=`.
- If a `customers` row matches, autofill name/DOB/email and show an "existing customer" indicator.
- If no match, staff fills the form manually; submitting creates a new `customers` row (with `userId: null` — this customer still has no login).

### 6.3 New quote request (Individual Health)
- Form fields per the `individual_health` shape in §5.
- On submit: create a `quoteRequests` row (`version: 1`, `parentRequestId: null`), then call the orchestrator.
- Build the form schema/validation so adding a second product type later means adding a new Zod schema and a new form component, not editing this one. Don't hardcode "health" assumptions into the orchestrator or normalizer — they take `productType` as a parameter they pass through, even though only one value exists today.

### 6.4 Orchestration
- Given `quoteRequestData`, call every **active** connector (§9) concurrently (`Promise.allSettled`, not `Promise.all` — one connector failing must not break the others).
- Persist one `quoteResults` row per connector response.
- Mark the parent `quoteRequests.status` as `complete` once all connectors have resolved.

### 6.5 Comparison view
- Show all `quoteResults` for a request side by side: insurer, premium, coverage summary, deductible, status, which tier handled it.
- A `needs_review` result should be visually distinct, not just another row.
- A "Mark as recommended" action on one result (sets `isRecommended`, writes an audit entry).

### 6.6 Resubmit with modifications
- From a comparison view, "Resubmit with changes" opens the intake form pre-filled with the original request's data.
- On submit, create a **new** `quoteRequests` row: `version = parent.version + 1`, `parentRequestId = parent.id`, same `customerId`. Re-run orchestration.
- The history view (§6.7) must visually show the version chain (e.g., "v2 of request #14").

### 6.7 History
- A list of past requests, filterable by customer phone or name.
- Each entry shows status, date, how many insurers responded, and links into the comparison view. Version chains should be visually grouped or cross-linked.
- *(RBAC note: every logged-in staff member can see every request in this PoC — see the role comment in §5. Don't build per-broker filtering yet.)*

### 6.8 Audit log
- Every meaningful action (login, quote submitted, quote resubmitted, recommendation marked, admin log viewed) writes an `auditLog` row.
- All free-text fields go through a redaction step before being written — reuse the pattern from the earlier chatbot PoC: structured PII fields (name, phone, email) get masked; free-text fields get pattern-scrubbed (emails, phone numbers, Emirates ID format) before truncation. Build `src/services/piiRedaction.ts` as its own tested module.
- A manager-only view (`role === 'manager'`) lists recent audit entries — this is the one place RBAC *should* be enforced now, since it's a natural, low-effort boundary.

## 7. API contract

| Method | Path | Purpose |
|---|---|---|
| * | `/api/auth/[...nextauth]` | Auth.js handlers — credentials sign-in, and any configured OAuth |
| GET | `/api/customers/lookup?phone=` | Returns matching customer or 404 |
| POST | `/api/quotes` | Create a new quote request (optionally with `parentRequestId`, for resubmits), triggers orchestration |
| GET | `/api/quotes` | List requests (history), supports `?phone=` or `?customerName=` filter |
| GET | `/api/quotes/:id` | Full detail: request data + all results |
| POST | `/api/quotes/:id/results/:resultId/recommend` | Mark a result as recommended |
| GET | `/api/admin/audit` | Manager-only: recent audit log entries |

All POST bodies validated with Zod; invalid input returns 400 with the Zod issue list, not a generic 500. Every route except the Auth.js routes and `/api/customers/lookup` reads the session via `auth()` and rejects with 401 if absent.

## 8. Non-functional requirements

- **Security:** security headers via `next.config.js` (or middleware), rate limiting on auth and quote-submission routes (an in-memory limiter is fine for the PoC; comment that a multi-instance deployment needs a shared store like Upstash Redis), Zod validation on every input, no secrets in code (`.env` + `.env.example`, `.gitignore`'d).
- **Code quality:** TypeScript `strict: true`, no `any` without a `// justified:` comment, Biome's recommended rule set enabled, zero Biome errors at commit.
- **Testing:** unit tests (Vitest) for: `piiRedaction.ts`, the normalizer, both simulated connectors, the resubmit-versioning logic, the Zod schemas (valid + invalid cases), and the Credentials `authorize()` function (mock the DB). Every branch in the redaction and normalization logic should have a test.
- **SonarQube:** `sonar-project.properties` pointing at `src` and `app`, with coverage report paths wired from Vitest's coverage output.

## 9. Simulated insurer connectors

Build **two** connectors, intentionally different in character, both implementing `InsurerConnector`:

1. **`QIC_SIM`** — styled as the "API-style" insurer. Resolves quickly (~300-800ms simulated latency), returns clean structured data every time, status is always `success`.
2. **`TAKAFUL_EMARAT_SIM`** — styled as the "portal/RPA-style" insurer. Resolves slowly (~3-6 second simulated latency), and occasionally (~1 in 5 calls) returns `status: "needs_review"` instead of a clean result, to demonstrate graceful degradation.

Both connectors should compute a plausible premium from the request data (a simple function of `sumInsuredAed`, `tier`, dependents, smoker, pre-existing conditions) so the comparison view shows genuinely different numbers — don't return identical hardcoded values.

### 9.1 Connector registry
`src/services/connectors/index.ts` exports the list of active connectors. Adding a third connector should mean writing one new file and adding one line here.

### 9.2 Tier 1 only, for real
Both simulated connectors only implement Tier 1 — there's no real "API vs RPA" code path difference under the hood, just different timing/reliability characteristics. Do not build real browser automation against fake portals.

### 9.3 Tier 2 (agentic) — stub only
Create `src/services/escalation.ts`:

```typescript
async function attemptAgenticFallback(
  insurerCode: string,
  request: QuoteRequestData
): Promise<NormalizedQuoteResult> {
  // PRODUCTION TODO: this is where an agentic browser-control attempt would
  // go (e.g. Claude's computer-use tool, or Claude driving Playwright via
  // MCP) when a Tier 1 scripted/API attempt fails. Not implemented in this
  // PoC. Any real implementation MUST capture screenshots and the model's
  // reasoning alongside the action log — for a CBUAE-regulated broker, "an
  // AI decided what to click" needs a stronger audit trail than "a script
  // ran line 47." Run in an isolated, minimal-privilege environment. Never
  // pass raw insurer credentials through a prompt.
  throw new Error("Tier 2 (agentic fallback) is not implemented in this PoC.");
}
```
Wire it into the orchestrator's error-handling path conceptually, but since neither simulated connector throws in a way that should trigger it, it's fine if it's never actually invoked.

## 10. Production-readiness markers

Every item below should exist as a clearly visible `// PRODUCTION TODO:` comment at the relevant point in the code:

- **Auth revocation:** JWT sessions can't be killed server-side instantly (§6.1) — comment the denylist/short-expiry mitigation.
- **OAuth:** no provider is wired with real credentials — comment exactly which env vars activate Google/Microsoft/etc. once NewTech confirms one.
- **Secrets:** env vars are fine for the PoC; comment that production needs a real vault (AWS Secrets Manager / Azure Key Vault / HashiCorp Vault).
- **Orchestration:** `Promise.allSettled` fan-out is fine for the PoC's scale; comment that production needs a real job queue (BullMQ/Redis) for retries, backoff, and surviving a restart mid-request.
- **Database:** SQLite is fine for the PoC; comment the Postgres migration path.
- **Rate limiting:** in-memory is fine for one instance; comment the shared-store requirement for multi-instance deployment.
- **Monitoring:** comment where per-connector success-rate/latency metrics would be emitted.
- **RBAC:** comment that `role` should drive real visibility scoping beyond just the admin/audit gate.

## 11. Seed data & demo credentials

- Seed script creates 2 `users`+`staff` rows (one broker, one manager) and 2 sample `customers` with phone numbers, so the lookup feature has something real to find.
- Do not commit a hardcoded password string that looks like a real secret. Either generate a random password at seed time and print it once to the console, or read seed credentials from `.env` (documented in `.env.example`).

## 12. Suggested project structure

```
quote-aggregator/
  app/
    login/page.tsx
    (dashboard)/
      page.tsx                       (new quote request)
      history/page.tsx
      quotes/[id]/page.tsx           (comparison view)
      admin/audit/page.tsx
    api/
      auth/[...nextauth]/route.ts
      customers/lookup/route.ts
      quotes/route.ts
      quotes/[id]/route.ts
      quotes/[id]/results/[resultId]/recommend/route.ts
      admin/audit/route.ts
    layout.tsx
  src/
    auth.config.ts                  (edge-safe Auth.js config)
    auth.ts                         (full Auth.js config + adapter)
    db/
      schema.ts                      (Drizzle schema — types + adapter binding)
      applySchema.sql                (plain DDL — see §3a for why this exists separately)
      client.ts
      seed.ts
    services/
      piiRedaction.ts
      normalizer.ts
      orchestrator.ts
      escalation.ts                 (Tier 2 stub, §9.3)
      connectors/
        types.ts                    (InsurerConnector, NormalizedQuoteResult)
        qicSim.ts
        takafulEmaratSim.ts
        index.ts                    (registry)
      productSchemas/
        individualHealth.ts         (Zod schema + form field metadata)
  middleware.ts
  tests/
    piiRedaction.test.ts
    normalizer.test.ts
    connectors.test.ts
    orchestrator.test.ts
    auth.test.ts
  biome.json
  sonar-project.properties
  vitest.config.ts
  tsconfig.json
  next.config.js
  .env.example
  README.md
```

## 13. Acceptance criteria

The build is done when all of the following are true:
1. `pnpm install && pnpm db:seed && pnpm dev` starts the app with no errors.
2. Logging in as the seeded broker via the Credentials form works; no OAuth button appears unless its env vars are set.
3. Looking up `0501234567` autofills an existing customer.
4. Submitting a new Individual Health request returns results from both simulated connectors, visibly different in latency and (sometimes) in `TAKAFUL_EMARAT_SIM`'s `needs_review` status.
5. Resubmitting with a changed `sumInsuredAed` creates a visibly linked v2 request with a different premium.
6. The history view shows past requests and version chains.
7. The manager-only audit view shows redacted log entries — no raw phone numbers, emails, or full names in `details`.
8. `pnpm lint` and `pnpm test` both pass clean.
9. Every item in §10 exists as a `// PRODUCTION TODO:` comment, findable via `grep -r "PRODUCTION TODO"`.
10. A staff member logged out (session cookie cleared) cannot reach any route except `/login`.

## 14. Explicitly out of scope (future enhancements, do not build now)

- Customer self-service login and portal UI. The auth model (§5) is specifically designed so this is "add a sign-up flow that links a `customers` row to a new `users` row, then build customer-facing pages" — not a redesign. Worth a one-paragraph design note in the README confirming this, but no UI, routes, or sign-up flow now.
- A real, working OAuth provider. Architecture supports adding one via env vars (§6.1); none is configured.
- Real connections to any of the five named insurers.
- A real Tier 2 agentic implementation.
- Individual Motor and Small Contractor All Risk product types (the type system anticipates them per §5, but no forms/schemas/connectors for them yet).
