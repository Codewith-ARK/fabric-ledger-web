import { Alert, Button, Input, InputNumber, Modal, Typography } from 'antd';
import { CheckOutlined, DeleteOutlined, InfoCircleOutlined, MinusOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import { formatMoney, MINOR_UNITS, toMinor } from '../../../core/money';
import { useUpdateGuard } from '../../../shared/useUpdateGuard';
import { salesService } from '../../../infrastructure/repositories/salesRepository';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { ArticleTemplate } from '../../templates/model';
import type { DraftLine, SaleView } from '../domain/rules';
import type { SaleResult } from '../application/salesService';

type Line = { key: string; templateId: string; quantity: number | null; originalLineId?: string };
const SEARCH_THRESHOLD = 6;

export function SaleEditor({ existing, templates, stock, unit, onClose, onSaved }: { existing?: SaleView; templates: ArticleTemplate[]; stock: InventoryRow[]; unit: MeasurementUnit; onClose: () => void; onSaved: (result: SaleResult) => void }) {
  useUpdateGuard(true);
  const [lines, setLines] = useState<Line[]>(() => existing?.items.map(item => ({ key: item.id, templateId: item.templateId, quantity: item.quantity, originalLineId: item.id })) ?? []);
  const [gross, setGross] = useState<number | null>(existing ? existing.revision.orderAmountMinor / MINOR_UNITS : null);
  const [discount, setDiscount] = useState<number | null>(existing ? existing.revision.discountAmountMinor / MINOR_UNITS : 0);
  const [showDiscount, setShowDiscount] = useState(Boolean(existing?.revision.discountAmountMinor));
  const [search, setSearch] = useState('');
  const [command] = useState(() => ({ saleId: existing?.sale.id ?? crypto.randomUUID(), operationId: crypto.randomUUID() }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const activeStock = new Set(stock.filter(row => row.isActive).map(row => row.id));
  const stockNames = new Map(stock.map(row => [row.id, row.name]));
  const available = templates.filter(template => template.isActive && activeStock.has(template.inventoryItemId));
  const visible = available.filter(template => template.name.toLowerCase().includes(search.trim().toLowerCase()));
  const update = (key: string, quantity: number | null) => setLines(current => current.map(line => line.key === key ? { ...line, quantity } : line));
  const draftQuantity = (templateId: string) => lines.reduce((sum, line) => line.templateId === templateId && !line.originalLineId && line.quantity !== null && line.quantity > 0 ? sum + line.quantity : sum, 0);
  const totalPieces = lines.reduce((sum, line) => line.quantity !== null && line.quantity > 0 ? sum + line.quantity : sum, 0);
  function addArticle(templateId: string) {
    // Never merge current templates into historical lines; their length/stock may have changed.
    setLines(current => {
      const match = current.find(line => line.templateId === templateId && !line.originalLineId);
      return match ? current.map(line => line.key === match.key ? { ...line, quantity: Math.min(Number.MAX_SAFE_INTEGER, (line.quantity ?? 0) + 1) } : line)
        : [...current, { key: crypto.randomUUID(), templateId, quantity: 1 }];
    });
  }
  function lineData(line: Line) {
    const historical = existing?.items.find(item => item.id === line.originalLineId);
    const template = templates.find(item => item.id === line.templateId);
    return historical ? { name: historical.articleNameSnapshot, length: historical.lengthUmSnapshot, stockId: historical.inventoryItemId } : template ? { name: template.name, length: template.lengthUm, stockId: template.inventoryItemId } : undefined;
  }
  const stockChanges = new Map<string, bigint>();
  for (const item of existing?.items ?? []) stockChanges.set(item.inventoryItemId, (stockChanges.get(item.inventoryItemId) ?? 0n) + BigInt(item.lengthUmSnapshot) * BigInt(item.quantity));
  for (const line of lines) {
    const data = lineData(line);
    if (data && line.quantity !== null && Number.isSafeInteger(line.quantity) && line.quantity > 0) stockChanges.set(data.stockId, (stockChanges.get(data.stockId) ?? 0n) - BigInt(data.length) * BigInt(line.quantity));
  }
  const deficits = stock.filter(item => (stockChanges.get(item.id) ?? 0n) !== 0n && BigInt(item.balanceUm) + (stockChanges.get(item.id) ?? 0n) < 0n);
  let net: number | null = null;
  if (gross !== null) {
    try { const amount = toMinor(gross) - toMinor(discount ?? 0); if (amount >= 0) net = amount; } catch { /* domain validation remains authoritative */ }
  }
  const validLines = lines.length > 0 && lines.every(line => !!lineData(line) && line.quantity !== null && Number.isSafeInteger(line.quantity) && line.quantity > 0);
  async function submit() {
    if (busy.current || !validLines || net === null) return;
    busy.current = true; setSaving(true); setError(undefined);
    try {
      if (gross === null) throw new Error('Enter a valid order price.');
      const draftLines: DraftLine[] = lines.map(line => {
        if (line.quantity === null) throw new Error('Enter a quantity for each article.');
        return { templateId: line.templateId, quantity: line.quantity, originalLineId: line.originalLineId };
      });
      const draft = { lines: draftLines, orderAmountMinor: toMinor(gross), discountAmountMinor: toMinor(discount ?? 0) };
      const result = existing ? await salesService.editSale({ ...command, expectedRevisionId: existing.revision.id }, draft) : await salesService.recordSale(command, draft);
      onSaved(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save sale.'); }
    finally { busy.current = false; setSaving(false); }
  }
  return <Modal open title={existing ? 'Edit sale' : 'New sale'} rootClassName="app-sheet" className="sale-editor" width={620} centered
    onCancel={() => { if (!busy.current) onClose(); }} maskClosable={false} closable={!saving} keyboard={!saving}
    footer={<div className="sale-footer">
      <div className="sale-total"><span className="sale-total-label">Order total</span><strong className="sale-total-value">{net === null ? '—' : formatMoney(net)}</strong></div>
      <Button type="primary" size="large" className="sale-save" loading={saving} disabled={!validLines || net === null} onClick={() => { void submit(); }}>Save sale</Button>
    </div>}>
    <div className="sale-editor-body">
      {error && <Alert type="error" showIcon message={error} />}
      {existing && <p className="editor-hint"><InfoCircleOutlined aria-hidden="true" /><span>Existing lines keep their saved lengths. Remove and re-add an article to use its current template.</span></p>}
      <section className="editor-section" aria-labelledby="add-articles-title">
        <div className="editor-section-head">
          <div><h3 id="add-articles-title" className="editor-step-title">Add articles</h3><p className="editor-step-help">Tap an article to add one piece. Tap again to increase its quantity.</p></div>
        </div>
        {available.length > SEARCH_THRESHOLD && <Input allowClear size="large" prefix={<SearchOutlined aria-hidden="true" />} placeholder="Find article" aria-label="Find article" value={search} onChange={event => setSearch(event.target.value)} />}
        <div className="article-grid">{visible.map(article => {
          const quantity = draftQuantity(article.id);
          return <Button key={article.id} className={`article-tile${quantity > 0 ? ' is-added' : ''}`} aria-label={'Add ' + article.name + ' · ' + formatLength(article.lengthUm, unit) + ' · ' + (stockNames.get(article.inventoryItemId) ?? 'Unknown stock')} disabled={saving} onClick={() => addArticle(article.id)}>
            <span className="article-tile-text"><span className="article-tile-name">{article.name}</span><span className="article-tile-meta">{formatLength(article.lengthUm, unit)} · {stockNames.get(article.inventoryItemId)}</span></span>
            <span className="article-tile-add" aria-hidden="true">{quantity > 0 ? <><CheckOutlined /><span>{quantity}</span></> : <PlusOutlined />}</span>
          </Button>;
        })}</div>
        {visible.length === 0 && <p className="inline-empty">{available.length ? 'No articles match your search.' : 'No active templates available.'}</p>}
      </section>
      {lines.length > 0 && <section className="editor-section" aria-labelledby="order-items-title">
        <div className="editor-section-head">
          <h3 id="order-items-title" className="editor-step-title">Order items</h3>
          <span className="editor-section-meta">{totalPieces} {totalPieces === 1 ? 'piece' : 'pieces'}</span>
        </div>
        <div className="order-lines">{lines.map((line, index) => {
          const data = lineData(line);
          const quantity = line.quantity ?? 0;
          return <div key={line.key} className="order-line">
            <div className="order-line-copy"><Typography.Text strong>{data?.name ?? 'Unavailable article'}</Typography.Text><span>{data ? formatLength(data.length, unit) + ' / piece' : 'Template unavailable'}{line.originalLineId ? ' · Saved length' : ''}{data && quantity > 0 ? ' · ' + formatLength(data.length * quantity, unit) + ' total' : ''}</span></div>
            <div className="quantity-controls">
              <Button className="qty-button" icon={<MinusOutlined />} aria-label={'Decrease quantity ' + (index + 1)} disabled={saving || quantity <= 1} onClick={() => update(line.key, quantity - 1)} />
              <InputNumber className="qty-input" aria-label={'Quantity ' + (index + 1)} min={1} precision={0} controls={false} value={line.quantity} disabled={saving} onChange={value => update(line.key, value)} />
              <Button className="qty-button" icon={<PlusOutlined />} aria-label={'Increase quantity ' + (index + 1)} disabled={saving || quantity >= Number.MAX_SAFE_INTEGER} onClick={() => update(line.key, quantity + 1)} />
              <Button className="qty-button qty-remove" aria-label={'Remove article ' + (index + 1)} icon={<DeleteOutlined />} danger type="text" disabled={saving} onClick={() => setLines(current => current.filter(item => item.key !== line.key))} />
            </div>
          </div>;
        })}</div>
      </section>}
      <section className="editor-section" aria-labelledby="price-title">
        <div className="editor-section-head"><h3 id="price-title" className="editor-step-title">Price</h3><span className="editor-section-meta">PKR</span></div>
        <div className="price-grid">
          <label className="sale-field"><span className="field-label">Order price (PKR)</span><InputNumber size="large" aria-label="Order price" min={0} precision={2} controls={false} value={gross} disabled={saving} onChange={setGross} placeholder="0.00" className="full-width" /></label>
          {showDiscount ? <div className="sale-field">
            <label className="field-label" htmlFor="sale-discount">Discount (PKR)</label>
            <InputNumber id="sale-discount" size="large" aria-label="Discount" min={0} precision={2} controls={false} value={discount} disabled={saving} onChange={setDiscount} className="full-width" />
            <Button type="link" size="small" className="discount-remove" disabled={saving} onClick={() => { setDiscount(0); setShowDiscount(false); }}>Remove discount</Button>
          </div> : <div className="discount-row"><Button type="text" className="discount-toggle" icon={<PlusOutlined aria-hidden="true" />} disabled={saving} onClick={() => setShowDiscount(true)}>Add discount</Button><span>Optional</span></div>}
        </div>
        {gross !== null && net === null && <Alert type="error" showIcon message="Enter a valid price and discount no greater than the price." />}
        {deficits.length > 0 && <Alert type="warning" showIcon message="This sale may leave negative recorded stock" description={deficits.map(item => item.name).join(', ') + '. You can still save the sale.'} />}
      </section>
    </div>
  </Modal>;
}
