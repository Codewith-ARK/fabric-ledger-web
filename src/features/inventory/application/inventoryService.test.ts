import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LedgerDatabase } from '../../../infrastructure/database/database';
import { createInventoryRepository } from '../../../infrastructure/repositories/inventoryRepository';
import { calculateBalance, inventoryRows } from '../domain/rules';
import { createInventoryService } from './inventoryService';

let database: LedgerDatabase;
let repository: ReturnType<typeof createInventoryRepository>;
let service: ReturnType<typeof createInventoryService>;

beforeEach(() => {
  database = new LedgerDatabase('inventory-test-' + crypto.randomUUID());
  repository = createInventoryRepository(database);
  service = createInventoryService(repository);
});
afterEach(async () => { await database.delete(); });

const stock = (id: string, openingLength = 10) => service.createStock({ id, name: 'Fabric ' + id, openingLength, unit: 'METER' });
const template = (id: string, stockId: string, length = 2.5) => service.saveTemplate({ id, name: 'Article ' + id, stockId, length, unit: 'METER', editing: false });
async function rows() {
  const data = await repository.snapshot();
  return inventoryRows(data.items, data.templates, data.movements);
}

describe('inventory operations', () => {
  it('creates opening stock once, including repeated submission', async () => {
    await stock('a'); await stock('a');
    const data = await repository.snapshot();
    expect(data.items).toHaveLength(1);
    expect(data.movements).toHaveLength(1);
    expect(calculateBalance(data.movements)).toBe(10_000_000);
  });
  it('supports shared and independent stock without reserving fabric', async () => {
    await stock('a'); await stock('b');
    await template('shirt', 'a', 3); await template('shalwar', 'a'); await template('dupatta', 'b');
    expect((await rows()).map(row => [row.balanceUm, row.activeTemplateCount])).toEqual([[10_000_000, 2], [10_000_000, 1]]);
  });
  it('allows negative adjustments and subsequent restock in yards', async () => {
    await stock('a', 1);
    await service.recordMovement({ stockId: 'a', operationId: 'adjust-1', kind: 'ADJUSTMENT', direction: 'REMOVE', amount: 2, unit: 'METER', reason: 'Count correction' });
    expect((await rows())[0]?.balanceUm).toBe(-1_000_000);
    await service.recordMovement({ stockId: 'a', operationId: 'restock-1', kind: 'RESTOCK', amount: 2, unit: 'YARD' });
    expect((await rows())[0]?.balanceUm).toBe(828_800);
  });
  it('deduplicates concurrent movement writes and rejects changed retries', async () => {
    await stock('a', 0);
    const input = { stockId: 'a', operationId: 'same', kind: 'RESTOCK' as const, amount: 4, unit: 'METER' as const };
    await Promise.all([service.recordMovement(input), service.recordMovement(input)]);
    await expect(service.recordMovement({ ...input, amount: 5 })).rejects.toThrow('different values');
    expect((await repository.snapshot()).movements).toHaveLength(1);
    expect((await rows())[0]?.balanceUm).toBe(4_000_000);
  });
  it('requires active stock for templates and protects referenced stock from archiving', async () => {
    await stock('a'); await template('shirt', 'a');
    await expect(template('missing', 'unknown')).rejects.toThrow('active stock');
    await expect(service.setStockActive('a', false)).rejects.toThrow('active templates');
    await service.setTemplateActive('shirt', false);
    await service.setStockActive('a', false);
    await expect(service.setTemplateActive('shirt', true)).rejects.toThrow('active stock');
    await service.setStockActive('a', true);
    await service.setTemplateActive('shirt', true);
    expect((await rows())[0]?.activeTemplateCount).toBe(1);
    expect((await rows())[0]?.balanceUm).toBe(10_000_000);
  });
  it('keeps exact length on metadata-only edit in another unit', async () => {
    await stock('a'); await template('shirt', 'a', 2.345678);
    await service.saveTemplate({ id: 'shirt', name: 'Renamed', stockId: 'a', unit: 'YARD', editing: true });
    expect((await repository.snapshot()).templates[0]?.lengthUm).toBe(2_345_678);
    await service.saveTemplate({ id: 'shirt', name: 'Renamed', stockId: 'a', length: 3, unit: 'YARD', editing: true });
    expect((await repository.snapshot()).templates[0]?.lengthUm).toBe(2_743_200);
  });
  it('rejects invalid input before writing', async () => {
    await expect(stock('a', -1)).rejects.toThrow();
    await stock('a', 0);
    await expect(template('zero', 'a', 0)).rejects.toThrow();
    await expect(service.recordMovement({ stockId: 'a', operationId: 'bad', kind: 'ADJUSTMENT', direction: 'REMOVE', amount: 2, unit: 'METER', reason: ' ' })).rejects.toThrow();
    expect((await repository.snapshot()).movements).toHaveLength(0);
  });
  it('rolls back the stock creation if its opening movement fails', async () => {
    // Force a real unique-key collision on the opening movement ID.
    await stock('a');
    const id = (await repository.snapshot()).movements[0]?.id;
    if (!id) throw new Error('Missing opening movement');
    const collisionService = createInventoryService(repository, () => id);
    await expect(collisionService.createStock({ id: 'b', name: 'New stock', openingLength: 5, unit: 'METER' })).rejects.toThrow();
    expect((await repository.snapshot()).items.map(item => item.id)).toEqual(['a']);
  });
  it('preserves stock and templates after database reopen', async () => {
    await stock('a'); await template('shirt', 'a');
    database.close();
    await database.open();
    expect((await rows())[0]?.balanceUm).toBe(10_000_000);
    expect((await repository.snapshot()).templates).toHaveLength(1);
  });
});
