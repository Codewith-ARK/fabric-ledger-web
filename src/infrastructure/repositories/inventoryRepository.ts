import { queueCommand } from '../sync/queue';
import { withActivity } from '../../core/activity';
import type { InventoryRepository, InventoryTransaction } from '../../features/inventory/application/contracts';
import { createInventoryService } from '../../features/inventory/application/inventoryService';
import { db, type LedgerDatabase } from '../database/database';

export function createInventoryRepository(database: LedgerDatabase, insideTransaction = false): InventoryRepository {
  const { inventoryItems, articleTemplates, stockMovements } = database;
  const transaction: InventoryTransaction = {
    getItem: id => inventoryItems.get(id),
    async addItem(item) { await inventoryItems.add(item); },
    async putItem(item) { await inventoryItems.put(item); },
    getTemplate: id => articleTemplates.get(id),
    async addTemplate(template) { await articleTemplates.add(template); },
    async putTemplate(template) { await articleTemplates.put(template); },
    templatesForStock: id => articleTemplates.where('inventoryItemId').equals(id).toArray(),
    movementsForStock: id => stockMovements.where('inventoryItemId').equals(id).toArray(),
    movementForOperation: (operationId, stockId) => stockMovements.where('[operationId+inventoryItemId]').equals([operationId, stockId]).first(),
    async addMovement(movement) { await stockMovements.add(movement); },
  };
  return {
    snapshot: () => database.transaction('r', [inventoryItems, articleTemplates, stockMovements], async () => ({
      items: await inventoryItems.toArray(),
      templates: await articleTemplates.toArray(),
      movements: await stockMovements.toArray(),
    })),
    write: operation => insideTransaction ? operation(transaction) : withActivity(() => database.transaction('rw', [inventoryItems, articleTemplates, stockMovements], () => operation(transaction))),
  };
}

export const inventoryRepository = createInventoryRepository(db);
const local = (clock: { uuid: () => string; now: () => string }) => createInventoryService(createInventoryRepository(db, true), clock.uuid, clock.now);
type Service = ReturnType<typeof createInventoryService>;
export const inventoryService: Service = {
  createStock: input => queueCommand({ kind: 'stock.create', input }, clock => local(clock).createStock(input)),
  renameStock: (id, name) => queueCommand({ kind: 'stock.rename', id, name }, clock => local(clock).renameStock(id, name)),
  setStockActive: (id, active) => queueCommand({ kind: 'stock.active', id, active }, clock => local(clock).setStockActive(id, active)),
  recordMovement: input => queueCommand({ kind: 'stock.move', input }, clock => local(clock).recordMovement(input)),
  saveTemplate: input => queueCommand({ kind: 'article.save', input }, clock => local(clock).saveTemplate(input)),
  setTemplateActive: (id, active) => queueCommand({ kind: 'article.active', id, active }, clock => local(clock).setTemplateActive(id, active)),
};
