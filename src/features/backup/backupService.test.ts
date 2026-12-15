import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LedgerDatabase } from '../../infrastructure/database/database';
import { createBackupRepository } from '../../infrastructure/repositories/backupRepository';
import { createInventoryRepository } from '../../infrastructure/repositories/inventoryRepository';
import { createInventoryService } from '../inventory/application/inventoryService';
import { createSalesRepository } from '../../infrastructure/repositories/salesRepository';
import { createSalesService } from '../sales/application/salesService';
import { createPreferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { savePreferences } from '../preferences/domain';
import { createBackupService } from './backupService';
let database: LedgerDatabase;
let target: LedgerDatabase;
beforeEach(async () => {
  database = new LedgerDatabase('backup-source-' + crypto.randomUUID()); target = new LedgerDatabase('backup-target-' + crypto.randomUUID());
  await savePreferences({businessName:'Test store',measurementUnit:'YARD',theme:'LIGHT'},createPreferencesRepository(database));
  const inventory = createInventoryService(createInventoryRepository(database));
  await inventory.createStock({id:'a',name:'Cotton',openingLength:1,unit:'METER'});
  await inventory.saveTemplate({id:'shirt',name:'Shirt',stockId:'a',length:3,unit:'METER',editing:false});
  const sales = createSalesService(createSalesRepository(database));
  await sales.recordSale({saleId:'sale-a',operationId:'rev-1'},{lines:[{templateId:'shirt',quantity:2}],orderAmountMinor:1000,discountAmountMinor:50});
});
afterEach(async () => { await database.delete(); await target.delete(); });
describe('backup and restoration', () => {
  it('round-trips all records and preserves negative stock', async () => {
    const source = createBackupService(createBackupRepository(database)); const backup = await source.exportBackup();
    const dest = createBackupService(createBackupRepository(target)); await dest.restore(dest.preview(JSON.stringify(backup)));
    expect((await dest.exportBackup()).data).toEqual(backup.data);
  });
  it('rejects malformed, incompatible or tampered backups before clearing records', async () => {
    const repo = createBackupRepository(database); const service = createBackupService(repo); const backup = await service.exportBackup();
    await expect(service.restore({...backup,version:999})).rejects.toThrow();
    const tampered = structuredClone(backup); tampered.data.stockMovements.find(row=>row.type==='SALE')!.deltaLengthUm = -1;
    await expect(service.restore(tampered)).rejects.toThrow('movements');
    const orphan = structuredClone(backup); orphan.data.articleTemplates[0]!.inventoryItemId='missing'; await expect(service.restore(orphan)).rejects.toThrow();
    const duplicate = structuredClone(backup); duplicate.data.saleItems.push(duplicate.data.saleItems[0]!); await expect(service.restore(duplicate)).rejects.toThrow('duplicate');
    expect(await repo.snapshot()).toEqual(backup.data);
  });
  it('rolls back the replacement transaction on duplicate primary keys', async () => {
    const repo = createBackupRepository(database); const original = await repo.snapshot();
    const invalid = structuredClone(original); invalid.saleItems.push(invalid.saleItems[0]!);
    await expect(repo.replace(invalid)).rejects.toThrow(); expect(await repo.snapshot()).toEqual(original);
  });
  it('replaces rather than merges and can restore an empty business', async () => {
    const source = createBackupService(createBackupRepository(database)); const empty = await createBackupService(createBackupRepository(target)).exportBackup();
    await source.restore(empty); expect((await source.exportBackup()).data).toEqual(empty.data);
  });
});
