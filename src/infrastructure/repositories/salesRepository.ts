import { withActivity } from '../../core/activity';
import type { SalesRepository, SalesTransaction } from '../../features/sales/application/contracts';
import { createSalesService } from '../../features/sales/application/salesService';
import { db, type LedgerDatabase } from '../database/database';
export function createSalesRepository(database: LedgerDatabase): SalesRepository {
  const { sales, saleRevisions, saleItems, inventoryItems, articleTemplates, stockMovements } = database;
  const tx: SalesTransaction = {
    getSale: id => sales.get(id), getRevision: id => saleRevisions.get(id),
    itemsForRevision: id => saleItems.where('revisionId').equals(id).toArray(),
    getStock: id => inventoryItems.get(id), getTemplate: id => articleTemplates.get(id),
    movementsForStock: id => stockMovements.where('inventoryItemId').equals(id).toArray(),
    // Keep write promises in Dexie's transaction context instead of wrapping them in native async functions.
    addSale: sale => sales.add(sale).then(() => undefined),
    putSale: sale => sales.put(sale).then(() => undefined),
    addRevision: revision => saleRevisions.add(revision).then(() => undefined),
    addItems: items => saleItems.bulkAdd(items).then(() => undefined),
    addMovement: movement => stockMovements.add(movement).then(() => undefined),
  };
  return {
    snapshot: () => database.transaction('r', [sales, saleRevisions, saleItems], async () => ({ sales: await sales.toArray(), revisions: await saleRevisions.toArray(), items: await saleItems.toArray() })),
    write: operation => withActivity(() => database.transaction('rw', [sales, saleRevisions, saleItems, inventoryItems, articleTemplates, stockMovements], () => operation(tx))),
  };
}
export const salesRepository = createSalesRepository(db);
export const salesService = createSalesService(salesRepository);
