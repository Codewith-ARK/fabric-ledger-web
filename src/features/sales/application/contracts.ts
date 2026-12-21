import type { InventoryItem, StockMovement } from '../../inventory/domain/model';
import type { ArticleTemplate } from '../../templates/model';
import type { Sale, SaleRevision, SaleItem } from '../domain/model';
export interface SalesSnapshot { sales: Sale[]; revisions: SaleRevision[]; items: SaleItem[] }
export interface SalesTransaction {
  getSale(id: string): Promise<Sale | undefined>;
  getRevision(id: string): Promise<SaleRevision | undefined>;
  itemsForRevision(id: string): Promise<SaleItem[]>;
  getStock(id: string): Promise<InventoryItem | undefined>;
  getTemplate(id: string): Promise<ArticleTemplate | undefined>;
  balanceForStock?(id: string): Promise<number>;
  movementsForStock(id: string): Promise<StockMovement[]>;
  addSale(sale: Sale): Promise<void>;
  putSale(sale: Sale): Promise<void>;
  addRevision(revision: SaleRevision): Promise<void>;
  addItems(items: SaleItem[]): Promise<void>;
  addMovement(movement: StockMovement): Promise<void>;
}
export interface SalesRepository {
  snapshot(): Promise<SalesSnapshot>;
  write<T>(operation: (transaction: SalesTransaction) => Promise<T>): Promise<T>;
}
