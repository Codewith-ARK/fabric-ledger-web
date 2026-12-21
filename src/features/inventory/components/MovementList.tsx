import { List, Select, Typography } from 'antd';
import { ArrowDownOutlined, HistoryOutlined, RollbackOutlined, ShoppingOutlined, SwapOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { StockMovement } from '../domain/model';
import { MOVEMENT_LABELS, type InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';
function movementIcon(type: StockMovement['type']) {
  switch (type) { case 'SALE': return <ShoppingOutlined />; case 'RECONCILIATION': return <SwapOutlined />; case 'CANCELLATION': return <RollbackOutlined />; case 'ADJUSTMENT': return <SwapOutlined />; case 'OPENING': return <HistoryOutlined />; default: return <ArrowDownOutlined />; }
}
export function MovementList({ movements, rows, unit, timezone, initialStock }: { movements: StockMovement[]; rows: InventoryRow[]; unit: MeasurementUnit; timezone: string; initialStock?: string ;}) {
  const [filter, setFilter] = useState<string | undefined>(initialStock);
  const stocks = new Map(rows.map(row => [row.id, row.name]));
  const date = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
  const visible = movements.filter(m => !filter || m.inventoryItemId === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return <div className="movement-panel"><div className="movement-filter"><Select showSearch optionFilterProp="label" aria-label="Filter stock history" className="full-width" allowClear placeholder="All fabric" value={filter} onChange={setFilter} options={rows.map(item => ({ value: item.id, label: item.name }))} /></div>
    <List className="entity-list" split={false} dataSource={visible} rowKey="id" pagination={visible.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false} locale={{ emptyText: <EmptyState icon={<HistoryOutlined />} title="No stock changes yet" description="Fabric added, sold or corrected will appear here." /> }} renderItem={movement => {
      const positive = movement.deltaLengthUm > 0;
      return <List.Item className="entity-row"><article className="movement-row"><span className={`movement-icon${positive ? ' is-in' : ' is-out'}`} aria-hidden="true">{movementIcon(movement.type)}</span><div className="movement-copy"><Typography.Text strong>{MOVEMENT_LABELS[movement.type]} · {stocks.get(movement.inventoryItemId) ?? 'Unknown fabric'}</Typography.Text><span className="movement-date">{date.format(new Date(movement.createdAt))}</span>{movement.reason && <span className="movement-reason">{movement.reason}</span>}</div><span className={`movement-delta${positive ? ' is-in' : ' is-out'}`}>{positive ? '+' : ''}{formatLength(movement.deltaLengthUm, unit)}</span></article></List.Item>;
    }} /></div>;
}
