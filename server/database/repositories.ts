import { and, eq, asc, sql, getTableColumns } from 'drizzle-orm';
import type { InventoryRepository, InventoryTransaction } from '../../src/features/inventory/application/contracts';
import type { SalesRepository, SalesTransaction } from '../../src/features/sales/application/contracts';
import type { InventoryItem, StockMovement } from '../../src/features/inventory/domain/model';
import type { SaleItem } from '../../src/features/sales/domain/model';
import type { LedgerSnapshot } from '../../src/features/backup/model';
import type { Preferences } from '../../src/features/preferences/domain';
import type { DatabaseTransaction } from './connection';
import { inventoryItems as stocks, articleTemplates as articles, sales, saleRevisions as revisions, saleItems as items, stockMovements as movements, preferences } from './schema';
import { calculateBalance } from '../../src/features/inventory/domain/rules';

const iso = (value: string) => new Date(value).toISOString();
const { businessId: _stockTenant, balanceUm: _balance, ...stockColumns } = getTableColumns(stocks);
const { businessId: _articleTenant, ...articleColumns } = getTableColumns(articles);
const { businessId: _saleTenant, ...saleColumns } = getTableColumns(sales);
const { businessId: _revisionTenant, ...revisionColumns } = getTableColumns(revisions);
const { businessId: _itemTenant, ...itemColumns } = getTableColumns(items);
const { businessId: _movementTenant, ...movementColumns } = getTableColumns(movements);
const { businessId: _preferencesTenant, ...preferenceColumns } = getTableColumns(preferences);
function itemRow(row: typeof items.$inferSelect | Omit<typeof items.$inferSelect,'businessId'>): SaleItem {
  const { id, revisionId, templateId, inventoryItemId, articleNameSnapshot, lengthUmSnapshot, quantity } = row;
  return { id, revisionId, templateId: templateId ?? undefined, inventoryItemId, articleNameSnapshot, lengthUmSnapshot, quantity };
}
function movementRow(row: Omit<typeof movements.$inferSelect,'businessId'>): StockMovement {
  return { ...row, createdAt:iso(row.createdAt), saleRevisionId: row.saleRevisionId ?? undefined, reason: row.reason ?? undefined };
}
export function repositories(tx: DatabaseTransaction, businessId: string) {
  const stockById = (id: string) => and(eq(stocks.businessId,businessId),eq(stocks.id,id));
  const articleById = (id: string) => and(eq(articles.businessId,businessId),eq(articles.id,id));
  const getStock = async (id: string): Promise<InventoryItem|undefined> => {const row=(await tx.select(stockColumns).from(stocks).where(stockById(id)).limit(1))[0];return row?{...row,createdAt:iso(row.createdAt),updatedAt:iso(row.updatedAt)}:undefined;};
  const getTemplate = async (id: string) => (await tx.select(articleColumns).from(articles).where(articleById(id)).limit(1))[0];
  const balanceForStock = async (id: string) => { const row = (await tx.select({ value: stocks.balanceUm }).from(stocks).where(stockById(id)).limit(1))[0]; if (!row) throw Error('Stock missing'); return row.value; };
  const movementsForStock = async (id: string) => (await tx.select(movementColumns).from(movements).where(and(eq(movements.businessId,businessId),eq(movements.inventoryItemId,id)))).map(movementRow);
  const addMovement = async (movement: StockMovement) => {
    await tx.insert(movements).values({ ...movement,businessId });
    await tx.update(stocks).set({ balanceUm: sql`${stocks.balanceUm} + ${movement.deltaLengthUm}` }).where(stockById(movement.inventoryItemId));
  };
  const inventoryTx: InventoryTransaction = {
    getItem: getStock, getTemplate, balanceForStock, movementsForStock, addMovement,
    async addItem(row) { await tx.insert(stocks).values({ ...row,businessId }); },
    async putItem(row) { await tx.update(stocks).set(row).where(stockById(row.id)); },
    async addTemplate(row) { await tx.insert(articles).values({ ...row,businessId }); },
    async putTemplate(row) { await tx.update(articles).set(row).where(articleById(row.id)); },
    templatesForStock: id => tx.select(articleColumns).from(articles).where(and(eq(articles.businessId,businessId),eq(articles.inventoryItemId,id))),
    async movementForOperation(operationId,stockId) { const row = (await tx.select(movementColumns).from(movements).where(and(eq(movements.businessId,businessId),eq(movements.operationId,operationId),eq(movements.inventoryItemId,stockId))).limit(1))[0]; return row ? movementRow(row) : undefined; },
  };
  const salesTx: SalesTransaction = {
    getStock,getTemplate,balanceForStock,movementsForStock,addMovement,
    async getSale(id) { const row=(await tx.select(saleColumns).from(sales).where(and(eq(sales.businessId,businessId),eq(sales.id,id))).limit(1))[0]; return row?{...row,soldAt:iso(row.soldAt),createdAt:iso(row.createdAt),updatedAt:iso(row.updatedAt)}:undefined; },
    async getRevision(id) { const row=(await tx.select(revisionColumns).from(revisions).where(and(eq(revisions.businessId,businessId),eq(revisions.id,id))).limit(1))[0];return row?{...row,createdAt:iso(row.createdAt)}:undefined; },
    async itemsForRevision(id) { return (await tx.select(itemColumns).from(items).where(and(eq(items.businessId,businessId),eq(items.revisionId,id))).orderBy(asc(items.id))).map(itemRow); },
    async addSale(row) { await tx.insert(sales).values({...row,businessId}); },
    async putSale(row) { await tx.update(sales).set(row).where(and(eq(sales.businessId,businessId),eq(sales.id,row.id))); },
    async addRevision(row) { await tx.insert(revisions).values({...row,businessId}); },
    async addItems(rows) { if(rows.length) await tx.insert(items).values(rows.map(row=>({...row,businessId}))); },
  };
  const inventory: InventoryRepository = { write: operation => operation(inventoryTx), snapshot: async () => ({items: await tx.select(stockColumns).from(stocks).where(eq(stocks.businessId,businessId)), templates: await tx.select(articleColumns).from(articles).where(eq(articles.businessId,businessId)), movements:(await tx.select(movementColumns).from(movements).where(eq(movements.businessId,businessId))).map(movementRow)}) };
  const saleRepo: SalesRepository = { write: operation => operation(salesTx), snapshot: async () => ({sales: await tx.select(saleColumns).from(sales).where(eq(sales.businessId,businessId)), revisions: await tx.select(revisionColumns).from(revisions).where(eq(revisions.businessId,businessId)), items:(await tx.select(itemColumns).from(items).where(eq(items.businessId,businessId))).map(itemRow)}) };
  const savePreferences = async (value: Preferences) => { await tx.insert(preferences).values({...value,businessId}).onConflictDoUpdate({target:preferences.businessId,set:value}); };
  return {inventory,sales:saleRepo,savePreferences};
}

