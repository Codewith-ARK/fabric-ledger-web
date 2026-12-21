import { describe, expect, it } from 'vitest';
import { recentChoices, visibleChoices } from './recentItems';
import type { SaleView } from './rules';
const available = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, name: id.toUpperCase() }));
function row(id: string, date: string, refs: { templateId?: string; inventoryItemId: string ;}[], cancelled = false): SaleView {
  return { sale: { id, currentRevisionId: id, soldAt: date, createdAt: date, updatedAt: date }, revision: { id, saleId: id, revisionNumber: 1, orderAmountMinor: 100, discountAmountMinor: 0, currency: 'PKR', status: cancelled ? 'CANCELLED' : 'COMPLETED', createdAt: date }, items: refs.map((ref, i) => ({ id: id + '-' + i, revisionId: id, ...ref, articleNameSnapshot: 'item', lengthUmSnapshot: 1_000_000, quantity: 1 })) };
}
const ids = (rows: { id: string ;}[]) => rows.map(r => r.id);
describe('recent sale items', () => {
  it('shows all items without a selector for three or fewer', () => { expect(ids(recentChoices(available.slice(0, 3), [], 'article'))).toEqual(['a', 'b', 'c']); });
  it('orders by completed sales, deduplicates, ignores cancelled and unavailable choices', () => {
    const sales = [row('1', '2026-01-01T00:00:00Z', [{ templateId: 'e', inventoryItemId: 'a' }, { templateId: 'c', inventoryItemId: 'a' }]), row('2', '2026-01-02T00:00:00Z', [{ templateId: 'd', inventoryItemId: 'a' }, { templateId: 'd', inventoryItemId: 'a' }, { templateId: 'archived', inventoryItemId: 'a' }]), row('3', '2026-01-03T00:00:00Z', [{ templateId: 'b', inventoryItemId: 'a' }], true)];
    expect(ids(recentChoices(available, sales, 'article'))).toEqual(['d', 'e', 'c']);
  });
  it('keeps direct fabric choices separate from article stock', () => { const sales = [row('1', '2026-01-01T00:00:00Z', [{ inventoryItemId: 'e' }]), row('2', '2026-01-02T00:00:00Z', [{ templateId: 'a', inventoryItemId: 'd' }])]; expect(ids(recentChoices(available, sales, 'fabric'))).toEqual(['e', 'a', 'b']); });
  it('uses deterministic suggestions and retains selected items outside recent three', () => { const recent = recentChoices([...available].reverse(), [], 'article'); expect(ids(recent)).toEqual(['a', 'b', 'c']); expect(ids(visibleChoices(available, recent, new Set(['e', 'b', 'missing'])))).toEqual(['a', 'b', 'c', 'e']); });
});
