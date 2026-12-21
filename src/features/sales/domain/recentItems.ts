import type { SaleView } from './rules';
export const RECENT_LIMIT = 3;
export type Choice = { id: string; name: string; };
/** Recency is based on recorded, completed sales. Never show an archived/deleted choice. */
export function recentChoices<T extends Choice>(available: readonly T[], sales: readonly SaleView[], kind: 'article' | 'fabric'): T[] {
  if (available.length <= RECENT_LIMIT) return [...available];
  const byId = new Map(available.map(item => [item.id, item]));
  const seen = new Set<string>();
  const result: T[] = [];
  function add(id: string | undefined) {
    if (!id || seen.has(id) || result.length >= RECENT_LIMIT) return;
    const item = byId.get(id); if (item) { seen.add(id); result.push(item); }
  }
  const ordered = [...sales].filter(row => row.revision.status === 'COMPLETED').sort((a, b) => b.sale.soldAt.localeCompare(a.sale.soldAt) || b.sale.id.localeCompare(a.sale.id));
  for (const row of ordered) {
    for (const line of row.items) {
      add(kind === 'article' ? line.templateId : line.templateId ? undefined : line.inventoryItemId);
      if (result.length === RECENT_LIMIT) return result;
    }
  }
  // New businesses have no recents. Fill remaining slots with stable alphabetic suggestions.
  for (const item of [...available].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))) add(item.id);
  return result;
}
/** Keep every chosen line accessible even if it was not one of the three shortcuts. */
export function visibleChoices<T extends Choice>(available: readonly T[], recents: readonly T[], selected: ReadonlySet<string>): T[] {
  const byId = new Map(available.map(item => [item.id, item]));
  const ids = new Set([...recents.map(item => item.id), ...selected]);
  return [...ids].flatMap(id => { const item = byId.get(id); return item ? [item] : []; });
}
