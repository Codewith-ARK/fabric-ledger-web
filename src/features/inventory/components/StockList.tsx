import { App, Button, Dropdown, Grid, List, Table, Tag } from 'antd';
import { InboxOutlined, MoreOutlined, PlusOutlined } from '@ant-design/icons';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';
import type { Editor } from './InventoryEditor';

interface Props {
  rows: InventoryRow[];
  unit: MeasurementUnit;
  open: (editor: Editor) => void;
  setActive: (id: string, active: boolean) => void;
  pending?: string;
  onHistory: (id: string) => void;
}

export function StockList({ rows, unit, open, setActive, pending, onHistory }: Props) {
  const { modal } = App.useApp();
  const screens = Grid.useBreakpoint();
  const empty = <EmptyState icon={<InboxOutlined />} title="No fabric found" description="Add fabric or change your search and filters." />;

  function name(item: InventoryRow) {
    return <div className="entity-title-row">
      <Button type="link" className="entity-name record-name" onClick={() => onHistory(item.id)}>{item.name}</Button>
      {!item.isActive && <Tag bordered={false} className="pill-tag">Archived</Tag>}
    </div>;
  }
  function balance(item: InventoryRow) {
    return <span className={`entity-balance${item.balanceUm < 0 ? ' is-negative' : ''}`}>
      {formatLength(item.balanceUm, unit)}
      {item.balanceUm < 0 && <span className="stock-negative-description"> (Negative stock)</span>}
    </span>;
  }
  function actions(item: InventoryRow) {
    return <div className="entity-actions">
      {item.isActive ? <>
        <Button className="btn-soft" icon={<PlusOutlined aria-hidden="true" />} onClick={() => open({ kind: 'restock', item, unit, operationId: crypto.randomUUID() })}>Add stock</Button>
        <Dropdown trigger={['click']} menu={{ items: [
          { key: 'adjust', label: 'Adjust stock', onClick: () => open({ kind: 'adjustment', item, unit, operationId: crypto.randomUUID() }) },
          { key: 'rename', label: 'Rename fabric', onClick: () => open({ kind: 'stock-rename', item, unit }) },
          { key: 'history', label: 'Stock history', onClick: () => onHistory(item.id) },
          { key: 'archive', label: 'Archive', danger: true, disabled: item.activeTemplateCount > 0 || Boolean(pending), onClick: () => { modal.confirm({ title: 'Archive this fabric?', content: 'Its stock amount and history will be kept.', okText: 'Archive', cancelText: 'Keep fabric', onOk: () => setActive(item.id, false) }); } },
        ] }}><Button className="icon-button" icon={<MoreOutlined />} aria-label={'More actions for ' + item.name} /></Dropdown>
      </> : <Button disabled={Boolean(pending)} loading={pending === item.id} onClick={() => setActive(item.id, true)}>Restore</Button>}
    </div>;
  }

  if (screens.lg) return <Table<InventoryRow> className="inventory-data-table" rowKey="id" size="small" dataSource={rows}
    pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
    locale={{ emptyText: empty }} rowClassName={item => item.isActive ? '' : 'inventory-archived-row'}
    columns={[
      { title: 'Fabric', key: 'name', render: (_, item) => name(item) },
      { title: 'Stock on hand', key: 'balance', align: 'right', width: 160, render: (_, item) => balance(item) },
      { title: 'Active articles', dataIndex: 'activeTemplateCount', key: 'articles', align: 'right', width: 120 },
      { title: 'Actions', key: 'actions', align: 'right', width: 176, render: (_, item) => actions(item) },
    ]} />;

  return <List className="entity-list" split={false} dataSource={rows} rowKey="id"
    pagination={rows.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false}
    locale={{ emptyText: empty }} renderItem={item => <List.Item className="entity-row">
      <article className={`entity-card${item.isActive ? '' : ' is-archived'}`}>
        <div className="entity-main">
          {name(item)}
          <div className="entity-meta">{balance(item)}<span className="entity-sub">{item.activeTemplateCount} active article{item.activeTemplateCount === 1 ? '' : 's'}</span></div>
        </div>
        {actions(item)}
      </article>
    </List.Item>} />;
}
