import { useRef, useState } from 'react';
import { toMinor, MINOR_UNITS } from '../../../core/money';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { ArticleTemplate } from '../../templates/model';
import type { DraftLine, SaleView } from '../domain/rules';
import { salesService } from '../../../infrastructure/repositories/salesRepository';
import type { SaleResult } from './salesService';
import { previewDraft, type EditorLine } from '../domain/draftPreview';

export function useSaleDraft(existing: SaleView | undefined, templates: ArticleTemplate[], stock: InventoryRow[], onSaved: (result: SaleResult) => void, initialTemplate?: string, initialMode?: 'Articles' | 'Fabric') {
  const activeStock = new Set(stock.filter(row => row.isActive).map(row => row.id));
  const available = templates.filter(t => t.isActive && activeStock.has(t.inventoryItemId));
  const stockNames = new Map(stock.map(row => [row.id, row.name]));
  const initial = !existing && available.some(t => t.id === initialTemplate);
  const soleStock = stock.filter(row => row.isActive);
  const initialFabric = !existing && !initial && (initialMode === 'Fabric' || !available.length) && soleStock.length === 1 ? soleStock[0] : undefined;
  const [lines, setLines] = useState<EditorLine[]>(() => existing?.items.map(item => ({key: item.id, templateId: item.templateId, inventoryItemId: item.templateId ? undefined : item.inventoryItemId, lengthUm: item.templateId ? undefined : item.lengthUmSnapshot, quantity: item.quantity, originalLineId: item.id})) ?? (initial ? [{key: crypto.randomUUID(), templateId: initialTemplate, quantity: 1}] : initialFabric ? [{key: crypto.randomUUID(), inventoryItemId: initialFabric.id, quantity: 1, lengthUm: null}] : []));
  const [gross, setGrossState] = useState<number | null>(existing ? existing.revision.orderAmountMinor / MINOR_UNITS : null);
  const [discount, setDiscountState] = useState<number | null>(existing ? existing.revision.discountAmountMinor / MINOR_UNITS : 0);
  const [dirty, setDirty] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [command] = useState(() => ({saleId: existing?.sale.id ?? crypto.randomUUID(), operationId: crypto.randomUUID()}));
  const busy = useRef(false);
  function setQuantity(key: string, quantity: number | null) {
    setDirty(true); setLines(old => quantity === 0 ? old.filter(l => l.key !== key) : old.map(l => l.key === key ? {...l, quantity} : l));
  }
  function addArticle(templateId: string) {
    setDirty(true);
    setLines(old => {
      const match = old.find(l => l.templateId === templateId && !l.originalLineId);
      return match ? old.map(l => l.key === match.key ? {...l, quantity: Math.min(Number.MAX_SAFE_INTEGER, (l.quantity ?? 0) + 1)} : l) : [...old, {key: crypto.randomUUID(), templateId, quantity: 1}];
    });
  }
  function addFabric(inventoryItemId: string) {
    setDirty(true); setLines(old => old.some(l => !l.templateId && !l.originalLineId && l.inventoryItemId === inventoryItemId) ? old : [...old, {key: crypto.randomUUID(), inventoryItemId, quantity: 1, lengthUm: null}]);
  }
  function setFabricLength(key: string, lengthUm: number | null) {
    setDirty(true); setLines(old => old.map(l => l.key === key && !l.templateId ? {...l, lengthUm} : l));
  }
  const preview = previewDraft(lines, gross, discount, existing, available, stock);
  async function submit() {
    if (busy.current || !preview.validLines || preview.net === null || gross === null) return;
    busy.current = true; setSaving(true); setError(undefined);
    try {
      const draftLines: DraftLine[] = lines.map(l => {
        if (l.quantity === null) throw Error('Enter a quantity for each article.');
        return {templateId: l.templateId, inventoryItemId: l.inventoryItemId, lengthUm: l.lengthUm ?? undefined, quantity: l.quantity, originalLineId: l.originalLineId};
      });
      const draft = {lines: draftLines, orderAmountMinor: toMinor(gross), discountAmountMinor: toMinor(discount ?? 0)};
      const result = existing ? await salesService.editSale({...command, expectedRevisionId: existing.revision.id}, draft) : await salesService.recordSale(command, draft);
      setDirty(false); onSaved(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save sale.'); }
    finally { busy.current = false; setSaving(false); }
  }
  return {lines, gross, discount, dirty, saving, error, available, stockNames, setQuantity, addArticle, addFabric, setFabricLength, ...preview, submit,
    setGross(value: number | null) { setDirty(true); setGrossState(value); },
    setDiscount(value: number | null) { setDirty(true); setDiscountState(value); },
  };
}
