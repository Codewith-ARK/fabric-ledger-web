import { toMicrometers, type MeasurementUnit } from '../../../core/measurement';
import type { InventoryItem, StockMovement } from './model';
import type { ArticleTemplate } from '../../templates/model';

export const MAX_NAME_LENGTH = 100;
export const MAX_REASON_LENGTH = 250;
export const MOVEMENT_LABELS: Record<StockMovement['type'], string> = {
  OPENING: 'Opening stock', RESTOCK: 'Restock', ADJUSTMENT: 'Adjustment',
  SALE: 'Sale', RECONCILIATION: 'Sale correction', CANCELLATION: 'Cancellation',
};

export function cleanName(value: string): string {
  const name = value.trim();
  if (!name || name.length > MAX_NAME_LENGTH) throw new Error('Enter a valid name.');
  return name;
}

export function cleanReason(value: string): string {
  const reason = value.trim();
  if (!reason || reason.length > MAX_REASON_LENGTH) throw new Error('Enter a reason for the stock adjustment.');
  return reason;
}

export function positiveLength(value: number, unit: MeasurementUnit): number {
  const lengthUm = toMicrometers(value, unit);
  if (lengthUm <= 0) throw new Error('Length must be greater than zero.');
  return lengthUm;
}

export function checkedBalance(value: bigint): number {
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new Error('Stock balance is outside the supported range.');
  return result;
}

export function calculateBalance(movements: readonly Pick<StockMovement, 'deltaLengthUm'>[]): number {
  return checkedBalance(movements.reduce((sum, movement) => {
    if (!Number.isSafeInteger(movement.deltaLengthUm)) throw new Error('Invalid stock movement.');
    return sum + BigInt(movement.deltaLengthUm);
  }, 0n));
}

export interface InventoryRow extends InventoryItem {
  balanceUm: number;
  activeTemplateCount: number;
}

export function inventoryRows(items: readonly InventoryItem[], templates: readonly ArticleTemplate[], movements: readonly StockMovement[]): InventoryRow[] {
  const totals = new Map<string, bigint>();
  const counts = new Map<string, number>();
  for (const movement of movements) {
    if (!Number.isSafeInteger(movement.deltaLengthUm)) throw new Error('Invalid stock movement.');
    totals.set(movement.inventoryItemId, (totals.get(movement.inventoryItemId) ?? 0n) + BigInt(movement.deltaLengthUm));
  }
  for (const template of templates) {
    if (template.isActive) counts.set(template.inventoryItemId, (counts.get(template.inventoryItemId) ?? 0) + 1);
  }
  return items.map(item => ({ ...item, balanceUm: checkedBalance(totals.get(item.id) ?? 0n), activeTemplateCount: counts.get(item.id) ?? 0 }));
}
