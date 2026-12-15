import { App, Button, Dropdown, List, Tag, Typography } from 'antd';
import { InboxOutlined, MoreOutlined, PlusOutlined, WarningOutlined } from '@ant-design/icons';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';
import type { Editor } from './InventoryEditor';

export function StockList({ rows, unit, open, setActive, pending }: { rows: InventoryRow[]; unit: MeasurementUnit; open: (editor: Editor) => void; setActive: (id: string, active: boolean) => void; pending?: string }) {
  const { modal } = App.useApp();
  return <List className="entity-list" split={false} dataSource={rows} rowKey="id"
    locale={{ emptyText: <EmptyState icon={<InboxOutlined />} title="No fabric stock yet" description="Create a stock item to begin tracking fabric balances." /> }}
    renderItem={item => <List.Item className="entity-row">
      <article className={`entity-card${item.isActive ? '' : ' is-archived'}`}>
        <div className="entity-main">
          <div className="entity-title-row">
            <Typography.Text strong className="entity-name">{item.name}</Typography.Text>
            <span className="entity-tags">
              {!item.isActive && <Tag bordered={false} className="pill-tag">Archived</Tag>}
              {item.balanceUm < 0 && <Tag bordered={false} color="error" className="pill-tag"><WarningOutlined aria-hidden="true" /> Negative stock</Tag>}
            </span>
          </div>
          <div className="entity-meta">
            <span className={`entity-balance${item.balanceUm < 0 ? ' is-negative' : ''}`}>{formatLength(item.balanceUm, unit)}</span>
            <span className="entity-sub">{item.activeTemplateCount} active article template{item.activeTemplateCount === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div className="entity-actions">
          {item.isActive ? <>
            <Button className="btn-soft" icon={<PlusOutlined aria-hidden="true" />} onClick={() => open({ kind: 'restock', item, unit, operationId: crypto.randomUUID() })}>Add stock</Button>
            <Dropdown trigger={['click']} menu={{ items: [
              { key: 'adjust', label: 'Adjust stock', onClick: () => open({ kind: 'adjustment', item, unit, operationId: crypto.randomUUID() }) },
              { key: 'rename', label: 'Rename', onClick: () => open({ kind: 'stock-rename', item, unit }) },
              { key: 'archive', label: 'Archive', danger: true, disabled: item.activeTemplateCount > 0 || Boolean(pending), onClick: () => { modal.confirm({ title: 'Archive stock?', content: 'Movement history and balance are retained.', okText: 'Archive', cancelText: 'Cancel', onOk: () => setActive(item.id, false) }); } },
            ] }}><Button className="icon-button" icon={<MoreOutlined />} aria-label={'More actions for ' + item.name} /></Dropdown>
          </> : <Button disabled={Boolean(pending)} loading={pending === item.id} onClick={() => setActive(item.id, true)}>Restore</Button>}
        </div>
      </article>
    </List.Item>} />;
}
