import { describe, expect, it } from 'vitest';
import type { InventoryRow } from './rules';
import { filterStock, filterTemplates } from './listFilters';
const rows: InventoryRow[] = [
  {id:'cotton',name:'Cotton',isActive:true,balanceUm:-1,activeTemplateCount:1,createdAt:'',updatedAt:''},
  {id:'linen',name:'Linen',isActive:false,balanceUm:0,activeTemplateCount:0,createdAt:'',updatedAt:''},
];
describe('inventory list filters', () => {
  it('defaults to active items and exposes negative and archived records separately', () => {
    expect(filterStock(rows,'','active').map(r=>r.id)).toEqual(['cotton']);
    expect(filterStock(rows,' COT ','negative').map(r=>r.id)).toEqual(['cotton']);
    expect(filterStock(rows,'','archived').map(r=>r.id)).toEqual(['linen']);
    expect(filterStock(rows,'','all','linen').map(r=>r.id)).toEqual(['linen']);
  });
  it('finds article templates by article or associated fabric name', () => {
    const templates = [{id:'shirt',inventoryItemId:'cotton',name:'Shirt',lengthUm:3_000_000,isActive:true},{id:'old',inventoryItemId:'linen',name:'Old',lengthUm:1,isActive:false}];
    expect(filterTemplates(templates,rows,'cotton','active').map(r=>r.id)).toEqual(['shirt']);
    expect(filterTemplates(templates,rows,'linen','archived').map(r=>r.id)).toEqual(['old']);
  });
});
