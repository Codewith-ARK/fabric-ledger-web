# Architecture baseline

## Approved scope
Single active device; local-first installable PWA; React + TypeScript + Vite + Ant Design + Dexie + IndexedDB + Zod. Desktop sidebar and mobile bottom navigation. Vercel static hosting. No cloud sync/auth yet.

## Data and logic
InventoryItem 1:N ArticleTemplate; InventoryItem 1:N StockMovement; Sale 1:N SaleRevision; SaleRevision 1:N SaleItem; SaleRevision 1:N StockMovement (optional revision reference for non-sale stock). Sale.currentRevisionId points to its own latest revision. Preferences singleton. Foreign keys enforced by application services. Tables were reserved in v0.1; stock, template and movement write APIs are exposed in v0.2. The released schema is unchanged.

Each template references one physical stock item; templates can share a stock item. Fixed lengths during sales. Historical lines preserve name, length and stock ID snapshots; new lines use current templates. Quantity is a positive integer. Consumption is length times quantity. Gross order price minus discount equals net value; discount cannot exceed gross; no per-length prices. Negative stock allowed with warnings. Stock balance is sum of signed immutable movements.

Sale edit computes old consumption minus new consumption for each inventory ID. Append grouped movement(s), new revision, items and pointer in one atomic transaction; verify expected revision and operation ID. Cancel restores latest consumption once. Price-only edits create no movements. Reports use current revision only and exclude cancelled orders. Preserve archived references. Money and length stored as safe integers, canonical micrometers and currency minor units. All timestamps UTC.

## Architecture
UI -> application use cases -> domain rules/repository contracts -> Dexie adapters. Service worker caches assets; IndexedDB persists records. Vercel deploys static resources. Stable production origin and manual backup/restore required before live usage. Prompt before activating updates; future sales forms need dirty-state guard.

## Roadmap
- 0.1 foundation: PWA shell, responsive routes, settings, schema, CI.
- 0.2 stock, templates, stock adjustments, archive.
- 0.3 sales engine: create/edit/cancel, reconciliation, negative stock warnings.
- 0.4 dashboard and reporting.
- 0.5 backup/restore, persistent-storage request, migration and real-device offline testing.
- 1.0 production release after all acceptance gates.

## Acceptance gates
Combined shared stock, independent stock, negative stock, every edit scenario, price-only edit, cancel once, template snapshot, repeated unit changes, duplicate operations, stale edits, rollback, offline relaunch, backup restore, update and migration. Foundation and inventory tests are included; sales, backup and offline device gates remain pending.

## v0.2 inventory design

InventoryRepository exposes an atomic write boundary and consistent snapshot read; the application service enforces active references, validates inputs, preserves canonical lengths, and appends signed movements. The UI never writes directly to Dexie. Opening stock and restock are nonnegative/positive respectively; adjustments use positive magnitude plus direction and a reason. Negative resulting balances are permitted. An operation UUID is stable for each form submission, and the existing compound unique index ensures duplicate movements cannot be applied twice per stock item. Repeated operations with different values are rejected. Archiving retains stock history and balances; stock with active templates cannot be archived. Restore stock before restoring a dependent template. Dashboard totals count active records; negative-stock alerts include archived balances as well. No default garment lengths or sample business data are seeded. Templates have no independent balance; all deductions in v0.3 use their referenced stock ID.

## v0.5 consolidated implementation
- Sales: the operation UUID doubles as the immutable revision ID; duplicate submissions are rejected without additional writes. The expected revision ID prevents stale edits. All stock deltas are grouped by physical inventory ID and applied in one Dexie transaction with the revision, line items and sale pointer. Existing line IDs in edit drafts identify the previous revision's immutable snapshots. Cancellation creates a terminal revision with no active lines. Prior revisions remain visible in history.
- Reporting: use current revisions only, exclude cancelled sales, group dates by Asia/Karachi, keep canonical integer money and lengths. No price-per-length field.
- Backup: snapshot all seven tables atomically, versioned JSON envelope, strict Zod shape checks, unique keys, referential checks, revision-chain and movement reconciliation validation before restore. Replace all tables in a single transaction; no partial restore. Manual backup only; no encryption or remote sync. Browser metadata for last export is nonessential.
- Offline: unchanged manifest and Workbox caching policy; user-confirmed update activation guarded by active editors and writes in the current tab. Browser storage persistence request and weekly backup reminder. Playwright offline scenario in CI. Schema v1 is unchanged; no migration is necessary for this release. Real installed-device testing remains a release gate.

## v0.6 UX layer

The global FAB navigates to the same sales route with a new-sale query flag. The editor maintains a draft only; saving still calls the existing transactional sales service. No repository/schema changes. Existing article lines retain snapshots, whereas quick-add tiles always use current templates. UI shortcuts cannot bypass domain validation. The FAB is disabled while guarded forms or writes are active.

## v0.7 presentation changes

The sale draft hook separates UI state and checked preview calculations from rendering; the existing sales service remains the sole write path. A data router guards unsaved drafts. Setup progress is derived from persisted records. CSV and receipt exports are read-only. CSS is split at existing section boundaries with its original cascade preserved. The database schema and transaction services remain unchanged.

## v0.8 direct fabric and shortcuts

A sale item with no templateId is a raw fabric length: stock ID, canonical micrometers, quantity one. Article items still require their fixed template snapshots. Raw corrections change the length on the saved stock; replace the line to change stock. Both use the existing atomic reconciliation. Pieces count only template items. Existing IndexedDB records and schema are unchanged; backups export v2 and accept v1 only with template lines. No downgrade to older readers after recording raw fabric.
