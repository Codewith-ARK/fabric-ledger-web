import { Button, Empty, List, Popconfirm, Space, Tag, Typography } from 'antd';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { InventoryRow } from '../domain/rules';
import type { Editor } from './InventoryEditor';

export function StockList({ rows, unit, open, setActive, pending }: { rows: InventoryRow[]; unit: MeasurementUnit; open: (editor: Editor) => void; setActive: (id: string, active: boolean) => void; pending?: string }) {
  return <List dataSource={rows} rowKey="id" locale={{ emptyText: <Empty description="No fabric stock yet. Create a stock item to begin." /> }} renderItem={item => <List.Item className="ledger-list-item">
    <div className="ledger-list-main">
      <Space size="small" wrap><Typography.Text strong>{item.name}</Typography.Text>{!item.isActive && <Tag>Archived</Tag>}{item.balanceUm < 0 && <Tag color="error">Negative stock</Tag>}</Space>
      <Typography.Title level={4} className="page-heading" type={item.balanceUm < 0 ? 'danger' : undefined}>{formatLength(item.balanceUm, unit)}</Typography.Title>
      <Typography.Text type="secondary">{item.activeTemplateCount} active article template{item.activeTemplateCount === 1 ? '' : 's'}</Typography.Text>
    </div>
    <Space wrap className="ledger-list-actions">
      {item.isActive ? <>
        <Button type="primary" onClick={() => open({ kind: 'restock', item, unit, operationId: crypto.randomUUID() })}>Add stock</Button>
        <Button onClick={() => open({ kind: 'adjustment', item, unit, operationId: crypto.randomUUID() })}>Adjust</Button>
        <Button onClick={() => open({ kind: 'stock-rename', item, unit })}>Rename</Button>
        <Popconfirm title="Archive stock?" description="Movement history and balance are retained." onConfirm={() => setActive(item.id, false)}><Button disabled={item.activeTemplateCount > 0 || Boolean(pending)} loading={pending === item.id}>Archive</Button></Popconfirm>
      </> : <Button disabled={Boolean(pending)} loading={pending === item.id} onClick={() => setActive(item.id, true)}>Restore</Button>}
    </Space>
  </List.Item>} />;
}
