import { checkedBalance } from '../../inventory/domain/rules';
import type { Sale, SaleItem, SaleRevision } from './model';

export interface DraftLine { templateId?: string; inventoryItemId?: string; lengthUm?: number; quantity: number; originalLineId?: string }
export interface SaleDraft { lines: DraftLine[]; orderAmountMinor: number; discountAmountMinor: number }
export interface SaleView { sale: Sale; revision: SaleRevision; items: SaleItem[] }

export function validateDraft(draft: SaleDraft): void {
  if (!draft.lines.length) throw new Error('Add an article or a fabric length.');
  if (!Number.isSafeInteger(draft.orderAmountMinor) || draft.orderAmountMinor < 0 || !Number.isSafeInteger(draft.discountAmountMinor) || draft.discountAmountMinor < 0 || draft.discountAmountMinor > draft.orderAmountMinor) throw new Error('Discount must be between zero and the order amount.');
  const originals = new Set<string>();
  for (const line of draft.lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) throw new Error('Enter a positive whole quantity.');
    if (line.templateId) {
      if (line.inventoryItemId !== undefined || line.lengthUm !== undefined) throw new Error('Article length is fixed by its template.');
    } else if (line.templateId !== undefined || !line.inventoryItemId || !Number.isSafeInteger(line.lengthUm) || (line.lengthUm ?? 0) <= 0 || line.quantity !== 1) {
      throw new Error('Select fabric and enter a positive length.');
    }
    if (line.originalLineId) {
      if (originals.has(line.originalLineId)) throw new Error('A historical line cannot be used twice.');
      originals.add(line.originalLineId);
    }
  }
}
export function consumption(items: readonly Pick<SaleItem, 'inventoryItemId' | 'lengthUmSnapshot' | 'quantity'>[]): Map<string, bigint> {
  const sums = new Map<string, bigint>();
  for (const item of items) {
    if (!Number.isSafeInteger(item.lengthUmSnapshot) || item.lengthUmSnapshot <= 0 || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) throw new Error('Invalid article quantity or measurement.');
    sums.set(item.inventoryItemId, (sums.get(item.inventoryItemId) ?? 0n) + BigInt(item.lengthUmSnapshot) * BigInt(item.quantity));
  }
  for (const total of sums.values()) checkedBalance(total);
  return sums;
}
export function reconcile(oldItems: readonly SaleItem[], newItems: readonly SaleItem[]): Map<string, number> {
  const old = consumption(oldItems), next = consumption(newItems);
  const changes = new Map<string, number>();
  for (const id of [...new Set([...old.keys(), ...next.keys()])].sort()) {
    const delta = checkedBalance((old.get(id) ?? 0n) - (next.get(id) ?? 0n));
    if (delta) changes.set(id, delta);
  }
  return changes;
}
export function pieces(items: readonly SaleItem[]): number {
  return checkedBalance(items.reduce((total, item) => total + BigInt(item.templateId ? item.quantity : 0), 0n));
}
export function netAmount(revision: SaleRevision): number { return revision.orderAmountMinor - revision.discountAmountMinor; }
export function currentSales(sales: Sale[], revisions: SaleRevision[], items: SaleItem[]): SaleView[] {
  const byRevision = new Map(revisions.map(revision => [revision.id, revision]));
  const lines = new Map<string, SaleItem[]>();
  for (const item of items) { const group = lines.get(item.revisionId) ?? []; group.push(item); lines.set(item.revisionId, group); }
  return sales.map(sale => {
    const revision = byRevision.get(sale.currentRevisionId);
    if (!revision || revision.saleId !== sale.id) throw new Error('A sale revision is missing.');
    return { sale, revision, items: lines.get(revision.id) ?? [] };
  }).sort((a, b) => b.sale.soldAt.localeCompare(a.sale.soldAt) || b.sale.id.localeCompare(a.sale.id));
}

export function fabricLength(items: readonly SaleItem[]): number {
  return checkedBalance(items.reduce((total, item) => total + BigInt(item.templateId ? 0 : item.lengthUmSnapshot), 0n));
}
