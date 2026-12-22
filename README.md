# Fabric Ledger v0.10.6

Local-first fabric inventory and sales ledger. React/Vite + Ant Design, Dexie/IndexedDB, Neon PostgreSQL + Drizzle, managed Better Auth (email/password). This is the complete source based on the v0.10.4 release, including the category-based Profile and existing authentication fixes.

## Upgrade an existing v0.10 installation

1. **Back up existing local records first.** Preserve the existing `.env.local` outside the extracted source. This ZIP deliberately excludes environment files, generated files and credentials. Close other old-version tabs. Do not delete website/PWA data to install this update.
2. Use Node 22.x and pnpm. Run `pnpm install --frozen-lockfile` and `pnpm build`. The supplied pnpm lockfile is retained; no dependency versions were changed. `pnpm dev` starts the local Vite app and its first-party auth proxy.
3. **If upgrading from an older backend, deploy the v0.10.4-compatible Neon Function before deploying the frontend.** For an already deployed v0.10.4 backend, v0.10.6 is a frontend-only update: no Neon redeployment or migration is required. The bootstrap request introduced in v0.10.3 accepts `automatic: true`; v0.10.4 adds diagnostic response headers and bounded structured error logs without changing the protocol. The existing `/api/v1/bootstrap` and `/api/v1/sync/push` routes are retained; no additional ledger endpoint or schema migration is required for an already-migrated v0.10 database. Link the correct Neon project/branch and deploy explicitly using the existing `neon.ts` configuration (see below). Do not run `0001_initial.sql` again if the `fabric` schema is already present.
4. Redeploy the Vercel frontend. `api/auth.ts` is a small first-party authentication relay; `vercel.json` routes `/api/auth/*` to it and leaves application navigation to Vite. The business API and database still run on Neon. Vercel's `VITE_NEON_AUTH_URL` must contain the real branch auth URL, **not** `/api/auth`. The frontend uses the same-origin path automatically. No new secrets or npm packages are needed. Set exact production and localhost origins in Neon Auth trusted domains and in the Neon Function's `ALLOWED_ORIGINS`.
5. On iOS, update/reopen the PWA without clearing site data. Existing cross-origin auth cookies cannot be reused as first-party cookies; if asked to sign in again, use the same account. A previous authorized local ledger remains available offline and its pending operations are retained until re-authenticated. The auth proxy requires actual deployment and physical-device verification; do not assume the iOS cookie issue has been proven fixed.

## New deployment (only if not already configured)

- Enable Managed Better Auth on the intended Neon branch; enable email/password and configure email verification/recovery and exact trusted origins. Keep the auth and application database branch aligned.
- Review `server/database/migrations/0001_initial.sql`. Execute it explicitly once against the intended empty `fabric` schema (Neon SQL Editor or `pnpm db:migrate -- --apply`, using `DATABASE_URL_UNPOOLED` in `.env.local`). Do not run it automatically in builds. Configure a restricted runtime database role and verify RLS before production. Owner/BYPASSRLS credentials are not a sufficient security boundary.
- Install/link the Neon CLI to the intended project and branch (`neon link`); configure `ALLOWED_ORIGINS` in the deployment environment, then explicitly deploy with `neon deploy --env .env.local` after reviewing `neon.ts`. Neon injects runtime database/Auth variables. No automatic Neon provisioning or deployment runs during Vercel/CI builds.
- Set the two public URLs in Vercel and `.env.local`. Vercel runtime receives `VITE_NEON_AUTH_URL` as the trusted upstream for the auth proxy. `VITE_API_BASE_URL` remains the deployed Neon Function base URL, without `/api/v1`.

## Environment

See `.env.example`. Keep `DATABASE_URL` server-only and `DATABASE_URL_UNPOOLED` migration-only. Never expose credentials under `VITE_`. The separate PGHOST/PGUSER/PGDATABASE/PGPASSWORD variables are not required when using connection strings. Vercel variables do not automatically propagate to Neon Functions. Do not commit `.env.local`.

## What changed in v0.10.6

- UI-only density polish: underline inventory tabs, inline desktop filters, compact native table rows and aligned desktop sales-history rows. Mobile cards remain unchanged in structure. Existing Ant Design SVG icons use consistent, more legible sizes. No account, database, sync, or dependency changes.

## What changed in v0.10.5

- Stock, articles and stock history use native Ant Design tables on large screens (lg breakpoint); smaller screens retain their touch-friendly cards. Filters, archive/restore, history, add-stock and edit actions share the original handlers. Local pagination limits the visible list to 15 rows per page when needed; all records remain available.
- Profile overview and detail screens share one centered column (maximum 680px). Existing category rows, dividers, settings routes and installation guidance are retained.
- Sign out is directly accessible from the top bar, with the existing confirmation and online-only sync-before-clear policy. It is disabled while offline or protected editing/saving is active. Registration remains on the unauthenticated screen. No new backend endpoint, database schema, dependency or sync protocol change. A previously deployed v0.10.4 backend remains compatible.