// Full reads and replacement are reserved for first sign-in recovery and import/restore, never routine sync.
export async function readSnapshot(tx: DatabaseTransaction, businessId: string): Promise<LedgerSnapshot> {
  const repos = repositories(tx,businessId);
  const stock = await repos.inventory.snapshot(), orders = await repos.sales.snapshot();
  return {preferences:(await tx.select(preferenceColumns).from(preferences).where(eq(preferences.businessId,businessId))).map(row=>({...row,updatedAt:iso(row.updatedAt)})),inventoryItems:stock.items.map(row=>({...row,createdAt:iso(row.createdAt),updatedAt:iso(row.updatedAt)})),articleTemplates:stock.templates,stockMovements:stock.movements,sales:orders.sales.map(row=>({...row,soldAt:iso(row.soldAt),createdAt:iso(row.createdAt),updatedAt:iso(row.updatedAt)})),saleRevisions:orders.revisions.map(row=>({...row,createdAt:iso(row.createdAt)})),saleItems:orders.items};
}
export async function replaceSnapshot(tx: DatabaseTransaction,businessId: string,data: LedgerSnapshot) {
  await tx.delete(items).where(eq(items.businessId,businessId));
  await tx.delete(movements).where(eq(movements.businessId,businessId));
  await tx.delete(revisions).where(eq(revisions.businessId,businessId));
  await tx.delete(sales).where(eq(sales.businessId,businessId));
  await tx.delete(articles).where(eq(articles.businessId,businessId));
  await tx.delete(stocks).where(eq(stocks.businessId,businessId));
  await tx.delete(preferences).where(eq(preferences.businessId,businessId));
  const totals = new Map<string, StockMovement[]>();
  for(const movement of data.stockMovements) { const group=totals.get(movement.inventoryItemId)??[]; group.push(movement); totals.set(movement.inventoryItemId,group); }
  const stockRows=data.inventoryItems.map(row=>({...row,businessId,balanceUm:calculateBalance(totals.get(row.id)??[])}));
  // Bound the number of SQL parameters for large imports.
  for(let i=0;i<stockRows.length;i+=500) await tx.insert(stocks).values(stockRows.slice(i,i+500));
  for(let i=0;i<data.articleTemplates.length;i+=500) await tx.insert(articles).values(data.articleTemplates.slice(i,i+500).map(row=>({...row,businessId})));
  for(let i=0;i<data.sales.length;i+=500) await tx.insert(sales).values(data.sales.slice(i,i+500).map(row=>({...row,businessId})));
  for(let i=0;i<data.saleRevisions.length;i+=500) await tx.insert(revisions).values(data.saleRevisions.slice(i,i+500).map(row=>({...row,businessId})));
  for(let i=0;i<data.saleItems.length;i+=500) await tx.insert(items).values(data.saleItems.slice(i,i+500).map(row=>({...row,businessId})));
  for(let i=0;i<data.stockMovements.length;i+=500) await tx.insert(movements).values(data.stockMovements.slice(i,i+500).map(row=>({...row,businessId})));
  if(data.preferences[0]) await tx.insert(preferences).values({...data.preferences[0],businessId});
}
