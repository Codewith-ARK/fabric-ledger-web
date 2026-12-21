import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LedgerDatabase } from '../../../infrastructure/database/database';
import { createInventoryRepository } from '../../../infrastructure/repositories/inventoryRepository';
import { createSalesRepository } from '../../../infrastructure/repositories/salesRepository';
import { createBackupRepository } from '../../../infrastructure/repositories/backupRepository';
import { createPreferencesRepository } from '../../../infrastructure/repositories/preferencesRepository';
import { createInventoryService } from '../../inventory/application/inventoryService';
import { savePreferences } from '../../preferences/domain';
import { createBackupService } from '../../backup/backupService';
import { createSalesService } from './salesService';
import { calculateBalance } from '../../inventory/domain/rules';
import { currentSales, pieces } from '../domain/rules';
let database: LedgerDatabase, target: LedgerDatabase;
const raw = (lengthUm: number, originalLineId?: string) => ({inventoryItemId:'stock',lengthUm,quantity:1,originalLineId});
const order = (lines: ReturnType<typeof raw>[] | [{templateId:string;quantity:number},ReturnType<typeof raw>]) => ({lines,orderAmountMinor:100000,discountAmountMinor:1000});
const balance = async () => calculateBalance(await database.stockMovements.where('inventoryItemId').equals('stock').toArray());
beforeEach(async()=>{
  database=new LedgerDatabase('fabric-test-'+crypto.randomUUID());target=new LedgerDatabase('fabric-restore-'+crypto.randomUUID());
  await savePreferences({businessName:'Test store',measurementUnit:'METER',theme:'LIGHT'},createPreferencesRepository(database));
  const inventory=createInventoryService(createInventoryRepository(database));
  await inventory.createStock({id:'stock',name:'Cotton',openingLength:10,unit:'METER'});
  await inventory.saveTemplate({id:'shirt',name:'Shirt',stockId:'stock',length:3,unit:'METER',editing:false});
});
afterEach(async()=>{await database.delete();await target.delete();});
describe('direct fabric sales',()=>{
  it('deducts mixed raw and article consumption, counts only article pieces, edits and cancels exactly once',async()=>{
    const repo=createSalesRepository(database), service=createSalesService(repo);
    await service.recordSale({saleId:'s',operationId:'r1'},order([{templateId:'shirt',quantity:2},raw(2_500_000)]));
    expect(await balance()).toBe(1_500_000);
    const s=await repo.snapshot(), view=currentSales(s.sales,s.revisions,s.items)[0]!;
    expect(pieces(view.items)).toBe(2);
    const direct=view.items.find(i=>!i.templateId)!;
    const article=view.items.find(i=>i.templateId)!;
    await service.editSale({saleId:'s',operationId:'r2',expectedRevisionId:'r1'},{...order([]),lines:[{templateId:'shirt',quantity:2,originalLineId:article.id},raw(5_000_000,direct.id)]});
    expect(await balance()).toBe(-1_000_000);
    await service.cancelSale({saleId:'s',operationId:'r3',expectedRevisionId:'r2'});
    expect(await balance()).toBe(10_000_000);
    await expect(service.cancelSale({saleId:'s',operationId:'r4',expectedRevisionId:'r3'})).rejects.toThrow();
    expect(await balance()).toBe(10_000_000);
  });
  it('rejects invalid lengths, spoofed template lengths and invalid raw quantity',async()=>{
    const service=createSalesService(createSalesRepository(database));
    for(const lines of [[raw(0)],[{...raw(1000),quantity:2}],[{templateId:'shirt',quantity:1,lengthUm:1}]]) await expect(service.recordSale({saleId:'s',operationId:'r1'},{...order([]),lines})).rejects.toThrow();
    expect(await balance()).toBe(10_000_000);
  });
  it('round-trips v2 raw sales and accepts a legacy v1 backup',async()=>{
    const source=createBackupService(createBackupRepository(database)), dest=createBackupService(createBackupRepository(target));
    const old=await source.exportBackup(); await dest.restore({...old,version:1});
    const service=createSalesService(createSalesRepository(database));
    await service.recordSale({saleId:'s',operationId:'r1'},order([raw(2_500_000)]));
    const backup=await source.exportBackup(); expect(backup.version).toBe(2);
    await expect(dest.restore({...backup,version:1})).rejects.toThrow();
    await dest.restore(backup); expect((await dest.exportBackup()).data).toEqual(backup.data);
    const tampered=structuredClone(backup);tampered.data.saleItems[0]!.quantity=2;
    await expect(dest.restore(tampered)).rejects.toThrow();
  });
});
