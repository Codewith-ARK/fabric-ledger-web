import { Alert, App, Button, Card, Input, List, Modal, Result, Segmented, Spin, Tag } from 'antd';
import { DownloadOutlined, HistoryOutlined, ShoppingOutlined, RightOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { EmptyState } from '../../shared/EmptyState';
import { formatMoney } from '../../core/money';
import { useInventory } from '../inventory/application/useInventory';
import { businessDate, filterSales, summarizeSales } from '../dashboard/domain/reporting';
import { useSales } from './application/useSales';
import { netAmount, type SaleView } from './domain/rules';
import { SaleEditor } from './components/SaleEditor';
import { SaleDetail } from './components/SaleDetail';
import { salesService } from '../../infrastructure/repositories/salesRepository';
import { salesCsv, saleLineLabel } from './domain/exports';
import { downloadText } from '../../shared/downloadText';
import { SaleShortcuts } from '../../shared/SaleShortcuts';
import { saleTime, useRelativeClock } from '../../shared/relativeTime';
import './sales-history.css';
export function SalesPage() {
  const preferences = usePreferences(), sales = useSales(), inventory = useInventory();
  const navigate = useNavigate(), location = useLocation(); const { message, modal } = App.useApp();
  const [editing, setEditing] = useState<SaleView>();
  const params = new URLSearchParams(location.search), creating = params.get('new') === '1', detailId = params.get('sale');
  const [period, setPeriod] = useState<'Today' | 'All' | 'Custom'>('All');
  const [historyId, setHistoryId] = useState<string>();
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const busy = useRef(false), now = useRelativeClock();
  if (!preferences) return <Result status="info" title="Set up your business" subTitle="Enter your business name before recording sales." extra={<Button type="primary" onClick={() => navigate(ROUTES.preferences + '?setup=1')}>Profile</Button>} />;
  if (!sales || !inventory) return <div className="page-loading"><Spin size="large" /><span>Loading sales…</span></div>;
  if (sales.status === 'error' || inventory.status === 'error') return <Result status="error" title="Unable to load sales" subTitle="Your records have not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>} />;
  const unit = preferences.measurementUnit, available = inventory.rows.some(row => row.isActive);
  const today = businessDate(new Date(now).toISOString(), preferences.timezone);
  const start = period === 'Today' ? today : period === 'Custom' ? from : '', end = period === 'Today' ? today : period === 'Custom' ? to : '';
  const invalidRange = !!start && !!end && start > end, rows = invalidRange ? [] : filterSales(sales.rows, start, end, preferences.timezone);
  const summary = summarizeSales(rows), detail = sales.rows.find(row => row.sale.id === detailId);
  const history = sales.revisions.filter(rev => rev.saleId === historyId).sort((a, b) => b.revisionNumber - a.revisionNumber);
  const formatDate = (value: string) => new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: preferences.timezone });
  function closeEditor() { setEditing(undefined); if (creating) navigate(ROUTES.sales, { replace: true }); }
  function closeDetail() { navigate(ROUTES.sales, { replace: true }); }
  function cancel(row: SaleView) { modal.confirm({ title: 'Cancel this sale?', content: 'The fabric will be returned to stock. The sale will stay in your history.', okText: 'Cancel sale', cancelText: 'Keep sale', okButtonProps: { danger: true }, async onOk() { if (busy.current) return; busy.current = true; try { await salesService.cancelSale({ saleId: row.sale.id, operationId: crypto.randomUUID(), expectedRevisionId: row.revision.id }); void message.success('Sale cancelled and stock restored.'); } catch (cause) { void message.error(cause instanceof Error ? cause.message : 'Unable to cancel sale.'); } finally { busy.current = false; } } }); }
  return <div className="page-stack sales-page"><PageHeading title="Sales" description="Record a sale or view past orders." />
    {!available && <Alert type="info" showIcon message="Add fabric before recording a sale." action={<Button size="small" onClick={() => navigate(ROUTES.inventory)}>Inventory</Button>} />}
    <SaleShortcuts />
    <Card className="surface-card sales-history-card" title={<CardTitle icon={<HistoryOutlined />} title="Past sales" subtitle="Select a sale to view its details." />}>
      <div className="ledger-history-toolbar">
        <Segmented<'Today' | 'All' | 'Custom'>
          className="ledger-history-period"
          aria-label="Sales period"
          options={['Today', 'All', 'Custom']}
          value={period}
          onChange={setPeriod}
          size="large"
          block
        />
        {period === 'Custom' && <div className="ledger-history-dates">
          <label className="ledger-history-date">
            <span className="field-label">From</span>
            <Input type="date" aria-label="From date" value={from} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="ledger-history-date">
            <span className="field-label">To</span>
            <Input type="date" aria-label="To date" value={to} onChange={e => setTo(e.target.value)} />
          </label>
          <Button className="ledger-history-clear" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>
        </div>}
        <Button
          className="ledger-history-export"
          icon={<DownloadOutlined />}
          disabled={invalidRange || !rows.length}
          onClick={() => downloadText('\uFEFF' + salesCsv(rows, unit), `fabric-sales-${today}.csv`, 'text/csv;charset=utf-8')}
        >Export CSV</Button>
      </div>
      {invalidRange ? <Alert className="sales-alert" type="error" showIcon message="From date must be before or equal to To date." /> :
        <div className="ledger-history-summary" aria-label="Sales summary">
          <div className="ledger-history-metric ledger-history-revenue"><span>Revenue</span><strong>{formatMoney(summary.revenueMinor)}</strong></div>
          <div className="ledger-history-metric"><span>Sales</span><strong>{summary.count}</strong></div>
          <div className="ledger-history-metric"><span>Pieces sold</span><strong>{summary.pieceCount}</strong></div>
        </div>}
      <List
        className="ledger-history-list"
        split={false}
        rowKey={row => row.sale.id}
        dataSource={rows}
        pagination={rows.length > 15 ? { pageSize: 15, size: 'small', showSizeChanger: false } : false}
        locale={{ emptyText: <EmptyState icon={<ShoppingOutlined />} title="No sales in this period" description="Your orders will appear here." /> }}
        renderItem={row => <List.Item key={row.sale.id} className="ledger-history-item">
          <button
            type="button"
            className="ledger-history-record"
            aria-label={'View sale ' + row.sale.id.slice(0, 8)}
            onClick={() => navigate(ROUTES.sales + '?sale=' + encodeURIComponent(row.sale.id))}
          >
            <span className="ledger-history-record-main">
              <strong>{formatMoney(netAmount(row.revision), row.revision.currency)}</strong>
              <time dateTime={row.sale.soldAt} title={formatDate(row.sale.soldAt)}>{saleTime(row.sale.soldAt, now, preferences.timezone)}</time>
              {row.revision.status === 'CANCELLED' && <span className="ledger-history-record-status">Cancelled</span>}
            </span>
            <RightOutlined aria-hidden="true" />
          </button>
        </List.Item>}
      />
    </Card>
    {detail && !editing && !creating && <SaleDetail key={detail.sale.id} row={detail} business={preferences.businessName} unit={unit} timezone={preferences.timezone} onClose={closeDetail} onEdit={() => { setEditing(detail); closeDetail(); }} onHistory={() => { setHistoryId(detail.sale.id); closeDetail(); }} onCancelSale={() => cancel(detail)} />}
    {detailId && !detail && <Alert type="info" message="Sale not found" action={<Button onClick={closeDetail}>Clear</Button>} />}
    {(editing || (creating && available)) && <SaleEditor key={editing?.revision.id ?? (params.get('template') ?? params.get('mode') ?? 'new')} recentSales={sales.rows} initialTemplate={params.get('template') ?? undefined} initialMode={params.get('mode') === 'fabric' ? 'Fabric' : undefined} existing={editing} templates={inventory.templates} stock={inventory.rows} unit={unit} onClose={closeEditor} onDiscardNavigation={() => setEditing(undefined)} onSaved={result => { closeEditor(); void message.success('Sale saved on this device.'); if (result.negativeStockIds.length) void message.warning('Some stock is now below zero.'); }} />}
    <Modal open={!!historyId} title="Sale history" rootClassName="app-sheet" className="history-modal" width={560} centered footer={<Button onClick={() => setHistoryId(undefined)}>Close</Button>} onCancel={() => setHistoryId(undefined)}><p className="sheet-subtitle">Changes to this sale, newest first.</p><ol className="revision-list">{history.map(rev => <li key={rev.id} className="revision-item"><div className="revision-head"><strong>Version {rev.revisionNumber}</strong><Tag bordered={false} className={`status-tag ${rev.status === 'COMPLETED' ? 'is-completed' : 'is-cancelled'}`}>{rev.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</Tag></div><span className="revision-meta">{formatMoney(netAmount(rev), rev.currency)} · {formatDate(rev.createdAt)}</span>{sales.items.filter(item => item.revisionId === rev.id).map(item => <span key={item.id} className="revision-line">{saleLineLabel(item, unit)}</span>)}</li>)}</ol></Modal>
  </div>;
}
