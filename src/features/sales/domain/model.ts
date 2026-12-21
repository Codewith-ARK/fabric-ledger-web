export interface Sale { id: string; currentRevisionId: string; soldAt: string; createdAt: string; updatedAt: string }
export interface SaleRevision { id: string; saleId: string; revisionNumber: number; orderAmountMinor: number; discountAmountMinor: number; currency: string; status: 'COMPLETED' | 'CANCELLED'; createdAt: string }
export interface SaleItem { id: string; revisionId: string; templateId?: string; inventoryItemId: string; articleNameSnapshot: string; lengthUmSnapshot: number; quantity: number }
