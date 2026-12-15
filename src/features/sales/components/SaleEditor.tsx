import { Alert, Button, Divider, InputNumber, Modal, Select, Space, Typography } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import { formatMoney, MINOR_UNITS, toMinor } from '../../../core/money';
import { useUpdateGuard } from '../../../shared/useUpdateGuard';
import { salesService } from '../../../infrastructure/repositories/salesRepository';
import type { InventoryRow } from '../../inventory/domain/rules';
import type { ArticleTemplate } from '../../templates/model';
import type { DraftLine, SaleView } from '../domain/rules';
import type { SaleResult } from '../application/salesService';

type Line = { key: string; templateId?: string; quantity: number | null; originalLineId?: string };
function blankLine(): Line { return { key: crypto.randomUUID(), quantity: 1 }; }

export function SaleEditor({ existing, templates, stock, unit, onClose, onSaved }: { existing?: SaleView; templates: ArticleTemplate[]; stock: InventoryRow[]; unit: MeasurementUnit; onClose: () => void; onSaved: (result: SaleResult) => void }) {
  useUpdateGuard(true);
  const [lines, setLines] = useState<Line[]>(() => existing ? existing.items.map(item => ({ key: item.id, templateId: item.templateId, quantity: item.quantity, originalLineId: item.id })) : [blankLine()]);
  const [gross, setGross] = useState<number | null>(existing ? existing.revision.orderAmountMinor / MINOR_UNITS : null);
  const [discount, setDiscount] = useState<number | null>(existing ? existing.revision.discountAmountMinor / MINOR_UNITS : 0);
  const [command] = useState(() => ({ saleId: existing?.sale.id ?? crypto.randomUUID(), operationId: crypto.randomUUID() }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const activeStock = new Set(stock.filter(row => row.isActive).map(row => row.id));
  const options = templates.filter(template => template.isActive && activeStock.has(template.inventoryItemId)).map(template => ({ value: template.id, label: template.name + ' · ' + formatLength(template.lengthUm, unit) }));
  const update = (key: string, value: Partial<Line>) => setLines(current => current.map(line => line.key === key ? { ...line, ...value } : line));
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
  const net = gross !== null && discount !== null && discount <= gross && discount >= 0 && gross >= 0 ? gross - discount : null;
  async function submit() {
    if (busy.current) return;
    busy.current = true; setSaving(true); setError(undefined);
    try {
      if (gross === null || discount === null) throw new Error('Enter the total order price and discount.');
      const draftLines: DraftLine[] = lines.map(line => {
        if (!line.templateId || line.quantity === null) throw new Error('Select an article and quantity for each line.');
        return { templateId: line.templateId, quantity: line.quantity, originalLineId: line.originalLineId };
      });
      const draft = { lines: draftLines, orderAmountMinor: toMinor(gross), discountAmountMinor: toMinor(discount) };
      const result = existing ? await salesService.editSale({ ...command, expectedRevisionId: existing.revision.id }, draft) : await salesService.recordSale(command, draft);
      onSaved(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save sale.'); }
    finally { busy.current = false; setSaving(false); }
  }
  return <Modal open title={existing ? 'Edit sale' : 'New sale'} onCancel={() => { if (!busy.current) onClose(); }} onOk={() => { void submit(); }} okText="Save sale" confirmLoading={saving} cancelButtonProps={{ disabled: saving }} maskClosable={false} closable={!saving} keyboard={!saving}>
    <Space direction="vertical" className="full-width" size="middle">
      {error && <Alert type="error" showIcon message={error} />}
      {existing && <Alert type="info" showIcon message="Existing article lengths are preserved. Remove and add an article to use its current template." />}
      {lines.map((line, index) => {
        const data = lineData(line);
        const historical = !!line.originalLineId;
        return <div key={line.key} className="sale-line">
          <Typography.Text strong>Article {index + 1}</Typography.Text>
          <Select virtual={false} aria-label={'Article ' + (index + 1)} className="full-width" placeholder="Select article" value={line.templateId} disabled={saving || historical} showSearch optionFilterProp="label" options={historical && data ? [{ value: line.templateId, label: data.name + ' · ' + formatLength(data.length, unit) }] : options} onChange={value => update(line.key, { templateId: value })} />
          <Space wrap align="center"><Typography.Text>Quantity</Typography.Text><InputNumber aria-label={'Quantity ' + (index + 1)} min={1} precision={0} value={line.quantity} disabled={saving} onChange={value => update(line.key, { quantity: value })} /><Typography.Text type="secondary">{data ? formatLength(data.length, unit) + ' / piece' : 'Fixed length'}</Typography.Text><Button aria-label={'Remove article ' + (index + 1)} icon={<DeleteOutlined />} danger type="text" disabled={saving} onClick={() => setLines(current => current.filter(item => item.key !== line.key))} /></Space>
        </div>;
      })}
      <Button icon={<PlusOutlined />} disabled={saving || !options.length} onClick={() => setLines(current => [...current, blankLine()])}>Add article</Button>
      <Divider style={{ margin: 0 }} />
      <label>Order price (PKR)<InputNumber aria-label="Order price" min={0} precision={2} value={gross} disabled={saving} onChange={setGross} className="full-width" /></label>
      <label>Discount (PKR)<InputNumber aria-label="Discount" min={0} precision={2} value={discount} disabled={saving} onChange={setDiscount} className="full-width" /></label>
      <Typography.Title level={4} className="page-heading">Total: {net === null ? '—' : formatMoney(Math.round(net * MINOR_UNITS))}</Typography.Title>
      {deficits.length > 0 && <Alert type="warning" showIcon message="This sale may leave negative recorded stock" description={deficits.map(item => item.name).join(', ') + '. You can still save the sale.'} />}
    </Space>
  </Modal>;
}
