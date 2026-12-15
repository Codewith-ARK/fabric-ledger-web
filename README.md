# Fabric Ledger Web — v0.1.0

Local-first fabric inventory and sales PWA. Foundation milestone: responsive navigation, validated persistent business preferences, canonical measurement helpers, seven-table versioned IndexedDB schema, install manifest, service worker and update prompt. Inventory and sales are intentionally empty states until their domain engines are implemented. No sample transactions. Not ready for live business records.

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
