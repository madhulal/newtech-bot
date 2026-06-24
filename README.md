# Quote Aggregator (PoC)

Internal staff tool for NewTech Insurance Brokers (UAE). One Individual Health
intake form fans out to multiple insurer connectors in parallel, normalizes
wildly different results into one comparable shape, and gives staff a
comparison/recommend/resubmit/history/audit workflow. No real insurer
integrations exist in this PoC — see [Simulated connectors](#simulated-connectors).

See [SPEC.md](SPEC.md) for the full build brief and [CLAUDE.md](CLAUDE.md) for
the architecture decisions and non-negotiables.

## Prerequisites

- Node.js >= 24 (uses `node:sqlite` and `using` for resource cleanup)
- pnpm

## Setup

```bash
pnpm install
cp .env.example .env   # then fill in AUTH_SECRET (see below)
pnpm db:seed
pnpm dev
```

Generate an `AUTH_SECRET` value with:

```bash
openssl rand -base64 32
```

`pnpm db:seed` creates the SQLite file at `./data/quote-aggregator.db`
(configurable via `DATABASE_PATH`), seeds two demo staff accounts (one
broker, one manager) and two demo customers, and prints the generated
passwords once to the console — **save them**, they aren't stored anywhere
in plaintext.

> The seed script is not idempotent. If you re-run `pnpm db:seed` against an
> existing database, it will fail on a unique-constraint error trying to
> re-insert the same demo accounts. Delete `data/quote-aggregator.db` first
> (or point `DATABASE_PATH` at a new file) to get a clean re-seed with fresh
> printed passwords.

Open `http://localhost:3000` — you'll be redirected to `/login`.

## Demo walkthrough

1. Log in as the seeded broker.
2. **New quote**: look up phone `0501234567` (autofills an existing demo
   customer), fill in coverage details, submit. Watch QIC respond quickly
   (~0.3–0.8s) and Takaful Emarat respond slowly (~3–6s), occasionally
   flagging "needs manual review" instead of a clean quote (~1 in 5 calls).
3. Mark a result as recommended.
4. From the comparison page, **resubmit with changes** — change the sum
   insured and resubmit; you'll get a new premium and a version (`v2`)
   visibly linked back to the original request.
5. **History** — filter by phone or customer name; version chains are
   cross-linked.
6. Sign out, log in as the seeded **manager** — the Audit Log link appears
   (it's hidden, and the underlying API 403s, for the broker account). Audit
   entries are redacted: no raw phone numbers, emails, full names, or birth
   dates ever appear in `details`.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Production build / run |
| `pnpm test` | Run the Vitest suite |
| `pnpm test:coverage` | Run tests with coverage (reports under `src/services/**`) |
| `pnpm test:e2e` | Run the Playwright end-to-end suite |
| `pnpm lint` / `pnpm lint:fix` | Biome check / autofix |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm db:seed` | Apply the schema and seed demo data |

## End-to-end tests (Playwright)

`pnpm test:e2e` runs the full staff workflow against a real dev server on a
dedicated port (3100) and a dedicated test database
(`data/e2e-test.db`) — it won't touch whatever you've seeded for manual use.

What it covers: login (correct/incorrect credentials, no OAuth button),
route protection while logged out (every page and `/api/quotes` redirect to
`/login`), customer lookup/autofill, submitting a new quote and seeing both
simulated connectors respond, the `needs_review` styling and missing
recommend action, marking a result as recommended, resubmit-with-changes
(linked version chain, different premium), history filtering, and the
manager-only audit log (RBAC on both the page and the API, plus an assertion
that no raw PII ever appears in `details`).

`e2e/global-setup.ts` seeds the test DB with fixed credentials (not the
demo seed's random ones) and logs in once per role via the real UI, saving
the session as Playwright `storageState` for every spec to reuse. This is
deliberate, not just a speed optimization: `/api/auth/*` is rate-limited
(10 requests/60s — see `src/services/rateLimit.ts`), and every unproxied
local request collapses into the same rate-limit bucket (no
`x-forwarded-for` header to key on), so a suite that logged in via the UI
for every test would eventually trip the limiter itself.

## Architecture notes

### Connector abstraction

Every insurer connector implements `InsurerConnector { code, name,
getQuote(request) }` and returns a common `NormalizedQuoteResult`. The
orchestrator, normalizer, and every UI component are unaware of whether a
connector used an API, browser automation, or manual review underneath —
swapping a simulated connector for a real one later touches only
`src/services/connectors/`.

### Simulated connectors

`QIC_SIM` and `TAKAFUL_EMARAT_SIM` (`src/services/connectors/`) are the only
two connectors, intentionally different in character (fast/clean vs.
slow/occasionally-needs-review) to demonstrate the orchestration pattern.
Neither insurer is actually integrated — API access hasn't been confirmed
with any of the five named insurers. Adding a third connector means writing
one new file and adding one line to `src/services/connectors/index.ts`.

### node:sqlite + Drizzle Kit

`node:sqlite` ships unflagged from Node 24 but is still experimental/RC, not
"stable" — fine for this PoC, worth re-evaluating if this is ever extended
toward production on SQLite rather than migrating to Postgres as planned.

`drizzle-kit` (`generate`/`push`) does not support `node:sqlite` as a
connection target, so the schema is applied via a plain `src/db/applySchema.sql`
run through `db.exec()` on startup instead — `src/db/schema.ts` remains the
source of TypeScript types and the auth adapter binding, it's just never
pushed via the CLI.

Separately, `@auth/drizzle-adapter@1.11.2` (the latest release at the time of
writing) is incompatible with `drizzle-orm`'s `1.0.0-rc.x` line (needed for
the `node-sqlite` driver) — its top-level `DrizzleAdapter()` unconditionally
imports `drizzle-orm/pg-core`, whose exports changed in that same 1.0 line.
`src/auth/sqliteDrizzleAdapter.ts` is a small hand-written replacement scoped
to this project's actual `users`/`accounts` columns. Re-evaluate and drop it
once `@auth/drizzle-adapter` ships a compatible release.

### Auth

Auth.js v5, JWT session strategy (no `sessions` table — required because the
Credentials provider only supports JWT sessions). A forcibly-revoked staff
member's token stays valid until it expires; see the `// PRODUCTION TODO:`
in `src/auth.config.ts` for the denylist mitigation if instant revocation
becomes a real requirement.

**OAuth is architected generically, not wired to a provider.** A provider is
added to the login page only once its env vars are present:

- Google: set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
- Microsoft Entra ID: set `AUTH_MICROSOFT_ENTRA_ID_ID`,
  `AUTH_MICROSOFT_ENTRA_ID_SECRET`, and `AUTH_MICROSOFT_ENTRA_ID_ISSUER`.

No real OAuth credentials are configured in this PoC — adding a real
provider later is "set the right env vars," not "write code."

### Customer self-service portal (not built)

`customers.userId` is nullable on purpose: most customers today have no
login at all. The future self-service portal is "link an existing
`customers` row to a new `users` row when they sign up, then build
customer-facing pages" — not a schema redesign. No customer-facing UI,
routes, or sign-up flow exist in this PoC.

### Production-readiness markers

Every shortcut taken for this PoC (SQLite instead of Postgres, in-memory rate
limiting, no real secrets vault, no real job queue, no connector
success-rate/latency monitoring, JWT revocation, RBAC scoping) is marked with
a `// PRODUCTION TODO:` comment in the relevant file. Find them all with:

```bash
grep -r "PRODUCTION TODO" src app
```

### Deploying behind a corporate proxy

Node 24's `fetch()` respects `NODE_USE_ENV_PROXY` — set it if this is ever
deployed behind a corporate proxy that requires `HTTP_PROXY`/`HTTPS_PROXY` to
be honored by outbound `fetch` calls.
