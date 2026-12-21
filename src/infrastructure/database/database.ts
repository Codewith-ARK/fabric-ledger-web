import Dexie, { type Table } from 'dexie';
import { DATABASE_NAME } from '../../core/constants';
import type { Preferences } from '../../features/preferences/domain';
import { SCHEMA_V1, type InventoryItem, type ArticleTemplate, type Sale, type SaleRevision, type SaleItem, type StockMovement } from './schema';
import type { Operation } from '../sync/protocol';
import type { SyncState } from '../sync/state';
export class LedgerDatabase extends Dexie {
  preferences!: Table<Preferences, string>;
  inventoryItems!: Table<InventoryItem, string>;
  articleTemplates!: Table<ArticleTemplate, string>;
  sales!: Table<Sale, string>;
  saleRevisions!: Table<SaleRevision, string>;
  saleItems!: Table<SaleItem, string>;
  stockMovements!: Table<StockMovement, string>;
  syncState!: Table<SyncState, string>;
  outbox!: Table<Operation, number>;
  constructor(name = DATABASE_NAME) { super(name); this.version(1).stores(SCHEMA_V1); this.version(2).stores({ ...SCHEMA_V1, syncState: 'id', outbox: 'seq, &id' }); }
}
export const db = new LedgerDatabase();
