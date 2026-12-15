import { App, Button, Dropdown, List, Tag, Typography } from 'antd';
import { EditOutlined, MoreOutlined, TagsOutlined } from '@ant-design/icons';
import { formatLength, type MeasurementUnit } from '../../../core/measurement';
import type { ArticleTemplate } from '../../templates/model';
import type { InventoryRow } from '../domain/rules';
import { EmptyState } from '../../../shared/EmptyState';
import type { Editor } from './InventoryEditor';

export function TemplateList({ templates, rows, unit, open, setActive, pending }: { templates: ArticleTemplate[]; rows: InventoryRow[]; unit: MeasurementUnit; open: (editor: Editor) => void; setActive: (id: string, active: boolean) => void; pending?: string }) {
  const { modal } = App.useApp();
  const stocks = new Map(rows.map(row => [row.id, row]));
  return <List className="entity-list" split={false} dataSource={templates} rowKey="id"
    locale={{ emptyText: <EmptyState icon={<TagsOutlined />} title="No article templates yet" description="Create a prescribed length for each article you sell." /> }}
    renderItem={template => {
      const stock = stocks.get(template.inventoryItemId);
      return <List.Item className="entity-row">
        <article className={`entity-card${template.isActive ? '' : ' is-archived'}`}>
          <div className="entity-main">
            <div className="entity-title-row">
              <Typography.Text strong className="entity-name">{template.name}</Typography.Text>
              {!template.isActive && <Tag bordered={false} className="pill-tag">Archived</Tag>}
            </div>
            <div className="entity-meta">
              <span className="entity-measure">{formatLength(template.lengthUm, unit)} <small>per piece</small></span>
              <span className="entity-sub"><span className="entity-stock-dot" aria-hidden="true" />Stock: {stock?.name ?? 'Unavailable'}</span>
            </div>
          </div>
          <div className="entity-actions">
            {template.isActive ? <>
              <Button icon={<EditOutlined aria-hidden="true" />} onClick={() => open({ kind: 'template-edit', template, unit })}>Edit</Button>
              <Dropdown trigger={['click']} menu={{ items: [{ key: 'archive', label: 'Archive', danger: true, disabled: Boolean(pending), onClick: () => { modal.confirm({ title: 'Archive template?', content: 'Existing records retain their original measurements.', okText: 'Archive', cancelText: 'Cancel', onOk: () => setActive(template.id, false) }); } }] }}><Button className="icon-button" icon={<MoreOutlined />} aria-label={'More actions for ' + template.name} /></Dropdown>
            </> : <Button disabled={!stock?.isActive || Boolean(pending)} loading={pending === template.id} onClick={() => setActive(template.id, true)}>Restore</Button>}
          </div>
        </article>
      </List.Item>;
    }} />;
}
