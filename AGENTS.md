# Engineering rules

- Keep UI rendering, use cases, domain rules and data access separate. Use explicit feature boundaries and simple functions, not speculative abstractions.
- Use strict TypeScript, native Ant Design tokens, shared route configuration and named business constants. No duplicate persistent state.
- IndexedDB is the local source of truth. Never put business records in service-worker cache or localStorage. Add versioned migrations; never rewrite a released schema.
- Use integer micrometers, integer minor currency units, UUIDs and UTC timestamps. Display-unit changes do not mutate stored measurements, prices or quantities.
- Allow negative stock with visible warnings. Preserve snapshots, append stock movements and revisions, and perform all related writes atomically and idempotently. Archive referenced entities.
- Run npm run validate before merging. Test offline launch, migrations and backups on real devices before production. No cloud services until their milestone.
