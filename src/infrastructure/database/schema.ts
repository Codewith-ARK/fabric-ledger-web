export type { InventoryItem, StockMovement } from '../../features/inventory/domain/model';
export type { ArticleTemplate } from '../../features/templates/model';
export type { Sale, SaleRevision, SaleItem } from '../../features/sales/domain/model';
// Released schema versions are immutable. Add future versions with explicit migrations.
export const SCHEMA_V1 = {
  preferences: 'id', inventoryItems: 'id, name', articleTemplates: 'id, inventoryItemId, name',
  sales: 'id, currentRevisionId, soldAt', saleRevisions: 'id, saleId, &[saleId+revisionNumber]',
  saleItems: 'id, revisionId, templateId, inventoryItemId',
  stockMovements: 'id, inventoryItemId, saleRevisionId, operationId, createdAt, &[operationId+inventoryItemId]',
};
