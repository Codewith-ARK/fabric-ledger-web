import { Alert, App, Button, Card, Dropdown, Input, List, Modal, Result, Segmented, Spin, Tag } from 'antd';
import { EditOutlined, HistoryOutlined, MoreOutlined, ShoppingOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { EmptyState } from '../../shared/EmptyState';
import { formatLength } from '../../core/measurement';
import { formatMoney } from '../../core/money';
import { useInventory } from '../inventory/application/useInventory';
import { businessDate, filterSales, summarizeSales } from '../dashboard/domain/reporting';
import { useSales } from './application/useSales';
import { netAmount, pieces, type SaleView } from './domain/rules';
import { SaleEditor } from './components/SaleEditor';
import { salesService } from '../../infrastructure/repositories/salesRepository';

export function SalesPage() {
  const preferences = usePreferences(); const sales = useSales(); const inventory = useInventory();
  const navigate = useNavigate(); const location = useLocation(); const { message, modal } = App.useApp();
  const [editing, setEditing] = useState<SaleView>();
  const creating = new URLSearchParams(location.search).get('new') === '1';
  const [period, setPeriod] = useState<'Today' | 'All' | 'Custom'>('All');
  const [historyId, setHistoryId] = useState<string>();
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const busy = useRef(false);
  if (!preferences) return <Result status="info" title="Set up your business" subTitle="Choose your business details before recording sales." extra={<Button type="primary" onClick={() => navigate(ROUTES.preferences)}>Preferences</Button>} />;
  if (!sales || !inventory) return <div className="page-loading"><Spin size="large" /><span>Loading sales…</span></div>;
  if (sales.status === 'error' || inventory.status === 'error') return <Result status="error" title="Unable to load sales" subTitle="Your records have not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>} />;
  const unit = preferences.measurementUnit;
  const available = inventory.templates.some(template => template.isActive && inventory.rows.some(row => row.id === template.inventoryItemId && row.isActive));
  const today = businessDate(new Date().toISOString(), preferences.timezone);
  const start = period === 'Today' ? today : period === 'Custom' ? from : '';
  const end = period === 'Today' ? today : period === 'Custom' ? to : '';
  const invalidRange = !!start && !!end && start > end;
  const rows = invalidRange ? [] : filterSales(sales.rows, start, end, preferences.timezone);
  const summary = summarizeSales(rows);
  const history = sales.revisions.filter(rev => rev.saleId === historyId).sort((a, b) => b.revisionNumber - a.revisionNumber);
  const formatDate = (value: string) => new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: preferences.timezone });
  function closeEditor() { setEditing(undefined); if (creating) navigate(ROUTES.sales, { replace: true }); }
  function cancel(row: SaleView) {
    modal.confirm({ title: 'Cancel this sale?', content: 'Its current fabric consumption will be restored. The historical record is retained.', okText: 'Cancel sale', cancelText: 'Keep sale', okButtonProps: { danger: true }, async onOk() {
      if (busy.current) return;
      busy.current = true;
      try { await salesService.cancelSale({ saleId: row.sale.id, operationId: crypto.randomUUID(), expectedRevisionId: row.revision.id }); void message.success('Sale cancelled and stock restored.'); }
      catch (cause) { void message.error(cause instanceof Error ? cause.message : 'Unable to cancel sale.'); }
      finally { busy.current = false; }
    } });
  }
  return <div className="page-stack">
    <PageHeading title="Sales" description="Record orders and manage your transaction history." />
    {!available && <Alert type="info" showIcon message="Create an active article template to record new sales." description="Add fabric stock and a fixed-length article template first." action={<Button size="small" onClick={() => navigate(ROUTES.inventory)}>Inventory</Button>} />}
    <Card className="surface-card sales-history-card" title={<CardTitle icon={<HistoryOutlined />} title="Sales history" subtitle="Completed and cancelled orders" />}>
      <div className="sales-filters">
        <Segmented className="period-segmented" options={['Today', 'All', 'Custom']} value={period} onChange={value => { if (value === 'Today' || value === 'All' || value === 'Custom') setPeriod(value); }} block />
        {period === 'Custom' && <div className="date-range-panel">
          <label className="field-group"><span className="field-label">From</span><Input type="date" aria-label="From date" value={from} onChange={event => setFrom(event.target.value)} /></label>
          <label className="field-group"><span className="field-label">To</span><Input type="date" aria-label="To date" value={to} onChange={event => setTo(event.target.value)} /></label>
          <Button className="date-clear-button" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>
        </div>}
      </div>
      {invalidRange ? <Alert className="sales-alert" type="error" showIcon message="From date must be before or equal to To date." />
        : <div className="summary-strip" aria-label="Sales summary">
          <div className="summary-metric"><span>Sales</span><strong>{summary.count}</strong></div>
          <div className="summary-metric"><span>Pieces sold</span><strong>{summary.pieceCount}</strong></div>
          <div className="summary-metric is-primary"><span>Revenue</span><strong>{formatMoney(summary.revenueMinor)}</strong></div>
        </div>}
      <List className="sales-list" split={false} rowKey={row => row.sale.id} dataSource={rows}
        pagination={rows.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false}
        locale={{ emptyText: <EmptyState icon={<ShoppingOutlined />} title="No sales in this period" description="Completed and cancelled orders will appear here once recorded." /> }}
        renderItem={row => {
          const completed = row.revision.status === 'COMPLETED';
          return <List.Item key={row.sale.id} className="sale-list-item">
            <article className={`sale-card${completed ? '' : ' is-cancelled'}`}>
              <div className="sale-card-head">
                <div className="sale-amount-group">
                  <strong className="sale-amount">{formatMoney(netAmount(row.revision), row.revision.currency)}</strong>
                  <Tag bordered={false} className={`status-tag ${completed ? 'is-completed' : 'is-cancelled'}`}>{completed ? 'Completed' : 'Cancelled'}</Tag>
                </div>
                <Dropdown trigger={['click']} menu={{ items: [
                  { key: 'history', label: 'Revision history', onClick: () => setHistoryId(row.sale.id) },
                  ...(completed ? [{ key: 'cancel', label: 'Cancel sale', danger: true, onClick: () => cancel(row) }] : []),
                ] }}><Button className="icon-button" aria-label="More sale actions" icon={<MoreOutlined />} /></Dropdown>
              </div>
              <p className="sale-meta-row"><span>{formatDate(row.sale.soldAt)}</span><span aria-hidden="true">·</span><span>Order {row.sale.id.slice(0, 8)}</span><span aria-hidden="true">·</span><span>Revision {row.revision.revisionNumber}</span><span aria-hidden="true">·</span><span>{pieces(row.items)} pieces</span></p>
              <p className="sale-discount">Discount {formatMoney(row.revision.discountAmountMinor)}</p>
              {row.items.length > 0 && <ul className="sale-items-list">{row.items.map(item => <li key={item.id}>{item.articleNameSnapshot} × {item.quantity} · {formatLength(item.lengthUmSnapshot, unit)} / piece</li>)}</ul>}
              {!completed && <p className="sale-cancelled-note">Fabric consumption restored. History is kept for reference.</p>}
              {completed && <div className="sale-card-actions"><Button className="btn-soft" icon={<EditOutlined aria-hidden="true" />} onClick={() => setEditing(row)}>Edit</Button></div>}
            </article>
          </List.Item>;
        }} />
    </Card>
    {(editing || (creating && available)) && <SaleEditor key={editing?.revision.id ?? 'new'} existing={editing} templates={inventory.templates} stock={inventory.rows} unit={unit} onClose={closeEditor} onSaved={result => { closeEditor(); void message.success('Sale saved on this device.'); if (result.negativeStockIds.length) void message.warning('Some recorded stock balances are negative.'); }} />}
    <Modal open={!!historyId} title="Sale revision history" rootClassName="app-sheet" className="history-modal" width={560} centered
      footer={<Button onClick={() => setHistoryId(undefined)}>Close</Button>} onCancel={() => setHistoryId(undefined)}>
      <p className="sheet-subtitle">Every saved change to this order, newest first.</p>
      <ol className="revision-list">{history.map(rev => <li key={rev.id} className="revision-item">
        <div className="revision-head"><strong>Revision {rev.revisionNumber}</strong><Tag bordered={false} className={`status-tag ${rev.status === 'COMPLETED' ? 'is-completed' : 'is-cancelled'}`}>{rev.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</Tag></div>
        <span className="revision-meta">{formatMoney(netAmount(rev))} · {formatDate(rev.createdAt)}</span>
        {sales.items.filter(item => item.revisionId === rev.id).map(item => <span key={item.id} className="revision-line">{item.articleNameSnapshot} × {item.quantity} · {formatLength(item.lengthUmSnapshot, unit)} / piece</span>)}
      </li>)}</ol>
    </Modal>
  </div>;
}
