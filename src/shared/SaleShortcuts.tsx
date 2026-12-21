import { Button, Card, Dropdown } from 'antd';
import { EllipsisOutlined, PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useSyncExternalStore } from 'react';
import { ROUTES } from '../app/navigation';
import { useInventory } from '../features/inventory/application/useInventory';
import { usePreferences } from '../app/preferencesContext';
import { formatLength } from '../core/measurement';
import { isBusy, subscribe } from '../core/activity';
import { ArticleIcon } from './ArticleIcon';
import { useSales } from '../features/sales/application/useSales';
import { recentChoices, RECENT_LIMIT } from '../features/sales/domain/recentItems';
export function SaleShortcuts() {
  const data = useInventory(), prefs = usePreferences(), navigate = useNavigate();
  const sales = useSales();
  const busy = useSyncExternalStore(subscribe, isBusy, () => false);
  if (!prefs || data?.status !== 'ready') return null;
  const stock = data.rows.filter(r => r.isActive);
  const articles = data.templates.filter(t => t.isActive && stock.some(r => r.id === t.inventoryItemId));
  return <Card className="surface-card quick-entry-card" title="Quick sale" extra={<Dropdown trigger={['click']} menu={{ items: [{ key: 'stock', label: 'Add fabric', onClick: () => navigate(ROUTES.inventory + '?tab=stock&create=stock') }, { key: 'template', label: 'Add article', disabled: !stock.length, onClick: () => navigate(ROUTES.inventory + '?tab=templates&create=template') }] }}><Button type="text" aria-label="More create actions" icon={<EllipsisOutlined />} disabled={busy} /></Dropdown>}>
    <div className="quick-entry-grid">
      {recentChoices(articles, sales?.status === 'ready' ? sales.rows : [], 'article').map(t => <button type="button" className="quick-entry" key={t.id} aria-label={'Sell ' + t.name} disabled={busy} onClick={() => navigate(ROUTES.sales + '?new=1&template=' + encodeURIComponent(t.id))}><ArticleIcon name={t.name} /><span><strong>{t.name}</strong><small>{formatLength(t.lengthUm, prefs.measurementUnit)} / piece</small></span><PlusOutlined aria-hidden="true" /></button>)}
      {stock.length > 0 && <button type="button" className="quick-entry" aria-label="Sell fabric" disabled={busy} onClick={() => navigate(ROUTES.sales + '?new=1&mode=fabric')}><ArticleIcon name="fabric" /><span><strong>Sell fabric</strong><small>Enter a length</small></span><PlusOutlined aria-hidden="true" /></button>}
      {articles.length > RECENT_LIMIT && <Button disabled={busy} onClick={() => navigate(ROUTES.sales + '?new=1')}>All articles</Button>}
      {!stock.length && <Button disabled={busy} onClick={() => navigate(ROUTES.inventory + '?tab=stock&create=stock')}>Add fabric stock</Button>}
    </div>
  </Card>;
}
