import { z } from 'zod';
import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE, PREFERENCES_ID } from '../../core/constants';
import { preferencesSchema } from '../preferences/domain';
import { validateRelationships } from './relationships';
import { BACKUP_FORMAT, BACKUP_VERSION, type LedgerBackup } from './model';

const id = z.string().min(1).max(200);
const name = z.string().trim().min(1).max(100);
const timestamp = z.string().datetime();
const integer = z.number().int().safe();
const nonnegative = integer.nonnegative();
const positive = integer.positive();
const stock = z.object({ id, name, isActive: z.boolean(), createdAt: timestamp, updatedAt: timestamp }).strict();
const template = z.object({ id, inventoryItemId: id, name, lengthUm: positive, isActive: z.boolean() }).strict();
const sale = z.object({ id, currentRevisionId: id, soldAt: timestamp, createdAt: timestamp, updatedAt: timestamp }).strict();
const revision = z.object({ id, saleId: id, revisionNumber: positive, orderAmountMinor: nonnegative, discountAmountMinor: nonnegative, currency: z.literal(DEFAULT_CURRENCY), status: z.enum(['COMPLETED', 'CANCELLED']), createdAt: timestamp }).strict();
const item = z.object({ id, revisionId: id, templateId: id.optional(), inventoryItemId: id, articleNameSnapshot: name, lengthUmSnapshot: positive, quantity: positive }).strict();
const movement = z.object({ id, inventoryItemId: id, saleRevisionId: id.optional(), type: z.enum(['OPENING', 'RESTOCK', 'ADJUSTMENT', 'SALE', 'RECONCILIATION', 'CANCELLATION']), deltaLengthUm: integer.refine(value => value !== 0), operationId: id, createdAt: timestamp, reason: z.string().max(250).optional() }).strict();
const preferences = preferencesSchema.extend({ id: z.literal(PREFERENCES_ID), currency: z.literal(DEFAULT_CURRENCY), timezone: z.literal(DEFAULT_TIMEZONE), updatedAt: timestamp }).strict();
const schema = z.object({ format: z.literal(BACKUP_FORMAT), version: z.union([z.literal(1), z.literal(BACKUP_VERSION)]), exportedAt: timestamp, data: z.object({ preferences: z.array(preferences).max(1), inventoryItems: z.array(stock), articleTemplates: z.array(template), sales: z.array(sale), saleRevisions: z.array(revision), saleItems: z.array(item), stockMovements: z.array(movement) }).strict() }).strict();

export function parseBackup(value: unknown): LedgerBackup {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new Error('Invalid or unsupported backup file: ' + (parsed.error.issues[0]?.path.join('.') || 'format'));
  if (parsed.data.version === 1 && parsed.data.data.saleItems.some(row => row.templateId === undefined)) throw new Error('Version 1 backups cannot contain direct fabric sales.');
  validateRelationships(parsed.data.data);
  return parsed.data;
}
