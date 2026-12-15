import { useUpdateGuard } from '../../../shared/useUpdateGuard';
import { Alert, Form, Input, InputNumber, Modal, Radio, Select } from 'antd';
import { useRef, useState } from 'react';
import { formatLength, UNIT_LABELS, type MeasurementUnit } from '../../../core/measurement';
import { inventoryService } from '../../../infrastructure/repositories/inventoryRepository';
import type { ArticleTemplate } from '../../templates/model';
import { MAX_NAME_LENGTH, MAX_REASON_LENGTH, type InventoryRow } from '../domain/rules';

export type Editor =
  | { kind: 'stock-create'; id: string; unit: MeasurementUnit }
  | { kind: 'stock-rename'; item: InventoryRow; unit: MeasurementUnit }
  | { kind: 'restock' | 'adjustment'; item: InventoryRow; operationId: string; unit: MeasurementUnit }
  | { kind: 'template-create'; id: string; unit: MeasurementUnit }
  | { kind: 'template-edit'; template: ArticleTemplate; unit: MeasurementUnit };

interface Fields {
  name: string;
  openingLength?: number;
  stockId: string;
  length?: number | null;
  amount: number;
  direction?: 'ADD' | 'REMOVE';
  reason?: string;
}

const TITLES: Record<Editor['kind'], string> = {
  'stock-create': 'New fabric stock', 'stock-rename': 'Rename stock',
  restock: 'Add stock', adjustment: 'Adjust stock',
  'template-create': 'New article template', 'template-edit': 'Edit article template',
};

function initialValues(editor: Editor): Partial<Fields> {
  switch (editor.kind) {
    case 'stock-create': return { openingLength: 0 };
    case 'stock-rename': return { name: editor.item.name };
    case 'template-edit': return { name: editor.template.name, stockId: editor.template.inventoryItemId };
    case 'adjustment': return { direction: 'ADD' };
    default: return {};
  }
}

export function InventoryEditor({ editor, items, onClose, onSaved }: { editor: Editor; items: InventoryRow[]; onClose: () => void; onSaved: () => void }) {
  useUpdateGuard(true);
  const [form] = Form.useForm<Fields>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);
  const unit = editor.unit;
  const label = UNIT_LABELS[unit];
  const templateMode = editor.kind === 'template-create' || editor.kind === 'template-edit';
  const movementMode = editor.kind === 'restock' || editor.kind === 'adjustment';
  async function submit(values: Fields) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(undefined);
    try {
      switch (editor.kind) {
        case 'stock-create':
          await inventoryService.createStock({ id: editor.id, name: values.name, openingLength: values.openingLength ?? 0, unit });
          break;
        case 'stock-rename': await inventoryService.renameStock(editor.item.id, values.name); break;
        case 'restock':
        case 'adjustment':
          await inventoryService.recordMovement({ stockId: editor.item.id, operationId: editor.operationId, kind: editor.kind === 'restock' ? 'RESTOCK' : 'ADJUSTMENT', amount: values.amount, direction: values.direction, reason: values.reason, unit });
          break;
        case 'template-create':
        case 'template-edit':
          await inventoryService.saveTemplate({ id: editor.kind === 'template-create' ? editor.id : editor.template.id, editing: editor.kind === 'template-edit', name: values.name, stockId: values.stockId, length: values.length ?? undefined, unit });
          break;
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save. Check local storage and try again.');
    } finally { busy.current = false; setSaving(false); }
  }
  return <Modal open title={TITLES[editor.kind]} onCancel={() => { if (!busy.current) onClose(); }} onOk={() => form.submit()} okText="Save" confirmLoading={saving} cancelButtonProps={{ disabled: saving }} closable={!saving} maskClosable={!saving} keyboard={!saving}>
    {error && <Alert className="page-notice" type="error" showIcon message={error} />}
    <Form<Fields> form={form} layout="vertical" initialValues={initialValues(editor)} onFinish={submit} disabled={saving}>
      {!movementMode && <Form.Item name="name" label={templateMode ? 'Article name' : 'Stock name'} rules={[{ required: true, whitespace: true, max: MAX_NAME_LENGTH }]}><Input maxLength={MAX_NAME_LENGTH} placeholder={templateMode ? 'e.g. Shalwar' : 'e.g. Cotton fabric'} /></Form.Item>}
      {editor.kind === 'stock-create' && <Form.Item name="openingLength" label={'Opening stock (' + label + ')'} rules={[{ required: true, type: 'number', min: 0 }]}><InputNumber min={0} className="full-width" /></Form.Item>}
      {templateMode && <>
        <Form.Item name="stockId" label="Fabric stock" rules={[{ required: true }]} extra="Multiple articles can use the same stock item."><Select virtual={false} showSearch optionFilterProp="label" options={items.filter(item => item.isActive).map(item => ({ value: item.id, label: item.name + ' (' + formatLength(item.balanceUm, unit) + ')' }))} /></Form.Item>
        <Form.Item name="length" label={(editor.kind === 'template-edit' ? 'New prescribed length' : 'Prescribed length') + ' (' + label + ')'} rules={[{ required: editor.kind === 'template-create', type: 'number', min: 0 }]} extra={editor.kind === 'template-edit' ? 'Current length: ' + formatLength(editor.template.lengthUm, unit) + '. Leave blank to preserve the exact stored length.' : 'Fixed during sales; editable only here.'}><InputNumber min={0} className="full-width" /></Form.Item>
      </>}
      {movementMode && <>
        <Alert className="page-notice" type="info" message={editor.item.name + ' · Current stock: ' + formatLength(editor.item.balanceUm, unit)} />
        {editor.kind === 'adjustment' && <Form.Item name="direction" label="Adjustment" rules={[{ required: true }]}><Radio.Group options={[{ label: 'Add fabric', value: 'ADD' }, { label: 'Remove fabric', value: 'REMOVE' }]} /></Form.Item>}
        <Form.Item name="amount" label={'Length (' + label + ')'} rules={[{ required: true, type: 'number', min: 0 }]}><InputNumber min={0} className="full-width" /></Form.Item>
        {editor.kind === 'adjustment' && <Form.Item name="reason" label="Reason" rules={[{ required: true, whitespace: true, max: MAX_REASON_LENGTH }]}><Input.TextArea maxLength={MAX_REASON_LENGTH} rows={3} placeholder="e.g. Physical count correction" /></Form.Item>}
      </>}
    </Form>
  </Modal>;
}