## What changed in v0.10.4

- After automatic ledger initialization or recovery, accounts without a saved business profile enter a three-step setup screen (business name and fabric unit, appearance, dashboard cards/order). Existing configured accounts skip it, including after cloud restore. The final action queues the existing dashboard and preferences commands together in one local transaction. No new persisted onboarding flag or database migration. Draft setup inputs remain in memory until completion; a reload before finishing restarts setup. The existing dashboard guide still helps users add their first fabric after setup.
- Sign-in, sign-up and password recovery share a consistent responsive shell; mobile fills the viewport and accommodates safe areas. Removed the static Workspace heading. Profile groups use independent columns within a readable desktop width. Revenue details grow independently of the other cards, with a bounded scroll region for longer tables.
- API errors now include a request ID and version header plus bounded structured validation/SQLSTATE logs. No tokens, passwords, connection strings, request payloads or business records are logged. No additional API calls or database queries were added.

## What changed in v0.10.3

- Normal sign-in automatically opens the ledger: a new account initializes empty cloud/local records; an existing account on an empty device downloads a validated snapshot including all history and dashboard settings. No Connect/Recover choice is shown. The only exceptional import confirmation is for unowned records from the pre-account app. Conflicts are never resolved by deleting or merging data silently.
- Explicit sign-out requires internet. The account action freezes new local writes, verifies the same authenticated owner, drains the existing outbox, checks acknowledgements, terminates the Neon Auth session and atomically clears the account's local tables (including indexes/queue/state). It removes application-owned storage keys and reloads to the clean sign-in screen. Failed synchronization/session termination retains local records. Session expiry instead uses a separate locked re-authentication flow that keeps pending records.
- The existing primary-writer policy is retained. Automatic recovery onto an empty device transfers cloud writing authority to that device. **Always finish syncing on the old device before signing in on another device.** The server cannot know about unuploaded offline work on a different device; it rejects subsequent writes from the former device, whose local records are retained. This release does not support concurrent offline editing, automatic merge or routine cloud polling.
- First-party auth relay via Vercel in production and Vite in local development. Auth responses are no-store, cookies are made host-only on the application origin, and `/api/` navigations are excluded from the PWA fallback. The proxy never connects to PostgreSQL. It does use Vercel request quota for authentication traffic only.
- Dashboard settings icon and approved welcome card with two-step progress. The other application screens and feature logic are retained, including the category-based Profile and install guidance.

## Where to look

| Area | Source |
| --- | --- |
| Existing feature/domain services | `src/features/` |
| Authentication UI / SDK | `src/infrastructure/auth/AuthGate.tsx`, `client.ts`, `PasswordRecovery.tsx` |
| Safe sign-out | `src/infrastructure/auth/logout.ts`, `AccountActions.tsx` |
| Automatic initialization | `src/infrastructure/sync/initialize.ts` |
| Event-driven outbox | `src/infrastructure/sync/engine.ts`, `queue.ts`, `protocol.ts` |
| First-party proxy | `api/auth.ts`, `server/authProxy.ts`, `server/devAuthProxy.ts` |
| Neon API and database | `functions/api.ts`, `server/sync.ts`, `server/database/` |
| First-run wizard | `src/features/onboarding/Onboarding.tsx`, `onboarding.css` |
| First-fabric guide | `src/shared/SetupGuide.tsx`, `setupGuide.css` |

## Guarantees and limits

Normal navigation, reporting, receipts and exports read local data; queued commands are sent in bounded batches, without idle polling. Offline operation uses prior local authorization; explicit sign-out requires a confirmed cloud sync. Local data is not encryption against someone with device access. Private API responses are not cached by the application. Static PWA assets are retained during sign-out; separately downloaded backup files are not under the app's control. A browser crash midway through sign-out may require the same account to re-authenticate and retry; records are not silently deleted. A signed JWT already issued may remain valid until expiry even after the managed session ends.

Very large snapshots remain subject to provider request/response limits. Keep backups. A free-tier outage or quota exhaustion pauses cloud functionality without discarding pending work; zero cost is a target, not a guarantee. No paid resources are enabled by this source package. Vercel hosting remains subject to its plan terms.

## Validation

Static source syntax, local-import resolution, CSS and JSON parsing are checked for this release. Dependency installation and full application compilation were blocked by unavailable npm registry access in the authoring environment. No mock requests, live Neon requests, database tests, benchmarks, migrations or production deployments were executed. The owner should run `pnpm build` before deploying. Old test sources are kept for reference and not automatically executed. See `AGENTS.md` and `docs/ARCHITECTURE.md`.
