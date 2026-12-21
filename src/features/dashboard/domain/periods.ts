import { businessDate, filterSales, summarizeSales } from './reporting';
import type { SaleView } from '../../sales/domain/rules';
import { checkedBalance } from '../../inventory/domain/rules';
export type DashboardPeriod = 'Today' | '7 days' | '30 days';
export const DASHBOARD_PERIODS: DashboardPeriod[] = ['Today', '7 days', '30 days'];
const DAYS: Record<DashboardPeriod, number> = { Today: 1, '7 days': 7, '30 days': 30 };
export function calendarDays(end: string, count: number): string[] {
  const date = new Date(end + 'T00:00:00Z');
  return Array.from({ length: count }, (_, i) => { const day = new Date(date); day.setUTCDate(date.getUTCDate() - (count - i - 1)); return day.toISOString().slice(0, 10); });
}
export function periodReport(rows: SaleView[], now: string, timezone: string, period: DashboardPeriod) {
  const end = businessDate(now, timezone);
  const days = calendarDays(end, DAYS[period]);
  const start = days[0] ?? end;
  const selected = filterSales(rows, start, end, timezone);
  const trendDays = calendarDays(end, period === 'Today' ? 7 : DAYS[period]);
  const groups = new Map<string, SaleView[]>();
  for (const row of filterSales(rows, trendDays[0] ?? end, end, timezone)) {
    const key = businessDate(row.sale.soldAt, timezone);
    const group = groups.get(key) ?? []; group.push(row); groups.set(key, group);
  }
  return { start, end, summary: summarizeSales(selected), fabricLengthUm: checkedBalance(selected.filter(row => row.revision.status === 'COMPLETED').reduce((sum, row) => sum + row.items.reduce((length, item) => length + BigInt(item.templateId ? 0 : item.lengthUmSnapshot), 0n), 0n)), trend: trendDays.map(day => ({ day, revenueMinor: summarizeSales(groups.get(day) ?? []).revenueMinor })) };
}
