import { DEFAULT_CURRENCY } from '../../../core/constants';
import { calculateBalance, checkedBalance } from '../../inventory/domain/rules';
import type { StockMovement } from '../../inventory/domain/model';
import type { Sale, SaleItem, SaleRevision } from '../domain/model';
import { pieces, reconcile, validateDraft, type SaleDraft } from '../domain/rules';
import type { SalesRepository, SalesTransaction } from './contracts';

export type SaleCommand = { saleId: string; operationId: string; expectedRevisionId?: string };
export interface SaleResult { saleId: string; negativeStockIds: string[] }

export function createSalesService(repository: SalesRepository, uuid: () => string = () => crypto.randomUUID(), now: () => string = () => new Date().toISOString()) {
  async function commit(command: SaleCommand, draft: SaleDraft | undefined): Promise<SaleResult> {
    if (!command.saleId || !command.operationId) throw new Error('Missing operation identity.');
    if (draft) validateDraft(draft);
    return repository.write(async tx => {
      // The immutable revision ID is the operation ID. A repeated command is rejected, never applied twice.
      if (await tx.getRevision(command.operationId)) throw new Error('This operation was already saved. Refresh the sale list.');
      const existing = await tx.getSale(command.saleId);
      if (command.expectedRevisionId ? existing?.currentRevisionId !== command.expectedRevisionId : !!existing) throw new Error('Sale changed since opening. Close and reopen the sale.');
      if (!existing && !draft) throw new Error('Sale not found.');
      const previous = existing ? await tx.getRevision(existing.currentRevisionId) : undefined;
      if (existing && (!previous || previous.saleId !== existing.id || previous.status !== 'COMPLETED')) throw new Error('This sale cannot be changed.');
      const oldItems = previous ? await tx.itemsForRevision(previous.id) : [];
      const stamp = now();
      const revision: SaleRevision = {
        id: command.operationId, saleId: command.saleId, revisionNumber: (previous?.revisionNumber ?? 0) + 1,
        orderAmountMinor: draft?.orderAmountMinor ?? previous?.orderAmountMinor ?? 0,
        discountAmountMinor: draft?.discountAmountMinor ?? previous?.discountAmountMinor ?? 0,
        currency: previous?.currency ?? DEFAULT_CURRENCY, status: draft ? 'COMPLETED' : 'CANCELLED', createdAt: stamp,
      };
      const nextItems = draft ? await resolveLines(tx, draft, oldItems, revision.id, uuid) : [];
      pieces(nextItems);
      const deltas = reconcile(oldItems, nextItems);
      const negativeStockIds: string[] = [];
      const kind: StockMovement['type'] = !draft ? 'CANCELLATION' : previous ? 'RECONCILIATION' : 'SALE';
      for (const [inventoryItemId, deltaLengthUm] of deltas) {
        if (!await tx.getStock(inventoryItemId)) throw new Error('Referenced fabric stock is missing.');
        const current = tx.balanceForStock ? await tx.balanceForStock(inventoryItemId) : calculateBalance(await tx.movementsForStock(inventoryItemId));
        const next = checkedBalance(BigInt(current) + BigInt(deltaLengthUm));
        if (next < 0) negativeStockIds.push(inventoryItemId);
        await tx.addMovement({ id: uuid(), inventoryItemId, saleRevisionId: revision.id, type: kind, deltaLengthUm, operationId: command.operationId, createdAt: stamp });
      }
      const sale: Sale = existing ? { ...existing, currentRevisionId: revision.id, updatedAt: stamp } : { id: command.saleId, currentRevisionId: revision.id, soldAt: stamp, createdAt: stamp, updatedAt: stamp };
      await tx.addRevision(revision);
      // Cancellation has no article rows. Do not await a no-op inside the IDB transaction.
      if (nextItems.length > 0) await tx.addItems(nextItems);
      if (existing) await tx.putSale(sale); else await tx.addSale(sale);
      return { saleId: sale.id, negativeStockIds };
    });
  }
  return {
    recordSale: (command: Omit<SaleCommand, 'expectedRevisionId'>, draft: SaleDraft) => commit(command, draft),
    editSale: (command: Required<SaleCommand>, draft: SaleDraft) => commit(command, draft),
    cancelSale: (command: Required<SaleCommand>) => commit(command, undefined),
  };
}

async function resolveLines(tx: SalesTransaction, draft: SaleDraft, oldItems: SaleItem[], revisionId: string, uuid: () => string): Promise<SaleItem[]> {
  const oldById = new Map(oldItems.map(item => [item.id, item]));
  const result: SaleItem[] = [];
  for (const line of draft.lines) {
    if (line.originalLineId) {
      const original = oldById.get(line.originalLineId);
      if (!original || original.templateId !== line.templateId) throw new Error('Historical article changed. Remove it and add the new article instead.');
      if (original.templateId) {
        result.push({ ...original, id: uuid(), revisionId, quantity: line.quantity });
      } else {
        if (original.inventoryItemId !== line.inventoryItemId || line.lengthUm === undefined) throw new Error('Remove and re-add fabric to change its stock.');
        result.push({ ...original, id: uuid(), revisionId, lengthUmSnapshot: line.lengthUm, quantity: 1 });
      }
    } else if (line.templateId) {
      const template = await tx.getTemplate(line.templateId);
      if (!template?.isActive || !(await tx.getStock(template.inventoryItemId))?.isActive) throw new Error('Select an active article and fabric stock.');
      result.push({ id: uuid(), revisionId, templateId: template.id, inventoryItemId: template.inventoryItemId, articleNameSnapshot: template.name, lengthUmSnapshot: template.lengthUm, quantity: line.quantity });
    } else {
      const stock = line.inventoryItemId ? await tx.getStock(line.inventoryItemId) : undefined;
      if (!stock?.isActive || line.lengthUm === undefined) throw new Error('Select active fabric and enter a length.');
      result.push({ id: uuid(), revisionId, inventoryItemId: stock.id, articleNameSnapshot: stock.name, lengthUmSnapshot: line.lengthUm, quantity: 1 });
    }
  }
  return result;
}
