import { calculateBalance } from '../inventory/domain/rules';
import { reconcile, pieces } from '../sales/domain/rules';
import type { LedgerSnapshot } from './model';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error('Invalid backup: ' + message);
}
function index<T extends { id: string }>(rows: T[], label: string): Map<string, T> {
  const map = new Map(rows.map(row => [row.id, row]));
  assert(map.size === rows.length, 'duplicate ' + label + ' ID.');
  return map;
}
function group<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const row of rows) { const value = key(row); const list = result.get(value) ?? []; list.push(row); result.set(value, list); }
  return result;
}
export function validateRelationships(data: LedgerSnapshot): void {
  const stocks = index(data.inventoryItems, 'stock'); const templates = index(data.articleTemplates, 'template');
  const sales = index(data.sales, 'sale'); const revisions = index(data.saleRevisions, 'revision');
  index(data.saleItems, 'sale item'); index(data.stockMovements, 'movement');
  if (data.inventoryItems.length || data.sales.length || data.articleTemplates.length || data.stockMovements.length) assert(data.preferences.length === 1, 'business preferences are missing.');
  for (const template of data.articleTemplates) {
    const stock = stocks.get(template.inventoryItemId);
    assert(stock && (!template.isActive || stock.isActive), 'template has missing or inactive stock.');
  }
  for (const revision of data.saleRevisions) {
    assert(sales.has(revision.saleId), 'revision has no sale.');
    assert(revision.discountAmountMinor <= revision.orderAmountMinor, 'discount exceeds order amount.');
  }
  for (const item of data.saleItems) {
    assert(revisions.has(item.revisionId) && stocks.has(item.inventoryItemId), 'sale item has missing references.');
    if (item.templateId !== undefined) assert(templates.has(item.templateId), 'sale item has missing template.');
    else assert(item.quantity === 1, 'fabric line quantity must be one.');
  }
  const operations = new Set<string>();
  const saleMovementTypes = new Set(['SALE', 'RECONCILIATION', 'CANCELLATION']);
  for (const movement of data.stockMovements) {
    assert(stocks.has(movement.inventoryItemId), 'movement references missing stock.');
    const key = JSON.stringify([movement.operationId, movement.inventoryItemId]);
    assert(!operations.has(key), 'duplicate stock operation.'); operations.add(key);
    if (saleMovementTypes.has(movement.type)) assert(movement.saleRevisionId && revisions.has(movement.saleRevisionId) && movement.operationId === movement.saleRevisionId, 'sale movement has invalid revision.');
    else {
      assert(!movement.saleRevisionId, 'manual movement references a sale revision.');
      if (movement.type === 'OPENING' || movement.type === 'RESTOCK') assert(movement.deltaLengthUm > 0, 'incoming stock must be positive.');
      if (movement.type === 'ADJUSTMENT') assert(movement.reason?.trim(), 'stock adjustment reason missing.');
    }
  }
  const bySale = group(data.saleRevisions, row => row.saleId);
  const byRevision = group(data.saleItems, row => row.revisionId);
  const saleMovements = group(data.stockMovements.filter(row => row.saleRevisionId), row => row.saleRevisionId ?? '');
  for (const sale of data.sales) {
    const history = (bySale.get(sale.id) ?? []).sort((a, b) => a.revisionNumber - b.revisionNumber);
    assert(history.length && history.at(-1)?.id === sale.currentRevisionId, 'sale current revision is invalid.');
    let old: LedgerSnapshot['saleItems'] = [];
    for (const [i, rev] of history.entries()) {
      assert(rev.revisionNumber === i + 1, 'revision sequence is invalid.');
      const lines = byRevision.get(rev.id) ?? [];
      assert(rev.status === 'COMPLETED' ? lines.length > 0 : i > 0 && i === history.length - 1 && lines.length === 0, 'sale revision state is invalid.');
      pieces(lines);
      const expected = reconcile(old, lines);
      const actual = saleMovements.get(rev.id) ?? [];
      const kind = rev.status === 'CANCELLED' ? 'CANCELLATION' : i === 0 ? 'SALE' : 'RECONCILIATION';
      assert(actual.length === expected.size && actual.every(row => row.type === kind && expected.get(row.inventoryItemId) === row.deltaLengthUm), 'sale movements do not match revision consumption.');
      old = lines;
    }
  }
  for (const rows of group(data.stockMovements, row => row.inventoryItemId).values()) calculateBalance(rows);
}
