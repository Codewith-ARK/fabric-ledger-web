import { db } from '../database/database';
import { localBackup, replaceInsideTransaction } from '../repositories/backupRepository';
import { createBackupService } from '../../features/backup/backupService';
import { defaultDashboardPreferences, normalizeDashboardPreferences } from '../../features/dashboard/domain/dashboardPreferences';
import { cloudPost, type getIdentity } from '../auth/client';
import { parseBackup } from '../../features/backup/validation';
import { dashboardSchema } from './protocol';

type Identity = NonNullable<Awaited<ReturnType<typeof getIdentity>>>;

// Only the pre-account local app needs an explicit migration decision.
export async function hasLegacyRecords() {
  return db.transaction('r', db.tables, async () => {
    if (await db.syncState.get('local')) return false;
    const counts = await Promise.all([db.preferences, db.inventoryItems, db.articleTemplates,
      db.sales, db.saleRevisions, db.saleItems, db.stockMovements].map(table => table.count()));
    return counts.some(count => count > 0);
  });
}

export async function initializeAccount(identity: Identity, migrateLegacy = false) {
  // An already initialized account has a durable, potentially unsynced local ledger.
  // Re-authenticate it without reading/exporting the entire dataset.
  const initialized = await db.transaction('rw', db.syncState, async () => {
    const current = await db.syncState.get('local');
    if (current && current.ownerId !== identity.id) throw Error('This device contains another account’s records. Sign in to that account first.');
    if (!current?.initialized) return false;
    await db.syncState.update('local', {unlocked:true, email:identity.email, closing:false});
    return true;
  });
  if (initialized) return;
  const backup = await createBackupService(localBackup).exportBackup();
  const empty = Object.values(backup.data).every(rows => rows.length === 0);
  const state = await db.transaction('rw', db.syncState, async () => {
    const existing = await db.syncState.get('local');
    if (existing) {
      if (existing.ownerId !== identity.id) throw Error('This device contains another account’s records. Sign in to that account first.');
      return existing;
    }
    if (!empty && !migrateLegacy) throw Error('Confirm migration of the existing offline records first.');
    let dashboard = defaultDashboardPreferences();
    if (!empty) {
      try {
        const saved = localStorage.getItem('fabric-ledger:dashboard-display:v1');
        if (saved) dashboard = normalizeDashboardPreferences(JSON.parse(saved));
      } catch { /* use defaults */ }
    }
    const created = {id:'local' as const, ownerId:identity.id, email:identity.email,
      deviceId:crypto.randomUUID(), initialized:false, unlocked:false, queued:0, acknowledged:0, dashboard};
    await db.syncState.add(created);
    return created;
  });
  if (state.initialized) {
    // Re-authentication must never replace an existing outbox or local records.
    await db.syncState.update('local', {unlocked:true, email:identity.email, closing:false});
    return;
  }
  // Empty device: one server transaction chooses new ledger vs. cloud recovery.
  // Previously approved legacy imports retain the original nonempty snapshot.
  const result = await cloudPost('/api/v1/bootstrap', {
    deviceId:state.deviceId, backup, dashboard:state.dashboard, recover:false, automatic:empty,
  }, identity.token);
  const restored = empty ? parseBackup(result.backup) : undefined;
  const dashboard = empty ? dashboardSchema.parse(result.dashboard) : state.dashboard;
  if (!empty && result.sequence !== 0) throw Error('Cloud records already exist. Local records have not been replaced.');
  await db.transaction('rw', db.tables, async () => {
    const current = await db.syncState.get('local');
    if (!current || current.ownerId !== identity.id || current.deviceId !== state.deviceId) throw Error('Account changed during initialization.');
    // Another tab might already have initialized and made local changes.
    if (current.initialized) return;
    if (restored) await replaceInsideTransaction(db, restored.data);
    await db.syncState.update('local', {initialized:true, unlocked:true, closing:false,
      queued:result.sequence, acknowledged:result.sequence, dashboard, email:identity.email});
  });
}
