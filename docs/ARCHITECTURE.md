# Architecture — v0.10.6

The supplied v0.9.x frontend is the feature and visual baseline. React renders from IndexedDB. The existing services and rules are deliberately kept in src/features rather than physically moved into a new package; the server imports the framework-independent files directly. This avoids a broad refactor. All ordinary navigation, date filters, reports, receipts, and CSV exports are local operations.

## Schema

PostgreSQL schema `fabric`: businesses (one per Auth subject, primary device, sequence, dashboard settings), business_preferences, inventory_items (including derived balance), article_templates, sales, sale_revisions, sale_items (nullable template ID for raw fabric), stock_movements, processed_operations. Managed Better Auth owns its own identity/session tables. No separate duplicate user password store. Business key plus legacy entity ID is the record identity; text IDs preserve old backups. FK constraints are tenant-scoped and cyclic sale/revision FKs are deferred until commit. Runtime queries use verified owner and explicit business predicates plus transaction-local RLS context. Database owner/BYPASSRLS credentials weaken defense in depth; provision a restricted runtime role before production. The reviewed SQL migration is canonical for deferred FKs and RLS; Drizzle definitions support query building. Maintain both when evolving schema.

IndexedDB v2 adds `syncState` and `outbox`, without modifying or deleting the seven prior tables. `syncState` stores the account binding, installation UUID, sequence counters, unlock state and dashboard settings. Existing dashboard preferences are migrated from localStorage only on confirmed legacy import; backup reminder metadata remains device-local. A closing flag blocks repository writes during sign-out. Local data is not encrypted by the account lock.

## Command flow

1. UI calls the existing repository-facing service. `queueCommand` creates a durable operation, uses a stable operation clock to allocate record IDs/timestamps, and commits business writes, queue entry and sequence together. No network in that transaction.
2. Client sends pending commands in ordered bounded batches. API verifies signed Neon JWT using JWKS/issuer/expiry, validates Zod request, resolves owner business and locks its row. A device mismatch, missing sequence or changed retry fails closed.
3. Server invokes the same createInventoryService/createSalesService functions through Drizzle adapters. Movement addition updates derived stock balance atomically. Existing sale revision IDs and item snapshots are maintained. Operation digests and the sequence update commit with writes; a lost response is safely retried. Acknowledgement removes only that confirmed local batch.
4. Reconnect, foreground, startup and successful local changes trigger synchronization. Empty queue means no routine auth/DB call. Errors back off; validation or conflicts require attention and retain the queue. A suspended browser cannot guarantee background work.

## HTTP boundary

- POST /api/v1/bootstrap: authenticated automatic initialization (`automatic: true` with an empty snapshot) creates a new empty business or returns a validated existing cloud snapshot. Initialization sets the new primary device and sequence in the same server transaction. Confirmed legacy import and legacy recover requests remain compatible. Existing local records are never silently merged/discarded.
- POST /api/v1/sync/push: authenticated ordered batch of commands with id, seq, timestamp and command payload. Retry is deduplicated with a SHA-256 payload fingerprint. Only the selected primary device can write. Response contains the confirmed sequence. Neither endpoint accepts a client-provided business ID.

API responses are `no-store`; exact allowlisted CORS origins; no private API cache in the PWA. No remote polling, routine pull, realtime, separate business CRUD APIs, admin/device management UI, or background server scheduler. A new or lost device automatically recovers confirmed cloud records on sign-in, not unsynced data. Automatic device transfer cannot detect pending operations on another disconnected device; the former device retains its data and its writes are rejected. Multi-device/merge/change-feed support remains deferred. Retain local backups.

## Performance policy

Static design review only, no benchmarking or test/service calls. Normal requests contain only changed commands, not full snapshots; initial import and explicit restore/recovery are the exceptions. Indexed tenant/revision/operation lookups and materialized balance avoid fetching the entire movement ledger for each sale. Use bounded connection pool and batched inserts. Preserve history; do not trim records merely to reduce quotas. Review actual resource usage when the owner starts using the app. A large import might exceed provider transport limits; do not bypass safeguards or discard rows. No paid service by default.

## First-party authentication and account lifecycle

The browser uses `/api/auth/*` with the existing Better Auth React adapter, and obtains a JWT via `/token`. Vercel's `api/auth.ts` and the Vite development middleware share `server/authProxy.ts`; the configured branch URL is the sole upstream. The relay forwards auth requests, maps cookies to the app origin, preserves secure/HttpOnly attributes, and disables caching. No database connection occurs in the relay. Neon Functions still verifies signed JWTs and tenant/device scope. The service worker excludes `/api/` navigations.

After online sign-in, `initialize.ts` reserves the local device ID and performs one bootstrap. Validated snapshot and sequence are installed in one local transaction before unlock. Re-authentication of an already-bound local ledger retains its pending operations and skips the full snapshot. No manual Connect/Recover step in normal use. Unowned legacy data requires explicit import confirmation.

Sign-out freezes repository writes using `syncState.closing`; a browser lock serializes sign-outs across tabs where supported. `logout.ts` verifies the current identity, waits for active synchronization, drains pending batches, verifies all acknowledgements, then awaits the managed sign-out response. Only then does one local transaction clear every account table. Application storage keys are cleared and the frontend reloads. Failure retains the local records; a crashed/interrupted sign-out may be retried after re-authentication. Offline sign-out is disabled. Static PWA resources are not account data and remain installed.

No schema migration is needed for existing v0.10 installations. Update the Neon function before the Vercel frontend, since old bootstrap schemas reject the new automatic flag.

## First-time setup and diagnostics

After authenticated bootstrap restores local records, App gates its routes on the existing preferences record. If absent, the three-step Onboarding screen collects business name/unit, appearance and dashboard preferences. `queueCommands` commits both existing commands and local settings atomically in IndexedDB. The server processes the same command types; schema and API contract are unchanged. Completion survives cloud recovery; uncommitted wizard drafts do not. The dashboard first-fabric guide remains optional after setup. API responses expose `X-Fabric-Ledger-Version` and `X-Request-Id`; errors log bounded schema paths or SQLSTATE without request contents.

## Presentation-only refinements

The v0.10.5 inventory tables and mobile card lists use the same local data, filters and row actions. Profile is a single centered column. The top-bar sign-out action reuses AccountActions and logout.ts with the same data-protection guards; it introduces no extra network requests during navigation. No API contract, database schema, sync protocol or dependency changes.

The v0.10.6 update is presentation-only: responsive data density and icon sizing. Existing authentication, domain services and PostgreSQL contracts are unchanged.
