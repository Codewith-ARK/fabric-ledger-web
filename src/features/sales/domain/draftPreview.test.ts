import { describe, expect, it } from 'vitest';
import { previewDraft, type EditorLine } from './draftPreview';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { SaleView } from './rules';
const stock: InventoryRow[] = [{id:'a',name:'Cotton',balanceUm:5_000_000,activeTemplateCount:2,isActive:true,createdAt:'',updatedAt:''},{id:'b',name:'Linen',balanceUm:10_000_000,activeTemplateCount:0,isActive:true,createdAt:'',updatedAt:''}];
const templates = [{id:'shirt',name:'Shirt',inventoryItemId:'a',lengthUm:3_000_000,isActive:true},{id:'shalwar',name:'Shalwar',inventoryItemId:'a',lengthUm:2_500_000,isActive:true}];
const line = (templateId: string, quantity: number): EditorLine => ({key:templateId,templateId,quantity});
describe('safe sale editor preview', () => {
  it('aggregates shared stock and permits a negative balance', () => {
    const result = previewDraft([line('shirt',1),line('shalwar',1)],1200,100,undefined,templates,stock);
    expect(result.validLines).toBe(true); expect(result.net).toBe(110000); expect(result.totalPieces).toBe(2);
    expect(result.deficits.map(s=>s.id)).toEqual(['a']);
  });
  it('keeps original length and stock when a template is changed', () => {
    const timestamp='2026-12-15T00:00:00Z';
    const original: SaleView = {sale:{id:'s',currentRevisionId:'r',soldAt:timestamp,createdAt:timestamp,updatedAt:timestamp},revision:{id:'r',saleId:'s',revisionNumber:1,orderAmountMinor:1000,discountAmountMinor:0,currency:'PKR',status:'COMPLETED',createdAt:timestamp},items:[{id:'old',revisionId:'r',templateId:'shirt',inventoryItemId:'a',articleNameSnapshot:'Original shirt',lengthUmSnapshot:3_000_000,quantity:1}]};
    const historical={key:'old',templateId:'shirt',originalLineId:'old',quantity:2};
    const result=previewDraft([historical,line('shirt',1)],10,0,original,[{...templates[0]!,inventoryItemId:'b',lengthUm:4_000_000}],stock);
    expect(result.lineData(historical)).toEqual({name:'Original shirt',length:3_000_000,stockId:'a'});
    expect(result.validLines).toBe(true);
  });
  it('rejects unsafe multiplication, invalid quantities and discounts without crashing', () => {
    const huge=previewDraft([line('shirt',Number.MAX_SAFE_INTEGER)],100,0,undefined,templates,stock);
    expect(huge.validLines).toBe(false); expect(huge.rangeError).toBe(true);
    expect(previewDraft([line('shirt',1.5)],100,0,undefined,templates,stock).validLines).toBe(false);
    expect(previewDraft([line('shirt',1)],100,101,undefined,templates,stock).net).toBeNull();
  });
});
