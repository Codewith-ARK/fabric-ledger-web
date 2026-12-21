import { Alert, Button, InputNumber, Modal, Segmented } from 'antd';
import { DeleteOutlined, InfoCircleOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { useMemo, useState } from 'react';
import { formatLength, fromMicrometers, toMicrometers, UNIT_LABELS, type MeasurementUnit } from '../../../core/measurement';
import { formatMoney } from '../../../core/money';
import { useUpdateGuard } from '../../../shared/useUpdateGuard';
import { useUnsavedDraft } from '../../../shared/useUnsavedDraft';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { ArticleTemplate } from '../../templates/model';
import type { SaleView } from '../domain/rules';
import type { SaleResult } from '../application/salesService';
import { useSaleDraft } from '../application/useSaleDraft';
import { ArticleIcon } from '../../../shared/ArticleIcon';

import { recentChoices, visibleChoices, RECENT_LIMIT } from "../domain/recentItems";
import { RecentItemPicker } from "./RecentItemPicker";
interface Props { recentSales: readonly SaleView[]; existing?: SaleView; initialTemplate?: string; initialMode?: 'Articles' | 'Fabric'; templates: ArticleTemplate[]; stock: InventoryRow[]; unit: MeasurementUnit; onClose: () => void; onDiscardNavigation: () => void; onSaved: (result: SaleResult) => void; }
export function SaleEditor({ recentSales, existing, initialTemplate, initialMode, templates, stock, unit, onClose, onDiscardNavigation, onSaved }: Props) {
  useUpdateGuard(true);
  const [showDiscount, setShowDiscount] = useState(Boolean(existing?.revision.discountAmountMinor));
  const [mode, setMode] = useState<'Articles' | 'Fabric'>(initialMode ?? ((existing && existing.items.length > 0 && existing.items.every(i => !i.templateId)) || !templates.some(t => t.isActive && stock.some(s => s.id === t.inventoryItemId && s.isActive)) ? 'Fabric' : 'Articles'));
  // The callback runs after the atomic commit and releases the route blocker before navigation.
  const draft = useSaleDraft(existing, templates, stock, result => { guard.release(); onSaved(result); }, initialTemplate, initialMode);
  const guard = useUnsavedDraft(draft.dirty, draft.saving, onDiscardNavigation);
  const selected = new Map(draft.lines.filter(l => !l.originalLineId && l.templateId).map(l => [l.templateId, l]));
  const articleRecents = useMemo(() => recentChoices(templates.filter(t => t.isActive && stock.some(s => s.isActive && s.id === t.inventoryItemId)), recentSales, 'article'), [templates, stock, recentSales]);
  const visible = visibleChoices(draft.available, mode === 'Articles' ? articleRecents : [], new Set([...selected.keys()].filter((id): id is string => !!id)));
  const activeFabric = useMemo(() => stock.filter(item => item.isActive), [stock]);
  const fabricRecents = useMemo(() => recentChoices(activeFabric, recentSales, 'fabric'), [activeFabric, recentSales]);
  const unavailable = draft.lines.filter(l => !l.originalLineId && l.templateId && !draft.available.some(t => t.id === l.templateId));
  const historic = draft.lines.filter(l => l.originalLineId && l.templateId);
  const fabric = draft.lines.filter(l => !l.templateId);
  const showArticlePicker = mode === 'Articles';
  return <Modal open title={existing ? 'Edit sale' : 'New sale'} rootClassName="app-sheet" className="sale-editor" width={620} centered
    onCancel={() => { if (guard.allowDiscard()) onClose(); }} maskClosable={false} closable={!draft.saving} keyboard={!draft.saving}
    footer={<div className="sale-footer"><div className="sale-total" aria-live="polite"><span className="sale-total-label">Order total</span><strong className="sale-total-value">{draft.net === null ? '—' : formatMoney(draft.net)}</strong></div><Button type="primary" size="large" className="sale-save" loading={draft.saving} disabled={!draft.validLines || draft.net === null} onClick={() => { void draft.submit(); }}>Save sale</Button></div>}>
    <div className="sale-editor-body">
      {draft.error && <Alert type="error" showIcon message={draft.error} />}
      {existing && <p className="editor-hint"><InfoCircleOutlined aria-hidden="true" /><span>Saved articles keep their original lengths. To use a new length, add the article again.</span></p>}
      <Segmented<'Articles' | 'Fabric'> block aria-label="Sale type" options={['Articles', 'Fabric']} value={mode} onChange={setMode} disabled={draft.saving} />
      <p className="sale-selection-summary" aria-live="polite">{draft.totalPieces} {draft.totalPieces === 1 ? 'piece' : 'pieces'} · {fabric.length} {fabric.length === 1 ? 'fabric item' : 'fabric items'}</p>
      {historic.length > 0 && <section className="editor-section" aria-labelledby="saved-articles-title"><h3 id="saved-articles-title" className="editor-step-title">Saved articles</h3>
        <div className="order-lines">{historic.map((line, index) => {
          const data = draft.lineData(line), q = line.quantity ?? 0;
          return <div key={line.key} className="order-line unified-article"><ArticleIcon name={data?.name ?? "fabric"} /><div className="order-line-copy"><strong>{data?.name}</strong><span>{data ? formatLength(data.length, unit) : 'Unavailable'} / piece · Saved length</span></div><div className="quantity-controls">
            <Button className="qty-button" icon={<MinusOutlined />} aria-label={'Decrease quantity ' + (index + 1)} disabled={draft.saving || q <= 1} onClick={() => draft.setQuantity(line.key, q - 1)} />
            <InputNumber className="qty-input" aria-label={'Quantity ' + (index + 1)} inputMode="numeric" min={1} max={Number.MAX_SAFE_INTEGER} precision={0} controls={false} value={line.quantity} disabled={draft.saving} onChange={v => draft.setQuantity(line.key, v)} />
            <Button className="qty-button" icon={<PlusOutlined />} aria-label={'Increase quantity ' + (index + 1)} disabled={draft.saving || q >= Number.MAX_SAFE_INTEGER} onClick={() => draft.setQuantity(line.key, q + 1)} />
            <Button className="qty-button qty-remove" icon={<DeleteOutlined />} danger type="text" aria-label={'Remove saved article ' + (index + 1)} disabled={draft.saving} onClick={() => draft.setQuantity(line.key, 0)} />
          </div></div>;
        })}</div></section>}
      {(showArticlePicker || selected.size > 0 || unavailable.length > 0) && <section className="editor-section" aria-labelledby="add-articles-title"><div className="editor-section-head"><div><h3 id="add-articles-title" className="editor-step-title">{showArticlePicker ? "Choose articles" : "Articles in this order"}</h3></div></div>
        {showArticlePicker && draft.available.length > RECENT_LIMIT && <p className="picker-caption">Recently sold or suggested</p>}
        <div className="order-lines">{visible.map(article => {
          const line = selected.get(article.id), q = line?.quantity ?? 0;
          const label = article.name + ' · ' + formatLength(article.lengthUm, unit) + ' · ' + (draft.stockNames.get(article.inventoryItemId) ?? 'Unknown stock');
          return <div key={article.id} className={'order-line unified-article' + (line ? ' is-selected' : '')}><button type="button" className="article-pick" aria-label={"Choose " + label} disabled={draft.saving || q >= Number.MAX_SAFE_INTEGER} onClick={() => draft.addArticle(article.id)}><ArticleIcon name={article.name} /><span className="order-line-copy"><strong>{article.name}</strong><span>{formatLength(article.lengthUm, unit)} / piece · {draft.stockNames.get(article.inventoryItemId)}</span></span></button><div className="quantity-controls">
            {line && <><Button className="qty-button" icon={<MinusOutlined />} aria-label={'Decrease ' + label} disabled={draft.saving} onClick={() => draft.setQuantity(line.key, Math.max(0, q - 1))} /><InputNumber className="qty-input" aria-label={'Quantity of ' + label} inputMode="numeric" min={0} max={Number.MAX_SAFE_INTEGER} precision={0} controls={false} value={line.quantity} disabled={draft.saving} onChange={v => draft.setQuantity(line.key, v)} /></>}
            <Button className="qty-button" icon={<PlusOutlined />} aria-label={'Add ' + label} disabled={draft.saving || q >= Number.MAX_SAFE_INTEGER} onClick={() => draft.addArticle(article.id)} />
          </div></div>;
        })}</div>
        {showArticlePicker && draft.available.length > RECENT_LIMIT && <RecentItemPicker label="Find article" options={draft.available.map(t => ({ value: t.id, label: t.name + ' · ' + formatLength(t.lengthUm, unit) + ' · ' + (draft.stockNames.get(t.inventoryItemId) ?? '') }))} disabled={draft.saving} onChoose={draft.addArticle} />}
        {showArticlePicker && visible.length === 0 && <p className="inline-empty">No articles yet. Switch to Fabric to sell a length.</p>}
        {unavailable.map(line => <Alert key={line.key} type="warning" message="An article is no longer available" action={<Button disabled={draft.saving} onClick={() => draft.setQuantity(line.key, 0)}>Remove</Button>} />)}
      </section>}
      {(!showArticlePicker || fabric.length > 0) && <section className="editor-section" aria-labelledby="fabric-lines-title"><h3 id="fabric-lines-title" className="editor-step-title">{showArticlePicker ? 'Fabric in this order' : 'Choose fabric'}</h3>
        {fabric.map((line, i) => { const data = draft.lineData(line); return <div className="order-line fabric-line" key={line.key}><ArticleIcon name="fabric" /><div className="order-line-copy"><strong>{data?.name ?? 'Unavailable fabric'}</strong><span>Length sold ({UNIT_LABELS[unit]})</span></div><InputNumber aria-label={'Fabric length ' + (i + 1)} inputMode="decimal" min={0} controls={false} value={line.lengthUm == null ? null : fromMicrometers(line.lengthUm, unit)} disabled={draft.saving} onChange={value => { try { draft.setFabricLength(line.key, value === null ? null : toMicrometers(value, unit)); } catch { draft.setFabricLength(line.key, null); } }} /><Button type="text" icon={<DeleteOutlined />} aria-label={'Remove fabric ' + (i + 1)} disabled={draft.saving} onClick={() => draft.setQuantity(line.key, 0)} /></div>; })}
        {!showArticlePicker && activeFabric.length > RECENT_LIMIT && <p className="picker-caption">Recently sold or suggested</p>}
        {!showArticlePicker && fabricRecents.filter(item => !fabric.some(l => !l.originalLineId && l.inventoryItemId === item.id)).map(item => <div key={item.id} className="order-line unified-article"><button type="button" className="article-pick" aria-label={'Choose fabric ' + item.name} disabled={draft.saving} onClick={() => draft.addFabric(item.id)}><ArticleIcon name="fabric" /><span className="order-line-copy"><strong>{item.name}</strong><span>{formatLength(item.balanceUm, unit)} available</span></span></button><Button aria-label={'Add fabric ' + item.name} icon={<PlusOutlined />} disabled={draft.saving} onClick={() => draft.addFabric(item.id)}>Add</Button></div>)}
        {!showArticlePicker && activeFabric.length > RECENT_LIMIT && <RecentItemPicker label="Find fabric" options={activeFabric.filter(t => !fabric.some(l => !l.originalLineId && l.inventoryItemId === t.id)).map(t => ({ value: t.id, label: t.name + ' · ' + formatLength(t.balanceUm, unit) + ' available' }))} disabled={draft.saving} onChoose={draft.addFabric} />}
      </section>}
      <section className="editor-section" aria-labelledby="price-title"><h3 id="price-title" className="editor-step-title">Price</h3><div className="price-grid">
        <label className="sale-field"><span className="field-label">Order price (PKR)</span><InputNumber size="large" inputMode="decimal" aria-label="Order price" min={0} precision={2} controls={false} value={draft.gross} disabled={draft.saving} onChange={draft.setGross} placeholder="0.00" className="full-width" /></label>
        {showDiscount ? <div className="sale-field"><label className="field-label" htmlFor="sale-discount">Discount (PKR)</label><InputNumber id="sale-discount" size="large" inputMode="decimal" aria-label="Discount" min={0} precision={2} controls={false} value={draft.discount} disabled={draft.saving} onChange={draft.setDiscount} className="full-width" /><Button type="link" className="discount-remove" disabled={draft.saving} onClick={() => { draft.setDiscount(0); setShowDiscount(false); }}>Remove discount</Button></div> : <div className="discount-row"><Button type="text" className="discount-toggle" icon={<PlusOutlined />} disabled={draft.saving} onClick={() => setShowDiscount(true)}>Add discount</Button></div>}
      </div>{draft.gross !== null && draft.net === null && <Alert type="error" showIcon message="Enter a valid price and discount no greater than the price." />}
        {draft.rangeError && <Alert type="error" showIcon message="The quantity or stock calculation exceeds the supported range." />}
        {draft.deficits.length > 0 && <Alert type="warning" showIcon message="This sale may leave negative recorded stock" description={draft.deficits.map(s => s.name).join(', ') + '. You can still save the sale.'} />}
      </section>
    </div>
  </Modal>;
}
