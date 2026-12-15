import { Alert, Button, Card, Tag, Typography } from 'antd';
import { AppstoreOutlined, HistoryOutlined, InboxOutlined, RocketOutlined, SafetyCertificateOutlined, ShoppingOutlined, WarningOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { EmptyState } from '../../shared/EmptyState';
import { ROUTES } from '../../app/navigation';
import { usePreferences } from '../../app/preferencesContext';
import { useInventory } from '../inventory/application/useInventory';
import { useSales } from '../sales/application/useSales';
import { formatMoney } from '../../core/money';
import { formatLength } from '../../core/measurement';
import { netAmount, pieces } from '../sales/domain/rules';
import { businessDate, filterSales, summarizeSales } from './domain/reporting';
import { backupDue, readLastExport } from '../backup/reminder';
import { DEFAULT_TIMEZONE } from '../../core/constants';
const RECENT_LIMIT = 5;
export function DashboardPage() {
  const navigate = useNavigate(); const preferences = usePreferences(); const inventory = useInventory(); const sales = useSales();
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date().toISOString()), 60_000); return () => window.clearInterval(timer); }, []);
  const timezone = preferences?.timezone ?? DEFAULT_TIMEZONE;
  const today = businessDate(now, timezone);
  const summary = sales?.status === 'ready' ? summarizeSales(filterSales(sales.rows, today, today, timezone)) : undefined;
  const negative = inventory?.status === 'ready' ? inventory.rows.filter(row => row.balanceUm < 0) : [];
  const recent = sales?.status === 'ready' ? sales.rows.slice(0, RECENT_LIMIT) : [];
  const activeTemplates = inventory?.status === 'ready' ? inventory.templates.filter(row => row.isActive).length : undefined;
  const dateLabel = new Date(now).toLocaleDateString('en-PK', { timeZone: timezone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const formatDate = (value: string) => new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone });
  const showBackup = Boolean(preferences) && backupDue(readLastExport(), Date.parse(now));
  return <div className="page-stack">
    <PageHeading title="Dashboard" description="Your daily fabric ledger at a glance." />
    {(inventory?.status === 'error' || sales?.status === 'error') && <Alert type="error" showIcon message="Some business records could not be loaded." description="Your saved data has not been reset. Reload to try again." />}
    {!preferences && <div className="callout-banner is-accent">
      <span className="callout-icon" aria-hidden="true"><RocketOutlined /></span>
      <div className="callout-copy"><strong>Set up your fabric ledger</strong><span>Add your business name and preferred measurement unit before recording stock and sales.</span></div>
      <Button type="primary" onClick={() => navigate(ROUTES.preferences)}>Set up business</Button>
    </div>}
    <section className="today-panel" aria-label="Today's sales summary">
      <div className="today-panel-main">
        <span className="today-date">{dateLabel}</span>
        <span className="today-label">Today&apos;s revenue</span>
        <strong className="today-value">{summary ? formatMoney(summary.revenueMinor) : '—'}</strong>
      </div>
      <div className="today-panel-stats">
        <div className="today-stat"><span>Sales today</span><strong>{summary?.count ?? '—'}</strong></div>
        <div className="today-stat"><span>Pieces sold</span><strong>{summary?.pieceCount ?? '—'}</strong></div>
      </div>
      <span className="today-weave" aria-hidden="true" />
    </section>
    {preferences && inventory?.status === 'ready' && activeTemplates === 0 && <div className="callout-banner">
      <span className="callout-icon" aria-hidden="true"><InboxOutlined /></span>
      <div className="callout-copy"><strong>Add your first article template</strong><span>Create fabric stock and a fixed-length article before recording sales.</span></div>
      <Button onClick={() => navigate(ROUTES.inventory)}>Set up inventory</Button>
    </div>}
    {showBackup && <div className="callout-banner">
      <span className="callout-icon" aria-hidden="true"><SafetyCertificateOutlined /></span>
      <div className="callout-copy"><strong>Backup recommended</strong><span>Keep a separate copy of your local records in case browser storage is cleared.</span></div>
      <Button onClick={() => navigate(ROUTES.preferences)}>Backup</Button>
    </div>}
    <div className="dashboard-columns">
      <Card className="surface-card dashboard-primary" title={<CardTitle icon={<HistoryOutlined />} title="Recent sales" subtitle="Latest orders on this device" />}
        extra={<Button type="link" onClick={() => navigate(ROUTES.sales)}>All sales</Button>} loading={!sales}>
        {recent.length === 0 ? <EmptyState compact icon={<ShoppingOutlined />} title="No sales yet" description="Recorded orders will appear here." />
          : <ul className="recent-sales-list">{recent.map(row => {
            const completed = row.revision.status === 'COMPLETED';
            return <li key={row.sale.id} className="recent-sale-row">
              <span className={`recent-sale-icon${completed ? '' : ' is-cancelled'}`} aria-hidden="true">{completed ? <ShoppingOutlined /> : <HistoryOutlined />}</span>
              <div className="recent-sale-copy">
                <div className="recent-sale-top"><strong>{formatMoney(netAmount(row.revision))}</strong><Tag bordered={false} className={`status-tag ${completed ? 'is-completed' : 'is-cancelled'}`}>{completed ? 'Completed' : 'Cancelled'}</Tag></div>
                <span className="recent-sale-meta">{formatDate(row.sale.soldAt)} · {pieces(row.items)} {pieces(row.items) === 1 ? 'piece' : 'pieces'}</span>
              </div>
            </li>;
          })}</ul>}
      </Card>
      <div className="dashboard-secondary">
        {negative.length > 0 && preferences && <Card className="surface-card" title={<CardTitle tone="danger" icon={<WarningOutlined />} title="Stock discrepancies" subtitle="Balances below zero" />} extra={<Button type="link" onClick={() => navigate(ROUTES.inventory)}>Inventory</Button>}>
          <ul className="discrepancy-list">{negative.map(row => <li key={row.id}><span>{row.name}</span><strong>{formatLength(row.balanceUm, preferences.measurementUnit)}</strong></li>)}</ul>
        </Card>}
        <Card className="surface-card" title={<CardTitle icon={<AppstoreOutlined />} title="Inventory overview" subtitle="Active records" />} extra={<Button type="link" onClick={() => navigate(ROUTES.inventory)}>Manage</Button>}>
          <div className="overview-stats">
            <div className="overview-stat"><span>Stock items</span><strong>{inventory?.status === 'ready' ? inventory.rows.filter(row => row.isActive).length : '—'}</strong></div>
            <div className="overview-stat"><span>Templates</span><strong>{activeTemplates ?? '—'}</strong></div>
            <div className={`overview-stat${negative.length > 0 ? ' is-danger' : ''}`}><span>Negative stock</span><strong>{inventory?.status === 'ready' ? negative.length : '—'}</strong></div>
          </div>
          <Typography.Paragraph className="overview-note">Stock balances update automatically as sales and movements are recorded.</Typography.Paragraph>
        </Card>
      </div>
    </div>
  </div>;
}
