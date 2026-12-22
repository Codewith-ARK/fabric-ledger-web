import { Grid, List, Select, Table, Typography } from 'antd';
import { ArrowDownOutlined, HistoryOutlined, RollbackOutlined, ShoppingOutlined, SwapOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { StockMovement } from '../domain/model';
import { MOVEMENT_LABELS, type InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';

function movementIcon(type: StockMovement['type']) {
  switch (type) { case 'SALE': return <ShoppingOutlined />; case 'RECONCILIATION': return <SwapOutlined />; case 'CANCELLATION': return <RollbackOutlined />; case 'ADJUSTMENT': return <SwapOutlined />; case 'OPENING': return <HistoryOutlined />; default: return <ArrowDownOutlined />; }
}

export function MovementList({ movements, rows, unit, timezone, initialStock }: { movements: StockMovement[]; rows: InventoryRow[]; unit: MeasurementUnit; timezone: string; initialStock?: string; }) {
  const [filter, setFilter] = useState<string | undefined>(initialStock);
  const screens = Grid.useBreakpoint();
  const stocks = new Map(rows.map(row => [row.id, row.name]));
  const date = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
  const visible = movements.filter(m => !filter || m.inventoryItemId === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pagination = visible.length > 15 ? { pageSize: 15, showSizeChanger: false } : false;
  const empty = <EmptyState icon={<HistoryOutlined />} title="No stock changes yet" description="Fabric added, sold or corrected will appear here." />;
  function icon(movement: StockMovement) {
    return <span className={`movement-icon${movement.deltaLengthUm > 0 ? ' is-in' : ' is-out'}`} aria-hidden="true">{movementIcon(movement.type)}</span>;
  }
  function delta(movement: StockMovement) {
    const positive = movement.deltaLengthUm > 0;
    return <span className={`movement-delta${positive ? ' is-in' : ' is-out'}`}>{positive ? '+' : ''}{formatLength(movement.deltaLengthUm, unit)}</span>;
  }
  function fabric(movement: StockMovement) { return stocks.get(movement.inventoryItemId) ?? 'Unknown fabric'; }
  return <div className="movement-panel">
    <div className="movement-filter"><Select showSearch optionFilterProp="label" aria-label="Filter stock history" className="full-width" allowClear placeholder="All fabric" value={filter} onChange={setFilter} options={rows.map(item => ({ value: item.id, label: item.name }))} /></div>
    {screens.lg ? <Table<StockMovement> className="inventory-data-table" rowKey="id" size="small" scroll={{ x: 670 }} dataSource={visible} pagination={pagination} locale={{ emptyText: empty }} columns={[
      { title: 'Fabric', key: 'fabric', render: (_, movement) => <strong>{fabric(movement)}</strong> },
      { title: 'Change', key: 'type', width: 148, render: (_, movement) => <div className="inventory-movement-type">{icon(movement)}<span>{MOVEMENT_LABELS[movement.type]}</span></div> },
      { title: 'Length', key: 'delta', align: 'right', width: 110, render: (_, movement) => delta(movement) },
      { title: 'Date', key: 'date', width: 158, render: (_, movement) => <span className="movement-date">{date.format(new Date(movement.createdAt))}</span> },
      { title: 'Note', dataIndex: 'reason', key: 'note', render: (reason: StockMovement['reason']) => <span className="movement-reason">{reason || '—'}</span> },
    ]} /> : <List className="entity-list" split={false} dataSource={visible} rowKey="id" pagination={pagination} locale={{ emptyText: empty }} renderItem={movement =>
      <List.Item className="entity-row"><article className="movement-row">{icon(movement)}<div className="movement-copy"><Typography.Text strong>{MOVEMENT_LABELS[movement.type]} · {fabric(movement)}</Typography.Text><span className="movement-date">{date.format(new Date(movement.createdAt))}</span>{movement.reason && <span className="movement-reason">{movement.reason}</span>}</div>{delta(movement)}</article></List.Item>
    } />}
  </div>;
}
