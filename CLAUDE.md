# Quote Aggregator PoC

Full build brief: [SPEC.md](SPEC.md). This file is the quick-reference anchor — read it before making any architectural decision.

## Project overview

Internal staff tool for NewTech Insurance Brokers (UAE). Staff submit one Individual Health intake and get quotes back from multiple insurers (QIC, Orient Insurance, Takaful Emarat, MedGulf, United Fidelity) in parallel, instead of re-entering data into each insurer's portal by hand. No real insurer integrations exist in this PoC — two simulated connectors stand in for the pattern. The auth model is deliberately built so a future customer-facing self-service portal is an *addition*, not a redesign — that portal itself is not being built now.

## Tech stack

| Concern | Choice |
|---|---|
| Framework | Next.js (App Router) — UI and API (`app/api/**/route.ts`) in one app |
| Runtime | Node.js 24.x |
| Package manager | pnpm |
| Language | TypeScript, `strict: true` |
| Database | SQLite, `drizzle-orm/node-sqlite` (wraps `node:sqlite`, no native deps) |
| Auth | Auth.js v5 (`next-auth`), JWT sessions, Credentials provider + conditional OAuth, adapter is a hand-rolled sqlite adapter (see below) |
| Validation | Zod (all request input + Credentials `authorize()`) |
| Password hashing | `bcryptjs` |
| Testing | Vitest |
| Lint/format | Biome (`biome.json`) + separate `tsc --noEmit` for typecheck |
| Code quality | SonarQube/SonarCloud (`sonar-project.properties`) |

## Non-negotiables

1. **Connector interface abstraction.** Every insurer connector implements `InsurerConnector { code, name, getQuote(request): Promise<NormalizedQuoteResult> }`. The orchestrator, the normalizer, and every UI component must stay completely unaware of whether a connector used an API, browser automation, or manual review — they only ever see `NormalizedQuoteResult`. This is what lets a simulated connector be swapped for a real one later without touching anything else.
2. **PII redaction.** `src/services/piiRedaction.ts` is its own tested module. Every `auditLog.details` write is redacted first: structured fields (name/phone/email) are masked, free text is pattern-scrubbed (emails, phone numbers, Emirates ID format) before truncation. No raw PII in the audit log, ever.
3. **JWT sessions, not database sessions.** Auth.js v5, JWT strategy — required because the Credentials provider only supports JWT sessions. No `sessions` table. The tradeoff (no instant revocation) is documented via a `// PRODUCTION TODO:` comment about a denylist, not worked around.
4. **`node:sqlite` + Drizzle Kit workaround.** `drizzle-orm/node-sqlite` is used for actual queries and as the source of TypeScript types (`src/db/schema.ts`), but `drizzle-kit` (`generate`/`push`) does not support `node:sqlite` as a connection target. Workaround: schema is defined in Drizzle's schema builder for types/adapter binding, but *applied* to the database file via a plain `src/db/applySchema.sql` run through `db.exec()` on startup. Never rely on `drizzle-kit push` against this driver. Note: `drizzle-orm`'s `node-sqlite` driver requires `drizzle({ client: sqlite, schema })` (single config object) — calling `drizzle(sqlite, { schema })` silently falls through to a fresh in-memory database instead of using the passed connection.
   - **Adapter caveat:** `drizzle-orm/node-sqlite` only exists in `drizzle-orm`'s `1.0.0-rc.x` line, but `@auth/drizzle-adapter@1.11.2`'s top-level `DrizzleAdapter()` unconditionally imports `drizzle-orm/pg-core`, whose exports changed in that same 1.0 line — so importing `@auth/drizzle-adapter` at all throws, even though only the sqlite path is used. Worked around with a small hand-written adapter (`src/auth/sqliteDrizzleAdapter.ts`, ported from `@auth/drizzle-adapter`'s sqlite-only internal module) scoped to this project's actual `users`/`accounts` columns. Re-evaluate and drop this once `@auth/drizzle-adapter` ships a drizzle-orm 1.x-compatible release.

## Explicitly out of scope — do not build

- Real connections to QIC, Orient, Takaful Emarat, MedGulf, or United Fidelity — only `QIC_SIM` and `TAKAFUL_EMARAT_SIM` simulated connectors.
- A real Tier 2 agentic/browser-automation tier — `src/services/escalation.ts` is a stub that throws; never wire up an actual LLM agent or real browser control.
- A customer-facing self-service portal UI, sign-up flow, or routes — the data model (`customers.userId` nullable) supports it later, but no UI/routes exist now.
- A specific OAuth provider wired end-to-end — architect generically via env-var presence (`AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET` etc.); no provider is configured with real credentials.
- Production infrastructure — no real secrets vault, no real job queue/worker infra, no real monitoring stack. These exist only as `// PRODUCTION TODO:` comments.
- Individual Motor and Small Contractor All Risk product types — the `QuoteRequestData` union anticipates them, but no forms/schemas/connectors exist yet.
- Per-broker RBAC/visibility scoping — every logged-in staff member sees every request; the manager-only audit view is the one place a role check is enforced.

## Project structure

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
      applySchema.sql                (plain DDL — see node:sqlite workaround above)
      client.ts
      seed.ts
    services/
      piiRedaction.ts
      normalizer.ts
      orchestrator.ts
      escalation.ts                 (Tier 2 stub)
      connectors/
        types.ts                    (InsurerConnector, NormalizedQuoteResult)
        qicSim.ts
        takafulEmaratSim.ts
        index.ts                    (registry)
      productSchemas/
        individualHealth.ts         (Zod schema + form field metadata)
  proxy.ts                          (route protection — Next.js 16's renamed "middleware" convention)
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

## Key commands

`pnpm dev` / `build` / `start` / `test` / `test:coverage` / `lint` / `lint:fix` / `typecheck` / `db:seed`. `package.json` pins `"engines": { "node": ">=24.0.0" }`.
