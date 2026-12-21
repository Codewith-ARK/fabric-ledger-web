# Fabric Ledger engineering rules

## Scope freeze
- Work from the actual supplied source. Keep the approved Vite/React/Ant Design theme, screens, workflows, responsive layouts and PWA update mechanism. No UI, feature or business-rule changes without explicit owner consent. Auth, Profile account controls and the one dismissible offline notice are approved additions only.
- Keep code readable and modular. Use TypeScript, Zod, Drizzle ORM/query builder, PostgreSQL on Neon, Dexie locally and Managed Better Auth email/password. Use the small Fetch handler in functions/api.ts; no extra API framework, job system, Redis or speculative abstraction.
- One owner/business, one primary writer; no employee roles, OAuth, concurrent device editing or device management screens. Recover confirmed cloud records explicitly onto an empty installation only.

## Data integrity
- Never remove existing fields or history. Preserve article and raw fabric sales, fixed historical measurements, discounts, archive state, negative stock, immutable revisions, stock movements, dashboard/reporting, receipts/CSV, settings and backup/restore.
- Existing domain services in src/features are shared by browser and server. No independent ledger algorithm. Store lengths in integer micrometers and money in integer minor units. Preserve legacy IDs; use stable operation IDs and deterministic record IDs on replay.
- Local writes and the outbox commit atomically. Server verifies identity, derives business ownership, checks device and sequence, validates commands, then replays domain services in one transaction. Keep processed operation IDs/digests and confirm only committed operations. Do not bypass repository boundaries or tenant constraints.
- The cloud cached stock balance is a derived field maintained in the same transaction as each stock movement, not an independent truth. The ledger remains authoritative for stock history and backup validation.

## Offline and budget
- Local reads for all normal navigation and reports. No periodic polling, cron, health probes, full-dataset uploads on routine edits, or keep-alives. Batch pending commands on writes, launch, foreground and reconnection; bounded retries. No cloud calls when idle with an empty queue. Never discard pending changes on failure.
- Offline notice once per interruption, dismissible and nonblocking. No routine successful-sync notices. Profile shows actionable failures; never claim pending records are safely backed up. Online signup/login, cached prior authorization only for offline use. Explicit logout locks local data. No passwords or persistent bearer tokens in application storage.
- Prefer indexed, tenant-scoped queries, bounded pools, bulk writes and simple functions with one responsibility. No unapproved paid service. Free tier is finite. No performance benchmarks, mock requests, test data, database test calls or automatic Neon deployment from CI. Static compilation/bundle checks only. Existing test source may remain but must not run automatically. No claims of performance verification or production readiness without owner-approved real validation.

## Configuration and deployment
- Vercel hosts only the frontend. Neon Functions hosts the API. Only public URLs use VITE_ prefix. Never put secrets in source, logs, client bundles, Git or ZIP. Database URL and auth verification variables are injected by Neon Functions; migrations use DATABASE_URL_UNPOOLED explicitly. Separate restricted runtime and migration roles before production, verify RLS and tenant scoping.
- Do not run migrations automatically, use drizzle-kit push, invoke production services or touch the database without explicit approval. Keep reviewed SQL migrations and Drizzle definitions aligned. Regenerate and commit a lockfile after installation.
- Update README and docs when changing architecture. Report actual static checks, blocked build/dependency checks and unverified runtime assumptions. Do not hide failures or claim successful deployment merely from compilation.
