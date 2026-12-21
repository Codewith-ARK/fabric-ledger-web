import type { ArticleTemplate } from '../../templates/model';
import type { InventoryItem, StockMovement } from '../domain/model';

export interface InventorySnapshot {
  items: InventoryItem[];
  templates: ArticleTemplate[];
  movements: StockMovement[];
}

/** All methods invoked inside write() share one atomic transaction. */
export interface InventoryTransaction {
  getItem(id: string): Promise<InventoryItem | undefined>;
  addItem(item: InventoryItem): Promise<void>;
  putItem(item: InventoryItem): Promise<void>;
  getTemplate(id: string): Promise<ArticleTemplate | undefined>;
  addTemplate(template: ArticleTemplate): Promise<void>;
  putTemplate(template: ArticleTemplate): Promise<void>;
  templatesForStock(id: string): Promise<ArticleTemplate[]>;
  balanceForStock?(id: string): Promise<number>;
  movementsForStock(id: string): Promise<StockMovement[]>;
  movementForOperation(operationId: string, stockId: string): Promise<StockMovement | undefined>;
  addMovement(movement: StockMovement): Promise<void>;
}

export interface InventoryRepository {
  snapshot(): Promise<InventorySnapshot>;
  write<T>(operation: (transaction: InventoryTransaction) => Promise<T>): Promise<T>;
}
