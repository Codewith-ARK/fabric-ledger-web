import { queueCommand } from '../sync/queue';
import { BACKUP_FORMAT, BACKUP_VERSION } from '../../features/backup/model';
import { withActivity } from '../../core/activity';
import type { BackupRepository, LedgerSnapshot } from '../../features/backup/model';
import { createBackupService } from '../../features/backup/backupService';
import { db, type LedgerDatabase } from '../database/database';
export function createBackupRepository(database: LedgerDatabase): BackupRepository {
  const { preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements } = database;
  const tables = [preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements];
  return {
    snapshot: () => database.transaction('r', tables, async () => ({ preferences: await preferences.toArray(), inventoryItems: await inventoryItems.toArray(), articleTemplates: await articleTemplates.toArray(), sales: await sales.toArray(), saleRevisions: await saleRevisions.toArray(), saleItems: await saleItems.toArray(), stockMovements: await stockMovements.toArray() })),
    replace: data => withActivity(() => database.transaction('rw', tables, () => replaceInsideTransaction(database, data))),
  };
}
export async function replaceInsideTransaction(database: LedgerDatabase, data: LedgerSnapshot) {
  const { preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements } = database;
  for (const table of [preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements]) await table.clear();
  if (data.preferences.length) await preferences.bulkAdd(data.preferences);
  if (data.inventoryItems.length) await inventoryItems.bulkAdd(data.inventoryItems);
  if (data.articleTemplates.length) await articleTemplates.bulkAdd(data.articleTemplates);
  if (data.sales.length) await sales.bulkAdd(data.sales);
  if (data.saleRevisions.length) await saleRevisions.bulkAdd(data.saleRevisions);
  if (data.saleItems.length) await saleItems.bulkAdd(data.saleItems);
  if (data.stockMovements.length) await stockMovements.bulkAdd(data.stockMovements);
}
export const localBackup = createBackupRepository(db);
export const backupService = createBackupService({
  snapshot: localBackup.snapshot,
  replace: data => queueCommand({ kind: 'backup.restore', backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data } }, () => replaceInsideTransaction(db, data)),
});
