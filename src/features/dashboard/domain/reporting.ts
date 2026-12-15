import { checkedBalance } from '../../inventory/domain/rules';
import { netAmount, pieces, type SaleView } from '../../sales/domain/rules';
export function businessDate(timestamp: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(timestamp));
  const part = (type: string) => parts.find(value => value.type === type)?.value ?? '';
  return [part('year'), part('month'), part('day')].join('-');
}
export function filterSales(rows: SaleView[], from: string, to: string, timezone: string): SaleView[] {
  return rows.filter(row => { const date = businessDate(row.sale.soldAt, timezone); return (!from || date >= from) && (!to || date <= to); });
}
export function summarizeSales(rows: readonly SaleView[]) {
  const completed = rows.filter(row => row.revision.status === 'COMPLETED');
  return {
    count: completed.length,
    revenueMinor: checkedBalance(completed.reduce((sum, row) => sum + BigInt(netAmount(row.revision)), 0n)),
    pieceCount: checkedBalance(completed.reduce((sum, row) => sum + BigInt(pieces(row.items)), 0n)),
  };
}
