import { toMinor } from '../../../core/money';
import { checkedBalance } from '../../inventory/domain/rules';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { ArticleTemplate } from '../../templates/model';
import type { SaleView } from './rules';

/** A raw fabric line uses a length and stock ID, never a synthetic template. */
export type EditorLine = { key: string; templateId?: string; inventoryItemId?: string; lengthUm?: number | null; quantity: number | null; originalLineId?: string };
export function previewDraft(lines: EditorLine[], gross: number | null, discount: number | null, existing: SaleView | undefined, available: ArticleTemplate[], stock: InventoryRow[]) {
  const oldById = new Map(existing?.items.map(i => [i.id, i]));
  const templates = new Map(available.map(t => [t.id, t]));
  function lineData(line: EditorLine) {
    if (line.originalLineId) {
      const historical = oldById.get(line.originalLineId);
      if (!historical) return undefined;
      const length = historical.templateId ? historical.lengthUmSnapshot : line.lengthUm;
      return {name: historical.articleNameSnapshot, length: length ?? 0, stockId: historical.inventoryItemId};
    }
    if (line.templateId) {
      const template = templates.get(line.templateId);
      return template ? {name: template.name, length: template.lengthUm, stockId: template.inventoryItemId} : undefined;
    }
    const item = stock.find(s => s.isActive && s.id === line.inventoryItemId);
    return item ? {name: item.name, length: line.lengthUm ?? 0, stockId: item.id} : undefined;
  }
  let totalPieces = 0, net: number | null = null, validLines = lines.length > 0;
  let rangeError = false;
  const previous = new Map<string, bigint>(), next = new Map<string, bigint>();
  const deficits: InventoryRow[] = [];
  try {
    for (const item of existing?.items ?? []) previous.set(item.inventoryItemId, (previous.get(item.inventoryItemId) ?? 0n) + BigInt(item.lengthUmSnapshot) * BigInt(item.quantity));
    let count = 0n;
    for (const line of lines) {
      const data = lineData(line), q = line.quantity;
      if (!data || q === null || !Number.isSafeInteger(q) || q < 1 || (!line.templateId && q !== 1) || !Number.isSafeInteger(data.length) || data.length < 1) { validLines = false; continue; }
      const length = BigInt(data.length) * BigInt(q); checkedBalance(length);
      if (line.templateId) count += BigInt(q);
      next.set(data.stockId, (next.get(data.stockId) ?? 0n) + length);
    }
    totalPieces = checkedBalance(count);
    for (const id of new Set([...previous.keys(), ...next.keys()])) {
      const before = previous.get(id) ?? 0n, after = next.get(id) ?? 0n;
      checkedBalance(before); checkedBalance(after);
      const delta = before - after; checkedBalance(delta);
      const row = stock.find(s => s.id === id);
      if (!row) throw Error('Missing stock');
      const projected = checkedBalance(BigInt(row.balanceUm) + delta);
      if (delta !== 0n && projected < 0) deficits.push(row);
    }
  } catch { validLines = false; rangeError = true; }
  if (gross !== null) { try { const amount = toMinor(gross) - toMinor(discount ?? 0); if (amount >= 0) net = amount; } catch { /* invalid amount */ } }
  return {lineData, totalPieces, net, validLines, rangeError, deficits};
}
