import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LedgerDatabase } from '../../../infrastructure/database/database';
import { createInventoryRepository } from '../../../infrastructure/repositories/inventoryRepository';
import { createInventoryService } from '../../inventory/application/inventoryService';
import { createSalesRepository } from '../../../infrastructure/repositories/salesRepository';
import { calculateBalance } from '../../inventory/domain/rules';
import { currentSales, type SaleDraft } from '../domain/rules';
import { createSalesService } from './salesService';
import { filterSales, summarizeSales } from '../../dashboard/domain/reporting';
let database: LedgerDatabase;
let service: ReturnType<typeof createSalesService>;
let inventory: ReturnType<typeof createInventoryService>;
let repository: ReturnType<typeof createSalesRepository>;
const command = { saleId: 'sale-a', operationId: 'rev-1' };
const timestamp = '2026-12-15T20:00:00.000Z';
function draft(lines: SaleDraft['lines'], orderAmountMinor = 100_000, discountAmountMinor = 10_000): SaleDraft { return { lines, orderAmountMinor, discountAmountMinor }; }
async function balance(id: string) { return calculateBalance(await database.stockMovements.where('inventoryItemId').equals(id).toArray()); }
async function view() { const s = await repository.snapshot(); const row = currentSales(s.sales, s.revisions, s.items)[0]; if (!row) throw Error('Missing sale'); return row; }
beforeEach(async () => {
  database = new LedgerDatabase('sales-test-' + crypto.randomUUID());
  inventory = createInventoryService(createInventoryRepository(database));
  repository = createSalesRepository(database);
  service = createSalesService(repository, () => crypto.randomUUID(), () => timestamp);
  for (const id of ['a', 'b']) await inventory.createStock({ id, name: id, openingLength: 10, unit: 'METER' });
  for (const [id, stockId, length] of [['shirt', 'a', 3], ['shalwar', 'a', 2.5], ['dupatta', 'b', 2]] as const) await inventory.saveTemplate({ id, name: id, stockId, length, unit: 'METER', editing: false });
});
afterEach(async () => { await database.delete(); });
describe('atomic sales and reconciliation', () => {
  it('deducts shared and independent stock and permits negative balances', async () => {
    const result = await service.recordSale(command, draft([{templateId:'shirt',quantity:3},{templateId:'shalwar',quantity:2},{templateId:'dupatta',quantity:1}]));
    expect(await balance('a')).toBe(-4_000_000); expect(await balance('b')).toBe(8_000_000); expect(result.negativeStockIds).toEqual(['a']);
    expect(await database.stockMovements.where('saleRevisionId').equals('rev-1').count()).toBe(2);
  });
  it('preserves historical measurement and stock mapping after template edits', async () => {
    await service.recordSale(command, draft([{templateId:'shirt',quantity:1}]));
    const first = (await view()).items[0]!;
    await inventory.saveTemplate({ id:'shirt', name:'new shirt', stockId:'b', length:4, unit:'METER', editing:true });
    await service.editSale({saleId:command.saleId,operationId:'rev-2',expectedRevisionId:'rev-1'}, draft([{templateId:'shirt',quantity:2,originalLineId:first.id},{templateId:'shirt',quantity:1}]));
    expect(await balance('a')).toBe(4_000_000); expect(await balance('b')).toBe(6_000_000);
    const row = await view(); expect(row.items.map(i=>i.lengthUmSnapshot).sort()).toEqual([3_000_000,4_000_000]);
  });
  it('replaces articles across stocks and cancels the edited sale once', async () => {
    await service.recordSale(command,draft([{templateId:'shirt',quantity:2}]));
    await service.editSale({saleId:command.saleId,operationId:'rev-2',expectedRevisionId:'rev-1'},draft([{templateId:'dupatta',quantity:3}]));
    expect(await balance('a')).toBe(10_000_000); expect(await balance('b')).toBe(4_000_000);
    await service.cancelSale({saleId:command.saleId,operationId:'rev-3',expectedRevisionId:'rev-2'});
    await expect(service.cancelSale({saleId:command.saleId,operationId:'rev-4',expectedRevisionId:'rev-3'})).rejects.toThrow('This sale cannot be changed.');
    expect(await balance('a')).toBe(10_000_000);
    expect(await balance('b')).toBe(10_000_000);
    const cancelled = await view();
    expect(cancelled.sale.currentRevisionId).toBe('rev-3');
    expect(cancelled.revision.status).toBe('CANCELLED');
    expect(cancelled.items).toEqual([]);
    expect(await database.saleRevisions.count()).toBe(3);
    const movements = await database.stockMovements.where('saleRevisionId').equals('rev-3').toArray();
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ inventoryItemId: 'b', type: 'CANCELLATION', deltaLengthUm: 6_000_000 });
    expect(await database.stockMovements.where('saleRevisionId').equals('rev-4').count()).toBe(0);
    expect(summarizeSales([cancelled])).toEqual({count:0,revenueMinor:0,pieceCount:0});
  });
  it('price-only edits produce no movement and reports use the current revision', async () => {
    await service.recordSale(command,draft([{templateId:'shirt',quantity:2}]));
    const first = (await view()).items[0]!;
    await service.editSale({saleId:command.saleId,operationId:'rev-2',expectedRevisionId:'rev-1'},draft([{templateId:'shirt',quantity:2,originalLineId:first.id}],200_000,20_000));
    expect(await database.stockMovements.where('saleRevisionId').equals('rev-2').count()).toBe(0);
    expect(summarizeSales([await view()])).toEqual({count:1,revenueMinor:180_000,pieceCount:2});
    expect(filterSales([await view()],'2026-12-16','2026-12-16','Asia/Karachi')).toHaveLength(1);
    expect(filterSales([await view()],'2026-12-15','2026-12-15','Asia/Karachi')).toHaveLength(0);
  });
  it('rejects repeated operations and stale revisions without changing stock', async () => {
    const d = draft([{templateId:'shirt',quantity:1}]);
    const results = await Promise.allSettled([service.recordSale(command,d),service.recordSale(command,d)]);
    expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
    await service.editSale({saleId:command.saleId,operationId:'rev-2',expectedRevisionId:'rev-1'},d);
    await expect(service.editSale({saleId:command.saleId,operationId:'rev-3',expectedRevisionId:'rev-1'},d)).rejects.toThrow('changed');
    expect(await balance('a')).toBe(7_000_000);
  });
  it('rejects invalid discounts, quantities and inactive new templates', async () => {
    await expect(service.recordSale(command,draft([{templateId:'shirt',quantity:0}]))).rejects.toThrow();
    await expect(service.recordSale(command,draft([{templateId:'shirt',quantity:1}],10,11))).rejects.toThrow();
    await inventory.setTemplateActive('shirt',false);
    await expect(service.recordSale(command,draft([{templateId:'shirt',quantity:1}]))).rejects.toThrow();
    expect(await database.sales.count()).toBe(0); expect(await balance('a')).toBe(10_000_000);
  });
  it('rolls back all writes on a late primary-key collision', async () => {
    // Two lines receive the same ID. The bulk insert fails after movement and revision writes.
    const bad = createSalesService(repository, () => 'collision', () => timestamp);
    await expect(bad.recordSale(command,draft([{templateId:'shirt',quantity:1},{templateId:'shalwar',quantity:1}]))).rejects.toThrow();
    expect(await database.saleRevisions.count()).toBe(0); expect(await database.saleItems.count()).toBe(0); expect(await database.sales.count()).toBe(0); expect(await balance('a')).toBe(10_000_000);
  });
  it('persists revision history after reopening the database', async () => {
    await service.recordSale(command,draft([{templateId:'shirt',quantity:1}])); database.close(); await database.open();
    expect((await view()).revision.id).toBe('rev-1'); expect(await balance('a')).toBe(7_000_000);
  });
});
