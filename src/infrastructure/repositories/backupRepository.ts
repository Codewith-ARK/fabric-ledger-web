import { withActivity } from '../../core/activity';
import type { BackupRepository } from '../../features/backup/model';
import { createBackupService } from '../../features/backup/backupService';
import { db, type LedgerDatabase } from '../database/database';
export function createBackupRepository(database: LedgerDatabase): BackupRepository {
  const { preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements } = database;
  const tables = [preferences, inventoryItems, articleTemplates, sales, saleRevisions, saleItems, stockMovements];
  return {
    snapshot: () => database.transaction('r', tables, async () => ({ preferences: await preferences.toArray(), inventoryItems: await inventoryItems.toArray(), articleTemplates: await articleTemplates.toArray(), sales: await sales.toArray(), saleRevisions: await saleRevisions.toArray(), saleItems: await saleItems.toArray(), stockMovements: await stockMovements.toArray() })),
    replace: data => withActivity(() => database.transaction('rw', tables, async () => {
      for (const table of tables) await table.clear();
      await preferences.bulkAdd(data.preferences); await inventoryItems.bulkAdd(data.inventoryItems); await articleTemplates.bulkAdd(data.articleTemplates);
      await sales.bulkAdd(data.sales); await saleRevisions.bulkAdd(data.saleRevisions); await saleItems.bulkAdd(data.saleItems); await stockMovements.bulkAdd(data.stockMovements);
    })),
  };
}
export const backupService = createBackupService(createBackupRepository(db));
