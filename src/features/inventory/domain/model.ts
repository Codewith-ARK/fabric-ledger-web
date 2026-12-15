export interface InventoryItem {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  inventoryItemId: string;
  saleRevisionId?: string;
  type: 'OPENING' | 'RESTOCK' | 'ADJUSTMENT' | 'SALE' | 'RECONCILIATION' | 'CANCELLATION';
  deltaLengthUm: number;
  operationId: string;
  createdAt: string;
  reason?: string;
}
