import { describe, expect, it } from 'vitest';
import { defaultDashboardPreferences, normalizeDashboardPreferences, DASHBOARD_CARDS } from './dashboardPreferences';
describe('dashboard display preferences', () => {
  it('shows all cards by default and puts summary first', () => { const p = defaultDashboardPreferences(); expect(DASHBOARD_CARDS.every(card => p.visible[card.id])).toBe(true); expect(p.first).toBe('summary'); });
  it('preserves choices and fills missing cards with defaults', () => { const p = normalizeDashboardPreferences({ visible: { summary: false, backup: false, trend: 'bad', extra: true }, first: 'quickSale' }); expect(p.visible.summary).toBe(false); expect(p.visible.backup).toBe(false); expect(p.visible.trend).toBe(true); expect(p.visible.recent).toBe(true); expect(p.first).toBe('quickSale'); });
  it('recovers from malformed preferences', () => { for (const value of [null, 42, 'bad', [], { visible: null, first: 'unknown' }]) expect(normalizeDashboardPreferences(value)).toEqual(defaultDashboardPreferences()); });
  it('allows hiding every card and resetting without mutating defaults', () => { const p = defaultDashboardPreferences(); for (const key of DASHBOARD_CARDS) p.visible[key.id] = false; expect(Object.values(normalizeDashboardPreferences(p).visible).some(Boolean)).toBe(false); expect(defaultDashboardPreferences().visible.summary).toBe(true); });
});
