# Architecture baseline

## Approved scope
Single active device; local-first installable PWA; React + TypeScript + Vite + Ant Design + Dexie + IndexedDB + Zod. Desktop sidebar and mobile bottom navigation. Vercel static hosting. No cloud sync/auth yet.

## Data and logic
InventoryItem 1:N ArticleTemplate; InventoryItem 1:N StockMovement; Sale 1:N SaleRevision; SaleRevision 1:N SaleItem; SaleRevision 1:N StockMovement (optional revision reference for non-sale stock). Sale.currentRevisionId points to its own latest revision. Preferences singleton. Foreign keys enforced by application services. Tables are reserved in v0.1, not yet exposed through transaction APIs.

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
Combined shared stock, independent stock, negative stock, every edit scenario, price-only edit, cancel once, template snapshot, repeated unit changes, duplicate operations, stale edits, rollback, offline relaunch, backup restore, update and migration. Only foundation tests currently included.
