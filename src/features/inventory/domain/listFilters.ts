import type { InventoryRow } from './rules';
import type { ArticleTemplate } from '../../templates/model';
export type StockStatus = 'active' | 'negative' | 'archived' | 'all';
export type TemplateStatus = 'active' | 'archived' | 'all';
const matches = (value: string, query: string) => value.toLowerCase().includes(query.trim().toLowerCase());
export function filterStock(rows: InventoryRow[], query: string, status: StockStatus, id?: string | null) {
  return rows.filter(row => (!id || row.id === id) && matches(row.name, query) && (status === 'all' || (status === 'active' && row.isActive) || (status === 'negative' && row.balanceUm < 0) || (status === 'archived' && !row.isActive)));
}
export function filterTemplates(templates: ArticleTemplate[], rows: InventoryRow[], query: string, status: TemplateStatus) {
  const names = new Map(rows.map(r => [r.id, r.name]));
  return templates.filter(t => matches(t.name + ' ' + (names.get(t.inventoryItemId) ?? ''), query) && (status === 'all' || (status === 'active' ? t.isActive : !t.isActive)));
}
