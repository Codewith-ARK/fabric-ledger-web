# Architecture — v0.10

The supplied v0.9.x frontend is the feature and visual baseline. React renders from IndexedDB. The existing services and rules are deliberately kept in src/features rather than physically moved into a new package; the server imports the framework-independent files directly. This avoids a broad refactor. All ordinary navigation, date filters, reports, receipts, and CSV exports are local operations.

## Schema

PostgreSQL schema `fabric`: businesses (one per Auth subject, primary device, sequence, dashboard settings), business_preferences, inventory_items (including derived balance), article_templates, sales, sale_revisions, sale_items (nullable template ID for raw fabric), stock_movements, processed_operations. Managed Better Auth owns its own identity/session tables. No separate duplicate user password store. Business key plus legacy entity ID is the record identity; text IDs preserve old backups. FK constraints are tenant-scoped and cyclic sale/revision FKs are deferred until commit. Runtime queries use verified owner and explicit business predicates plus transaction-local RLS context. Database owner/BYPASSRLS credentials weaken defense in depth; provision a restricted runtime role before production. The reviewed SQL migration is canonical for deferred FKs and RLS; Drizzle definitions support query building. Maintain both when evolving schema.

IndexedDB v2 adds `syncState` and `outbox`, without modifying or deleting the seven prior tables. `syncState` stores the account binding, installation UUID, sequence counters, unlock state and dashboard settings. Existing dashboard preferences are migrated from localStorage at initialization; backup reminder metadata remains device-local. Local data is not encrypted by the account lock.

## Command flow

1. UI calls the existing repository-facing service. `queueCommand` creates a durable operation, uses a stable operation clock to allocate record IDs/timestamps, and commits business writes, queue entry and sequence together. No network in that transaction.
2. Client sends pending commands in ordered bounded batches. API verifies signed Neon JWT using JWKS/issuer/expiry, validates Zod request, resolves owner business and locks its row. A device mismatch, missing sequence or changed retry fails closed.
3. Server invokes the same createInventoryService/createSalesService functions through Drizzle adapters. Movement addition updates derived stock balance atomically. Existing sale revision IDs and item snapshots are maintained. Operation digests and the sequence update commit with writes; a lost response is safely retried. Acknowledgement removes only that confirmed local batch.
4. Reconnect, foreground, startup and successful local changes trigger synchronization. Empty queue means no routine auth/DB call. Errors back off; validation or conflicts require attention and retain the queue. A suspended browser cannot guarantee background work.

## HTTP boundary

- POST /api/v1/bootstrap: authenticated existing-data import into a previously uninitialized business, or explicit recovery of synced records on an empty installation. Recovery replaces device binding, never silently merges or discards an existing local ledger.
- POST /api/v1/sync/push: authenticated ordered batch of commands with id, seq, timestamp and command payload. Retry is deduplicated with a SHA-256 payload fingerprint. Only the selected primary device can write. Response contains the confirmed sequence. Neither endpoint accepts a client-provided business ID.

API responses are `no-store`; exact allowlisted CORS origins; no private API cache in the PWA. No remote polling, routine pull, realtime, separate business CRUD APIs, admin/device management UI, or background server scheduler. A new or lost device can explicitly recover confirmed cloud records, not unsynced data. Multi-device/merge/change-feed support remains deferred. Retain local backups.

## Performance policy

Static design review only, no benchmarking or test/service calls. Normal requests contain only changed commands, not full snapshots; initial import and explicit restore/recovery are the exceptions. Indexed tenant/revision/operation lookups and materialized balance avoid fetching the entire movement ledger for each sale. Use bounded connection pool and batched inserts. Preserve history; do not trim records merely to reduce quotas. Review actual resource usage when the owner starts using the app. A large import might exceed provider transport limits; do not bypass safeguards or discard rows. No paid service by default.
