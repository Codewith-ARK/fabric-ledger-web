import { pgSchema, text, boolean, bigint, jsonb, timestamp, primaryKey, unique, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { DashboardPreferences } from '../../src/features/dashboard/domain/dashboardPreferences';
import type { StockMovement } from '../../src/features/inventory/domain/model';
const ledger = pgSchema('fabric');
const key = () => text('id').notNull();
const tenant = () => text('business_id').notNull();
const number = (name: string) => bigint(name, { mode: 'number' }).notNull();
const date = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' }).notNull();
export const businesses = ledger.table('businesses', {
  id: key().primaryKey(), ownerId: text('owner_id').notNull().unique(), deviceId: text('device_id').notNull(), sequence: number('sequence').default(0),
  initialDigest: text('initial_digest').notNull(), dashboard: jsonb('dashboard').$type<DashboardPreferences>().notNull(),
});
export const preferences = ledger.table('business_preferences', {
  businessId: tenant().primaryKey(), id: key().$type<'local'>(), businessName: text('business_name').notNull(), measurementUnit: text('measurement_unit').$type<'METER'|'YARD'>().notNull(), theme: text('theme').$type<'LIGHT'|'DARK'|'SYSTEM'>().notNull(), currency: text('currency').$type<'PKR'>().notNull(), timezone: text('timezone').$type<'Asia/Karachi'>().notNull(), updatedAt: date('updated_at'),
});
export const inventoryItems = ledger.table('inventory_items', {
  businessId: tenant(), id: key(), name: text('name').notNull(), isActive: boolean('is_active').notNull(), createdAt: date('created_at'), updatedAt: date('updated_at'), balanceUm: number('balance_um').default(0),
}, t => [primaryKey({ columns:[t.businessId,t.id] })]);
export const articleTemplates = ledger.table('article_templates', {
  businessId: tenant(), id: key(), inventoryItemId: text('inventory_item_id').notNull(), name: text('name').notNull(), lengthUm: number('length_um'), isActive: boolean('is_active').notNull(),
}, t => [primaryKey({ columns:[t.businessId,t.id] }), index('articles_stock').on(t.businessId,t.inventoryItemId),check('article_length_positive',sql`${t.lengthUm} > 0`)]);
export const sales = ledger.table('sales', {
  businessId: tenant(), id: key(), currentRevisionId: text('current_revision_id').notNull(), soldAt: date('sold_at'), createdAt: date('created_at'), updatedAt: date('updated_at'),
}, t => [primaryKey({ columns:[t.businessId,t.id] }), index('sales_date').on(t.businessId,t.soldAt)]);
export const saleRevisions = ledger.table('sale_revisions', {
  businessId: tenant(), id: key(), saleId: text('sale_id').notNull(), revisionNumber: number('revision_number'), orderAmountMinor: number('order_amount_minor'), discountAmountMinor: number('discount_amount_minor'), currency: text('currency').notNull(), status: text('status').$type<'COMPLETED'|'CANCELLED'>().notNull(), createdAt: date('created_at'),
}, t => [primaryKey({ columns:[t.businessId,t.id] }), unique('revision_number_unique').on(t.businessId,t.saleId,t.revisionNumber), check('valid_order_amount',sql`${t.orderAmountMinor} >= 0 and ${t.discountAmountMinor} between 0 and ${t.orderAmountMinor}`)]);
export const saleItems = ledger.table('sale_items', {
  businessId: tenant(), id: key(), revisionId: text('revision_id').notNull(), templateId: text('template_id'), inventoryItemId: text('inventory_item_id').notNull(), articleNameSnapshot: text('article_name_snapshot').notNull(), lengthUmSnapshot: number('length_um_snapshot'), quantity: number('quantity'),
}, t => [primaryKey({ columns:[t.businessId,t.id] }), index('sale_items_revision').on(t.businessId,t.revisionId), check('valid_sale_item',sql`${t.lengthUmSnapshot} > 0 and ${t.quantity} > 0 and (${t.templateId} is not null or ${t.quantity} = 1)`)]);
export const stockMovements = ledger.table('stock_movements', {
  businessId: tenant(), id: key(), inventoryItemId: text('inventory_item_id').notNull(), saleRevisionId: text('sale_revision_id'), type: text('type').$type<StockMovement['type']>().notNull(), deltaLengthUm: number('delta_length_um'), operationId: text('operation_id').notNull(), createdAt: date('created_at'), reason: text('reason'),
}, t => [primaryKey({ columns:[t.businessId,t.id] }), unique('movement_operation_unique').on(t.businessId,t.operationId,t.inventoryItemId), index('movements_stock').on(t.businessId,t.inventoryItemId), check('nonzero_movement',sql`${t.deltaLengthUm} <> 0`)]);
export const processedOperations = ledger.table('processed_operations', { businessId: tenant(), seq: number('seq'), id: key(), digest: text('digest').notNull() }, t => [primaryKey({ columns:[t.businessId,t.seq] }), unique('operation_id_unique').on(t.businessId,t.id)]);
