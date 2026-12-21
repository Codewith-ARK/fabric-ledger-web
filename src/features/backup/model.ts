import type { Preferences } from '../preferences/domain';
import type { InventoryItem, StockMovement } from '../inventory/domain/model';
import type { ArticleTemplate } from '../templates/model';
import type { Sale, SaleItem, SaleRevision } from '../sales/domain/model';
export const BACKUP_FORMAT = 'fabric-ledger';
export const BACKUP_VERSION = 2;
export const BACKUP_MAX_BYTES = 50 * 1024 * 1024;
export interface LedgerSnapshot {
  preferences: Preferences[];
  inventoryItems: InventoryItem[];
  articleTemplates: ArticleTemplate[];
  sales: Sale[];
  saleRevisions: SaleRevision[];
  saleItems: SaleItem[];
  stockMovements: StockMovement[];
}
export interface LedgerBackup {
  format: typeof BACKUP_FORMAT;
  version: 1 | typeof BACKUP_VERSION;
  exportedAt: string;
  data: LedgerSnapshot;
}
export interface BackupRepository {
  snapshot(): Promise<LedgerSnapshot>;
  replace(data: LedgerSnapshot): Promise<void>;
}
