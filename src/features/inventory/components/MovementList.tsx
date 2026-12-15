import { List, Select, Typography } from 'antd';
import { ArrowDownOutlined, HistoryOutlined, RollbackOutlined, ShoppingOutlined, SwapOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { StockMovement } from '../domain/model';
import { MOVEMENT_LABELS, type InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';

function movementIcon(type: StockMovement['type']) {
  switch (type) {
    case 'SALE': return <ShoppingOutlined />;
    case 'RECONCILIATION': return <SwapOutlined />;
    case 'CANCELLATION': return <RollbackOutlined />;
    case 'ADJUSTMENT': return <SwapOutlined />;
    case 'OPENING': return <HistoryOutlined />;
    default: return <ArrowDownOutlined />;
  }
}

export function MovementList({ movements, rows, unit, timezone }: { movements: StockMovement[]; rows: InventoryRow[]; unit: MeasurementUnit; timezone: string }) {
  const [filter, setFilter] = useState<string>();
  const stocks = new Map(rows.map(row => [row.id, row.name]));
  const date = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
  const visible = movements.filter(movement => !filter || movement.inventoryItemId === filter).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return <div className="movement-panel">
    <div className="movement-filter">
      <Select aria-label="Filter movements by fabric stock" className="full-width" allowClear placeholder="All fabric stock" value={filter} onChange={setFilter} options={rows.map(item => ({ value: item.id, label: item.name }))} />
    </div>
    <List className="entity-list" split={false} dataSource={visible} rowKey="id" pagination={visible.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false}
      locale={{ emptyText: <EmptyState icon={<HistoryOutlined />} title="No stock movements recorded" description="Opening stock, restocks, adjustments and sales will appear here." /> }}
      renderItem={movement => {
        const positive = movement.deltaLengthUm > 0;
        return <List.Item className="entity-row">
          <article className="movement-row">
            <span className={`movement-icon${positive ? ' is-in' : ' is-out'}`} aria-hidden="true">{movementIcon(movement.type)}</span>
            <div className="movement-copy">
              <Typography.Text strong>{MOVEMENT_LABELS[movement.type]} · {stocks.get(movement.inventoryItemId) ?? 'Unknown stock'}</Typography.Text>
              <span className="movement-date">{date.format(new Date(movement.createdAt))}</span>
              {movement.reason && <span className="movement-reason">{movement.reason}</span>}
            </div>
            <span className={`movement-delta${positive ? ' is-in' : ' is-out'}`}>{movement.deltaLengthUm > 0 ? '+' : ''}{formatLength(movement.deltaLengthUm, unit)}</span>
          </article>
        </List.Item>;
      }} />
  </div>;
}
