# Fabric Ledger Web — v0.2.1

Local-first fabric inventory and sales PWA. v0.2.0 adds physical fabric stock, opening balances, restock, signed adjustments, movement history, fixed-length templates with shared or independent stock, archiving/restoration and dashboard stock metrics. Existing v0.1 settings and records are preserved; no IndexedDB schema migration is required. Sales entry and revenue reporting remain pending v0.3/v0.4. Not ready for live business records until backup/restore and device testing are complete.

## Inventory walkthrough

1. Save business preferences and choose meters or yards.
2. In Inventory > Stock, create a fabric stock item with an optional opening balance (zero is valid).
3. In Templates, create Shalwar, Dupatta or Shirt using actual merchant-prescribed lengths. Choose the same stock for shared fabric, or different stock items for independent fabric.
4. Add stock or adjust recorded balances with a reason; negative balances remain visible. Review the Movements tab.
5. Change the unit in Preferences and return to Inventory. Only display/input units change. When editing a template name or stock link, leave its new length blank to preserve the original canonical length.

## Local development

Node 22 is required.

```sh
npm install
npm run dev
npm run validate
npm run preview
```

To validate offline operation, use the production preview (not Vite dev mode), load once online, wait for the offline readiness message, disconnect and reload every route. On iOS install via Safari's Share > Add to Home Screen. Verify settings persist after reload and an offline relaunch.

## CI and deployment

GitHub Actions runs on pushes and pull requests. It runs Vitest, strict TypeScript and the production build, checks PWA output, and uploads dist and the generated dependency lockfile. Vercel runs the same validation command before deployment. Commit the generated package-lock.json and change install commands to npm ci after the first successful install. A lockfile could not be generated in the initial development environment because npm registry connectivity was unavailable. Vercel/GitHub checks are independent; configure branch protections if required.

See AGENTS.md and docs/ARCHITECTURE.md. Browser data is not a backup. Do not enter live business data until backup/restore and real-device testing are complete.

## v0.2.1 hotfix

Fixes TS2345 in the inventory rollback test by explicitly declaring the injected ID generator as `() => string`. The production default remains `crypto.randomUUID()`. All 15 tests passed in v0.2.0 CI; the production build must be rerun after this fix. No database or dependency changes.
