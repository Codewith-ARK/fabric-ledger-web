import { Empty, List, Select, Space, Typography } from 'antd';
import { useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { StockMovement } from '../domain/model';
import { MOVEMENT_LABELS, type InventoryRow } from '../domain/rules';

export function MovementList({ movements, rows, unit, timezone }: { movements: StockMovement[]; rows: InventoryRow[]; unit: MeasurementUnit; timezone: string }) {
  const [filter, setFilter] = useState<string>();
  const stocks = new Map(rows.map(row => [row.id, row.name]));
  const date = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
  const visible = movements.filter(movement => !filter || movement.inventoryItemId === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return <Space direction="vertical" className="full-width">
    <Select aria-label="Filter movements by fabric stock" className="full-width" allowClear placeholder="All fabric stock" value={filter} onChange={setFilter} options={rows.map(item => ({ value: item.id, label: item.name }))} />
    <List dataSource={visible} rowKey="id" pagination={visible.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false} locale={{ emptyText: <Empty description="No stock movements recorded." /> }} renderItem={movement => <List.Item className="ledger-list-item">
      <div className="ledger-list-main"><Typography.Text strong>{MOVEMENT_LABELS[movement.type]} · {stocks.get(movement.inventoryItemId) ?? 'Unknown stock'}</Typography.Text><Typography.Text type="secondary">{date.format(new Date(movement.createdAt))}</Typography.Text>{movement.reason && <Typography.Text>{movement.reason}</Typography.Text>}</div>
      <Typography.Text strong type={movement.deltaLengthUm < 0 ? 'danger' : 'success'}>{movement.deltaLengthUm > 0 ? '+' : ''}{formatLength(movement.deltaLengthUm, unit)}</Typography.Text>
    </List.Item>} />
  </Space>;
}
