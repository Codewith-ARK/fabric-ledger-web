import { Button, Empty, List, Popconfirm, Space, Tag, Typography } from 'antd';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { ArticleTemplate } from '../../templates/model';
import type { InventoryRow } from '../domain/rules';
import type { Editor } from './InventoryEditor';

export function TemplateList({ templates, rows, unit, open, setActive, pending }: { templates: ArticleTemplate[]; rows: InventoryRow[]; unit: MeasurementUnit; open: (editor: Editor) => void; setActive: (id: string, active: boolean) => void; pending?: string }) {
  const stocks = new Map(rows.map(row => [row.id, row]));
  return <List dataSource={templates} rowKey="id" locale={{ emptyText: <Empty description="No article templates yet. Create a prescribed length for each article you sell." /> }} renderItem={template => <List.Item className="ledger-list-item">
    <div className="ledger-list-main"><Space wrap><Typography.Text strong>{template.name}</Typography.Text>{!template.isActive && <Tag>Archived</Tag>}</Space><Typography.Text>{formatLength(template.lengthUm, unit)} per piece</Typography.Text><Typography.Text type="secondary">Stock: {stocks.get(template.inventoryItemId)?.name ?? 'Unavailable'}</Typography.Text></div>
    <Space wrap className="ledger-list-actions">{template.isActive ? <><Button onClick={() => open({ kind: 'template-edit', template, unit })}>Edit</Button><Popconfirm title="Archive template?" description="Existing records retain their original measurements." onConfirm={() => setActive(template.id, false)}><Button disabled={Boolean(pending)} loading={pending === template.id}>Archive</Button></Popconfirm></> : <Button disabled={!stocks.get(template.inventoryItemId)?.isActive || Boolean(pending)} loading={pending === template.id} onClick={() => setActive(template.id, true)}>Restore</Button>}</Space>
  </List.Item>} />;
}
