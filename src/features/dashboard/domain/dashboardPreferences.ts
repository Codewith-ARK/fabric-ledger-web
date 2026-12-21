export const DASHBOARD_CARDS = [
  { id: 'summary', label: 'Sales summary' },
  { id: 'quickSale', label: 'Quick sales' },
  { id: 'trend', label: 'Revenue chart' },
  { id: 'recent', label: 'Recent sales' },
  { id: 'inventory', label: 'Stock overview' },
  { id: 'stockWarning', label: 'Negative stock' },
  { id: 'backup', label: 'Backup reminder' },
] as const;
export type DashboardCard = typeof DASHBOARD_CARDS[number]['id'];
export type DashboardPreferences = { visible: Record<DashboardCard, boolean>; first: 'summary' | 'quickSale'; };
export function defaultDashboardPreferences(): DashboardPreferences {
  return { visible: { summary: true, quickSale: true, trend: true, recent: true, inventory: true, stockWarning: true, backup: true }, first: 'summary' };
}
/** Unknown, missing or invalid settings retain defaults; new cards appear by default. */
export function normalizeDashboardPreferences(value: unknown): DashboardPreferences {
  const defaults = defaultDashboardPreferences();
  if (!value || typeof value !== 'object') return defaults;
  const candidate = value as { visible?: Partial<Record<DashboardCard, unknown>>; first?: unknown; };
  for (const { id } of DASHBOARD_CARDS) {
    const visible = candidate.visible?.[id];
    if (typeof visible === 'boolean') defaults.visible[id] = visible;
  }
  if (candidate.first === 'quickSale') defaults.first = 'quickSale';
  return defaults;
}
