# Fabric Ledger v0.10.0 — Neon integration

Complete source based on the supplied local v0.9.1 checkout (including the supplied layout fixes). The existing local-first UI and domain services are preserved. This is an integration implementation, not a verified production deployment.

## Run and configure

Node 22.x locally; Neon Functions uses its managed Node runtime. Install dependencies with `npm install` and run `npm run build` for static compilation and bundling only. `npm run dev` starts Vite. No install/build command connects to Neon or executes a migration. Existing tests are retained for reference; neither CI nor Vercel invokes them. The old pnpm lockfile was removed because new dependencies require regeneration. Commit a fresh package-lock.json after installation, or use `pnpm install --no-frozen-lockfile` and adopt one package manager consistently.

1. Export a JSON backup from your working v0.9.x application before upgrading. Keep the same browser origin and browser profile; IndexedDB is origin-scoped. Close other old application tabs. Do not downgrade after the local schema migration.
2. In Neon, enable Managed Better Auth (email/password, desired email verification policy), add the Vercel production origin and local development origin to trusted origins. The supplied database host identifies AWS US East (N. Virginia), a supported Functions region. Confirm the exact branch before provisioning.
3. Review `server/database/migrations/0001_initial.sql`. Run it once explicitly on the intended empty schema using Neon SQL Editor or `npm run db:migrate -- --apply` with `DATABASE_URL_UNPOOLED` in `.env.local`. This is the only migration command; do not run it in CI. It creates a new `fabric` schema; no old schema is dropped. For later schema changes add reviewed migrations, do not use `drizzle-kit push`.
4. Install/link the current Neon CLI to your existing project and chosen branch (`neon link`, confirm branch). Set `ALLOWED_ORIGINS` in a local deployment env file, e.g. `http://localhost:5173,https://your-production-domain`. Run `neon deploy --env .env.local` explicitly after reviewing the configuration; it enables Auth and deploys `functions/api.ts` via `neon.ts`. Neon injects runtime database and Auth environment variables. No function is deployed automatically by GitHub Actions or Vercel.
5. Set `VITE_NEON_AUTH_URL` to the Auth URL shown in the branch console, and `VITE_API_BASE_URL` to the deployed Function URL, without `/api/v1` suffix. Set them in Vercel and in `.env.local` for local development, then rebuild. Sign in online and choose Connect existing records (or Recover from cloud on an empty device). Do not use real business data until you have reviewed the integration.

## Environment variables

See `.env.example`. Your existing `DATABASE_URL` and `DATABASE_URL_UNPOOLED` names are used as supplied. The `PGHOST`, `PGHOST_UNPOOLED`, `PGUSER`, `PGDATABASE`, `PGPASSWORD` variables are unnecessary because the connection strings already contain the required information. `DATABASE_URL` is backend-only; `DATABASE_URL_UNPOOLED` is migration-only. Do not add them to any VITE_ variable. Vercel variables do not propagate to Neon Functions. The supplied connection may use the owner role; before a production pilot configure a restricted role and verify RLS (an owner/BYPASSRLS role is not a sufficient security boundary). Server-side owner/device filters are mandatory regardless of RLS. The Neon role configuration is not provisioned by this package.

## Architecture in one minute

- `src/features/`: existing domain, application and presentation code. Local and cloud services import the same rules.
- `src/infrastructure/repositories/`: IndexedDB adapters; exported write services queue the corresponding operation atomically.
- `src/infrastructure/sync/`: command schema, local outbox, initialization and event-driven sync. `src/infrastructure/auth/`: auth gate, SDK and Profile account actions.
- `functions/api.ts`: small HTTP boundary; `server/auth.ts`: JWT verification; `server/sync.ts`: owner-scoped bootstrap and operation replay; `server/database/`: Drizzle definitions, SQL migration and adapters. No public database CRUD endpoints.
- `docs/ARCHITECTURE.md` and `AGENTS.md`: decisions and implementation limits.

## Behavior and limitations

Routine UI reads stay local. Online writes first commit locally; queued commands are sent in batches (up to 20), retried safely, and acknowledged only after the cloud transaction commits. No idle polling. If a cloud service is down, the local queue remains. Sign-out locks the account on this browser, including offline; signing in again requires internet. Separate accounts must use separate browser profiles. Offline access cannot immediately observe remote revocation and is not encryption against someone with device access. The single writer device is bound at first import. Explicit cloud recovery onto an empty device replaces that binding, does not merge datasets, and cannot recover the old device's unsynced work. Export any old-device pending records before recovery. Routine incremental pull is unnecessary under this single-writer design; explicit full recovery is the only remote read-back workflow in this release. Concurrent editing is deliberately unsupported. Backups retain v1/v2 compatibility; restore explicitly replaces the business ledger locally then queues the same replacement for cloud replay. Very large imports/restores may exceed Neon request/response limits; they are rejected rather than silently truncated. Keep a local JSON backup in that situation.

## Validation and costs

This package was statically inspected only; dependency installation, full typecheck/build, managed Auth, Functions deployment, SQL execution, RLS and end-to-end sync are not verified against a running service. No database connections, mock calls, tests, benchmarks or load generation were made. GitHub Actions is build-only; no production secrets are passed and no tests or migrations execute. Free usage is a target, not a guarantee. Monitor Neon usage in the console. No paid resources are created by the source package. Vercel Hobby use is subject to its noncommercial terms.
