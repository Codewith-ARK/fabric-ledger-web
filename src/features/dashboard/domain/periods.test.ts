import { describe, expect, it } from 'vitest';
import type { SaleView } from '../../sales/domain/rules';
import { calendarDays, periodReport } from './periods';
function row(id: string, soldAt: string, amount: number, status: 'COMPLETED' | 'CANCELLED' = 'COMPLETED'): SaleView {
  return {sale:{id, currentRevisionId:id+'-r', soldAt, createdAt:soldAt, updatedAt:soldAt}, revision:{id:id+'-r', saleId:id, revisionNumber:1, orderAmountMinor:amount, discountAmountMinor:0, currency:'PKR', status, createdAt:soldAt}, items:[]};
}
describe('dashboard periods', () => {
  it('includes zero days, calendar boundaries and the business timezone', () => {
    const now = '2026-12-15T20:00:00.000Z';
    const rows = [row('a','2026-12-15T19:30:00Z', 200), row('b','2026-12-15T18:30:00Z',100), row('c','2026-12-15T20:00:00Z',500,'CANCELLED')];
    const today = periodReport(rows,now,'Asia/Karachi','Today');
    expect(today.end).toBe('2026-12-16');
    expect(today.summary.revenueMinor).toBe(200);
    expect(today.trend).toHaveLength(7);
    expect(today.trend.at(-1)).toEqual({day:'2026-12-16',revenueMinor:200});
    expect(today.trend.at(-2)?.revenueMinor).toBe(100);
    expect(today.trend[0]?.revenueMinor).toBe(0);
    expect(periodReport(rows,now,'Asia/Karachi','7 days').summary.revenueMinor).toBe(300);
  });
  it('handles leap days and year boundaries without timezone drift', () => {
    expect(calendarDays('2024-03-01',3)).toEqual(['2024-02-28','2024-02-29','2024-03-01']);
    expect(calendarDays('2027-01-01',2)).toEqual(['2026-12-31','2027-01-01']);
  });
});
