import { formatMoney, MINOR_UNITS } from '../../../core/money';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import { netAmount, pieces, type SaleView } from './rules';
/** Prefix spreadsheet formula-like text, then escape RFC 4180 quotes. */
export function csvCell(value: string | number): string {
  const raw = String(value);
  const safe = typeof value === 'string' && /^[\s]*[=+\-@\t\r\n]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function saleLineLabel(item: SaleView['items'][number], unit: MeasurementUnit, csv = false): string {
  const length = formatLength(item.lengthUmSnapshot, unit);
  return item.templateId ? `${item.articleNameSnapshot} × ${item.quantity}${csv ? ' (' : ' · '}${length}${csv ? ' / piece)' : ' / piece'}` : `${item.articleNameSnapshot} · ${length} fabric`;
}
export function salesCsv(rows: readonly SaleView[], unit: MeasurementUnit): string {
  const header = ['Order ID', 'Date (UTC)', 'Revision', 'Status', 'Currency', 'Gross', 'Discount', 'Net', 'Recognized revenue', 'Pieces', 'Articles'];
  const data = rows.map(row => [row.sale.id, row.sale.soldAt, row.revision.revisionNumber, row.revision.status, row.revision.currency,
  row.revision.orderAmountMinor / MINOR_UNITS, row.revision.discountAmountMinor / MINOR_UNITS, netAmount(row.revision) / MINOR_UNITS,
  row.revision.status === 'COMPLETED' ? netAmount(row.revision) / MINOR_UNITS : 0, pieces(row.items),
  row.items.map(i => saleLineLabel(i, unit, true)).join('; ')]);
  return [header, ...data].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
export function receiptText(row: SaleView, business: string, unit: MeasurementUnit, timezone: string) {
  const currency = row.revision.currency;
  return [business, `Order ${row.sale.id.slice(0, 8)} · revision ${row.revision.revisionNumber}`, new Date(row.sale.soldAt).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }), `Status: ${row.revision.status}`, '',
    ...row.items.map(i => i.templateId ? `${i.articleNameSnapshot} × ${i.quantity} · ${formatLength(i.lengthUmSnapshot, unit)} per piece` : saleLineLabel(i, unit)), '',
    `Order price: ${formatMoney(row.revision.orderAmountMinor, currency)}`, `Discount: ${formatMoney(row.revision.discountAmountMinor, currency)}`, `Order total: ${formatMoney(netAmount(row.revision), currency)}`,
    ...(row.revision.status === 'CANCELLED' ? ['Cancelled — not a payable receipt.'] : ['Sales record — not proof of payment.'])].join('\n');
}
