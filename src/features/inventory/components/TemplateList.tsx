import { App, Button, Dropdown, Grid, List, Table, Tag, Typography } from 'antd';
import { EditOutlined, MoreOutlined, TagsOutlined } from '@ant-design/icons';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { ArticleTemplate } from '../../templates/model';
import type { InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';
import { ArticleIcon } from '../../../shared/ArticleIcon';
import type { Editor } from './InventoryEditor';

interface Props {
  templates: ArticleTemplate[];
  rows: InventoryRow[];
  unit: MeasurementUnit;
  open: (editor: Editor) => void;
  setActive: (id: string, active: boolean) => void;
  pending?: string;
}

export function TemplateList({ templates, rows, unit, open, setActive, pending }: Props) {
  const { modal } = App.useApp();
  const screens = Grid.useBreakpoint();
  const stocks = new Map(rows.map(row => [row.id, row]));
  const empty = <EmptyState icon={<TagsOutlined />} title="No articles found" description="Add an article or change your search and filters." />;

  function name(template: ArticleTemplate) {
    return <div className="entity-title-row"><ArticleIcon name={template.name} /><Typography.Text strong className="entity-name">{template.name}</Typography.Text>{!template.isActive && <Tag bordered={false} className="pill-tag">Archived</Tag>}</div>;
  }
  function fabricName(template: ArticleTemplate) {
    return stocks.get(template.inventoryItemId)?.name ?? 'Unavailable';
  }
  function actions(template: ArticleTemplate) {
    return <div className="entity-actions">{template.isActive ? <>
      <Button icon={<EditOutlined />} onClick={() => open({ kind: 'template-edit', template, unit })}>Edit</Button>
      <Dropdown trigger={['click']} menu={{ items: [{ key: 'archive', label: 'Archive', danger: true, disabled: Boolean(pending), onClick: () => { modal.confirm({ title: 'Archive this article?', content: 'Past sales will keep their original measurements.', okText: 'Archive', cancelText: 'Keep article', onOk: () => setActive(template.id, false) }); } }] }}><Button className="icon-button" icon={<MoreOutlined />} aria-label={'More actions for ' + template.name} /></Dropdown>
    </> : <Button disabled={!stocks.get(template.inventoryItemId)?.isActive || Boolean(pending)} loading={pending === template.id} onClick={() => setActive(template.id, true)}>Restore</Button>}</div>;
  }

  if (screens.lg) return <Table<ArticleTemplate> className="inventory-data-table" rowKey="id" size="small" dataSource={templates}
    pagination={templates.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
    locale={{ emptyText: empty }} rowClassName={template => template.isActive ? '' : 'inventory-archived-row'}
    columns={[
      { title: 'Article', key: 'name', render: (_, template) => name(template) },
      { title: 'Fabric', key: 'fabric', render: (_, template) => fabricName(template) },
      { title: 'Length per piece', key: 'length', align: 'right', width: 160, render: (_, template) => <span className="entity-measure">{formatLength(template.lengthUm, unit)}</span> },
      { title: 'Actions', key: 'actions', align: 'right', width: 144, render: (_, template) => actions(template) },
    ]} />;

  return <List className="entity-list" split={false} dataSource={templates} rowKey="id"
    pagination={templates.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false}
    locale={{ emptyText: empty }} renderItem={template => <List.Item className="entity-row">
      <article className={`entity-card${template.isActive ? '' : ' is-archived'}`}>
        <div className="entity-main">{name(template)}<div className="entity-meta"><span className="entity-measure">{formatLength(template.lengthUm, unit)} <small>per piece</small></span><span className="entity-sub">Fabric: {fabricName(template)}</span></div></div>
        {actions(template)}
      </article>
    </List.Item>} />;
}
