# Fabric Ledger Web — v0.8.0

Local-first fabric inventory and sales PWA. This release consolidates the sales engine (v0.3), dashboard/reporting (v0.4) and backup/offline protection (v0.5). React, TypeScript, Vite, Ant Design, Dexie/IndexedDB and Workbox remain the foundation. No backend, account, remote database or per-length pricing.

## v0.5.1 transaction hotfix

Avoid empty sale-item writes on cancellation and retain Dexie write promises in the transaction context. The regression test checks revision pointers, restored stock, empty cancelled lines and duplicate cancellation rejection. No schema or dependency changes. Full CI verification remains required.

## Run

Node 22.x is required. Use npm for CI and Vercel. If merging into a checkout with a pnpm lockfile, regenerate it if you also use pnpm locally; do not use a stale frozen lockfile. GitHub Actions uploads its generated npm lockfile; commit it and switch to npm ci when reproducibility has been established.

```sh
npm install
npm run dev
npm run validate
npx playwright install chromium
npm run test:e2e
```

## Daily workflow

1. Configure business name and meters or yards in Preferences.
2. Create fabric stock and article templates in Inventory. Multiple templates may reference the same physical stock. No fabricated records are seeded.
3. Record a sale with one or more fixed-length articles, piece quantities, gross order price and discount. Negative stock is permitted with warnings. Historical lines keep their original stock and length when edited; remove and re-add a line to use a newer template. Cancellations restore the latest consumption once.
4. Review daily revenue, sale count, piece count, stock discrepancies, and date-filtered sales. Cancelled sales are excluded from revenue. Revision history is retained.
5. Export a JSON backup from Preferences. Keep a separate copy. Restore replaces, rather than merges, all seven tables after shape, reference and sale-ledger validation. Close other tabs before restoring.

## Release gates

`npm run validate` runs Vitest and strict TypeScript plus Vite build. GitHub Actions checks manifest/service worker/icons and runs a Chromium mobile-viewport scenario exercising offline reload, sale creation/edit, backup and restoration. Vercel runs the validation command before deployment, independently of the browser test. Existing IndexedDB schema version 1 is unchanged; all seven tables were already reserved in v0.1. The only new development dependency is Playwright for browser validation.

Run `npm run preview` after a successful build to test PWA behavior. Load online, wait for the service worker to control the app, then disconnect and reload. Verify installed Android Chrome and iOS Safari/home-screen apps on actual devices. Update notifications are user-controlled and blocked while this tab has open editors or pending writes; finish operations in other tabs before updating. The application uses local storage only for a nonessential backup reminder timestamp; business records are in IndexedDB.

## Limitations

Single active merchant device. Browser storage can be cleared or evicted even when persistent storage is requested; initial install and updates need connectivity. Backup JSON is unencrypted; keep it private. Restore is full replacement, limited to 50 MB, and requires a compatible format. The last-export timestamp means a download was initiated, not that the file was saved safely. No cloud backup, authentication or synchronization. Do not enter live business data until CI, installed-device testing and a backup/restore drill pass. See `AGENTS.md` and `docs/ARCHITECTURE.md`.

## v0.6.0 — UX refinement

Global New sale FAB opens the sales editor directly, including from the Sales page itself. Article tiles add one piece per tap, with inline quantity controls and optional discount. Stock and sales secondary actions are grouped into overflow menus. Dashboard prioritizes daily sales. Date presets and single-stock template defaults reduce input. No data migration or new dependencies. Existing offline end-to-end test now uses role-based locators and the new FAB flow; full browser validation is still required.

## v0.7 usability

Unified article quantities, guided setup, inventory search and status filters, dashboard periods and daily revenue chart, linked sale details, CSV and receipt export, draft guards and modular styles. Run `npm run validate` and `npm run test:e2e` after installing dependencies and Chromium. Actual iOS/Android keyboard and assistive technology testing remains required. No database schema changes.

## v0.8 focused polish

Inter is bundled locally; refresh the dependency lockfile. Neutral status text, equal desktop columns, compact preferences, article shortcut icons and direct fabric sales. Raw cloth is a stock-linked length (not a template), counts toward sales and revenue but not garment pieces. Existing rows remain compatible. Backup v2 accepts legacy v1 backups; do not downgrade after recording raw fabric. No new IndexedDB store or index. Run full CI and real-device tests.
