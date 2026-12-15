import { withActivity } from '../../core/activity';
import type { InventoryRepository, InventoryTransaction } from '../../features/inventory/application/contracts';
import { createInventoryService } from '../../features/inventory/application/inventoryService';
import { db, type LedgerDatabase } from '../database/database';

export function createInventoryRepository(database: LedgerDatabase): InventoryRepository {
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
    write: operation => withActivity(() => database.transaction('rw', [inventoryItems, articleTemplates, stockMovements], () => operation(transaction))),
  };
}

export const inventoryRepository = createInventoryRepository(db);
export const inventoryService = createInventoryService(inventoryRepository);
