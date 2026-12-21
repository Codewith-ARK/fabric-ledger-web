import { describe, expect, it } from 'vitest';
import { csvCell, receiptText, salesCsv } from './exports';
import type { SaleView } from './rules';
const row: SaleView = { sale:{id:'12345678-0',currentRevisionId:'rev',soldAt:'2026-12-15T20:00:00Z',createdAt:'2026-12-15T20:00:00Z',updatedAt:'2026-12-15T20:00:00Z'}, revision:{id:'rev',saleId:'12345678-0',revisionNumber:2,orderAmountMinor:100000,discountAmountMinor:10000,currency:'PKR',status:'COMPLETED',createdAt:'2026-12-15T20:00:00Z'},items:[{id:'line',revisionId:'rev',templateId:'t',inventoryItemId:'s',articleNameSnapshot:'=2+2',lengthUmSnapshot:3_000_000,quantity:2}]};
describe('sales exports', () => {
  it('escapes CSV quotes and formula prefixes', () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell('  =SUM(1,2)')).toBe('"\'  =SUM(1,2)"');
    expect(csvCell(-4)).toBe('"-4"');
    expect(salesCsv([row],'METER')).toContain("'=2+2 × 2");
    expect(salesCsv([row],'METER')).toContain('"1000","100","900","900","2"');
  });
  it('recognizes no revenue for cancelled records and labels the receipt', () => {
    const cancelled: SaleView = {...row, revision:{...row.revision,status:'CANCELLED'},items:[]};
    expect(salesCsv([cancelled],'YARD')).toContain('"1000","100","900","0","0"');
    expect(receiptText(cancelled,'Shop','YARD','Asia/Karachi')).toContain('not a payable receipt');
    expect(receiptText(row,'Shop','METER','Asia/Karachi')).toContain('3 m per piece');
    expect(receiptText(row,'Shop','METER','Asia/Karachi')).toContain('not proof of payment');
  });
});
