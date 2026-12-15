export interface InventoryItem { id: string; name: string; isActive: boolean; createdAt: string; updatedAt: string }
export interface ArticleTemplate { id: string; inventoryItemId: string; name: string; lengthUm: number; isActive: boolean }
export interface Sale { id: string; currentRevisionId: string; soldAt: string; createdAt: string; updatedAt: string }
export interface SaleRevision { id: string; saleId: string; revisionNumber: number; orderAmountMinor: number; discountAmountMinor: number; currency: string; status: 'COMPLETED' | 'CANCELLED'; createdAt: string }
export interface SaleItem { id: string; revisionId: string; templateId: string; inventoryItemId: string; articleNameSnapshot: string; lengthUmSnapshot: number; quantity: number }
export interface StockMovement { id: string; inventoryItemId: string; saleRevisionId?: string; type: 'OPENING' | 'RESTOCK' | 'ADJUSTMENT' | 'SALE' | 'RECONCILIATION' | 'CANCELLATION'; deltaLengthUm: number; operationId: string; createdAt: string; reason?: string }
// Released schema versions are immutable. Add future versions with explicit migrations.
export const SCHEMA_V1 = {
  preferences: 'id', inventoryItems: 'id, name', articleTemplates: 'id, inventoryItemId, name',
  sales: 'id, currentRevisionId, soldAt', saleRevisions: 'id, saleId, &[saleId+revisionNumber]',
  saleItems: 'id, revisionId, templateId, inventoryItemId',
  stockMovements: 'id, inventoryItemId, saleRevisionId, operationId, createdAt, &[operationId+inventoryItemId]',
};
