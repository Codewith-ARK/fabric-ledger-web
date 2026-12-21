import type { MeasurementUnit } from '../../../core/measurement';
import { calculateBalance, checkedBalance, cleanName, cleanReason, positiveLength } from '../domain/rules';
import type { InventoryItem, StockMovement } from '../domain/model';
import type { ArticleTemplate } from '../../templates/model';
import type { InventoryRepository, InventoryTransaction } from './contracts';

async function requireStock(tx: InventoryTransaction, id: string, active = true): Promise<InventoryItem> {
  const item = await tx.getItem(id);
  if (!item || (active && !item.isActive)) throw new Error('Select an active stock item.');
  return item;
}

async function appendMovement(tx: InventoryTransaction, movement: StockMovement): Promise<void> {
  const existing = await tx.movementForOperation(movement.operationId, movement.inventoryItemId);
  if (existing) {
    if (existing.type !== movement.type || existing.deltaLengthUm !== movement.deltaLengthUm || existing.reason !== movement.reason) {
      throw new Error('This operation was already saved with different values.');
    }
    return;
  }
  const previous = tx.balanceForStock ? await tx.balanceForStock(movement.inventoryItemId) : calculateBalance(await tx.movementsForStock(movement.inventoryItemId));
  checkedBalance(BigInt(previous) + BigInt(movement.deltaLengthUm));
  await tx.addMovement(movement);
}

export type MovementInput = {
  stockId: string;
  operationId: string;
  amount: number;
  unit: MeasurementUnit;
  kind: 'RESTOCK' | 'ADJUSTMENT';
  direction?: 'ADD' | 'REMOVE';
  reason?: string;
};

export function createInventoryService(repository: InventoryRepository, uuid: () => string = () => crypto.randomUUID(), now: () => string = () => new Date().toISOString()) {
  return {
    async createStock(input: { id: string; name: string; openingLength: number; unit: MeasurementUnit }) {
      const name = cleanName(input.name);
      const opening = input.openingLength === 0 ? 0 : positiveLength(input.openingLength, input.unit);
      const timestamp = now();
      return repository.write(async tx => {
        const existing = await tx.getItem(input.id);
        if (existing) {
          const original = await tx.movementForOperation(input.id, input.id);
          if (existing.name !== name || (original?.deltaLengthUm ?? 0) !== opening) throw new Error('This stock item already exists.');
          return;
        }
        await tx.addItem({ id: input.id, name, isActive: true, createdAt: timestamp, updatedAt: timestamp });
        if (opening) await appendMovement(tx, { id: uuid(), inventoryItemId: input.id, type: 'OPENING', deltaLengthUm: opening, operationId: input.id, createdAt: timestamp });
      });
    },
    async renameStock(id: string, value: string) {
      const name = cleanName(value);
      await repository.write(async tx => {
        const item = await requireStock(tx, id);
        await tx.putItem({ ...item, name, updatedAt: now() });
      });
    },
    async setStockActive(id: string, isActive: boolean) {
      await repository.write(async tx => {
        const item = await requireStock(tx, id, false);
        if (!isActive && (await tx.templatesForStock(id)).some(template => template.isActive)) {
          throw new Error('Archive or reassign active templates before archiving this stock item.');
        }
        if (item.isActive !== isActive) await tx.putItem({ ...item, isActive, updatedAt: now() });
      });
    },
    async recordMovement(input: MovementInput) {
      const amount = positiveLength(input.amount, input.unit);
      const isAdjustment = input.kind === 'ADJUSTMENT';
      if (isAdjustment && input.direction !== 'ADD' && input.direction !== 'REMOVE') throw new Error('Choose an adjustment direction.');
      const reason = isAdjustment ? cleanReason(input.reason ?? '') : undefined;
      const delta = isAdjustment && input.direction === 'REMOVE' ? -amount : amount;
      await repository.write(async tx => {
        await requireStock(tx, input.stockId);
        await appendMovement(tx, { id: uuid(), inventoryItemId: input.stockId, type: input.kind, deltaLengthUm: delta, operationId: input.operationId, createdAt: now(), reason });
      });
    },
    async saveTemplate(input: { id: string; name: string; stockId: string; length?: number; unit: MeasurementUnit; editing: boolean }) {
      const name = cleanName(input.name);
      const newLength = input.length === undefined ? undefined : positiveLength(input.length, input.unit);
      await repository.write(async tx => {
        await requireStock(tx, input.stockId);
        const existing = await tx.getTemplate(input.id);
        if (input.editing && (!existing || !existing.isActive)) throw new Error('This template is no longer active.');
        if (!input.editing && existing) {
          if (existing.name !== name || existing.inventoryItemId !== input.stockId || existing.lengthUm !== newLength) throw new Error('This template already exists.');
          return;
        }
        const lengthUm = newLength ?? existing?.lengthUm;
        if (lengthUm === undefined) throw new Error('Enter the prescribed article length.');
        const template: ArticleTemplate = { id: input.id, name, inventoryItemId: input.stockId, lengthUm, isActive: true };
        if (existing) await tx.putTemplate(template);
        else await tx.addTemplate(template);
      });
    },
    async setTemplateActive(id: string, isActive: boolean) {
      await repository.write(async tx => {
        const template = await tx.getTemplate(id);
        if (!template) throw new Error('Template not found.');
        if (isActive) await requireStock(tx, template.inventoryItemId);
        if (template.isActive !== isActive) await tx.putTemplate({ ...template, isActive });
      });
    },
  };
}
