import { Alert, Button, Card, Modal, Segmented, Typography } from 'antd';
import { AppstoreOutlined, HistoryOutlined, SafetyCertificateOutlined, ShoppingOutlined, SettingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState, type ReactNode } from 'react';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { EmptyState } from '../../shared/EmptyState';
import { ROUTES } from '../../app/navigation';
import { usePreferences } from '../../app/preferencesContext';
import { useInventory } from '../inventory/application/useInventory';
import { useSales } from '../sales/application/useSales';
import { formatMoney } from '../../core/money';
import { formatLength } from '../../core/measurement';
import { netAmount } from '../sales/domain/rules';
import { DASHBOARD_PERIODS, periodReport, type DashboardPeriod } from './domain/periods';
import { backupDue, readLastExport } from '../backup/reminder';
import { DEFAULT_TIMEZONE } from '../../core/constants';
import { RevenueChart } from './components/RevenueChart';
import { DashboardSettings } from './components/DashboardSettings';
import { useDashboardPreferences } from './application/useDashboardPreferences';
import { SetupGuide } from '../../shared/SetupGuide';
import { SaleShortcuts } from '../../shared/SaleShortcuts';
import { saleTime, useRelativeClock } from '../../shared/relativeTime';
const RECENT_SALES_LIMIT = 5;
function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode ;}) {
  return <section className="dashboard-section" aria-label={title}>
    <div className="dashboard-section-header"><h2 className="dashboard-section-title">{title}</h2>{action}</div>
    <div className="dashboard-section-content">{children}</div>
  </section>;
}
export function DashboardPage() {
  const navigate = useNavigate(); const preferences = usePreferences(); const inventory = useInventory(); const sales = useSales();
  const { settings } = useDashboardPreferences();
  const [customizing, setCustomizing] = useState(false);
  const [period, setPeriod] = useState<DashboardPeriod>('Today');
  const now = useRelativeClock();
  const timezone = preferences?.timezone ?? DEFAULT_TIMEZONE;
  const report = sales?.status === 'ready' ? periodReport(sales.rows, new Date(now).toISOString(), timezone, period) : undefined;
  const summary = report?.summary;
  const negative = inventory?.status === 'ready' ? inventory.rows.filter(row => row.balanceUm < 0) : [];
  const recent = sales?.status === 'ready' ? sales.rows.slice(0, RECENT_SALES_LIMIT) : [];
  const activeTemplates = inventory?.status === 'ready' ? inventory.templates.filter(row => row.isActive).length : undefined;
  const dateLabel = new Date(now).toLocaleDateString('en-PK', { timeZone: timezone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const [lastExport, setLastExport] = useState(readLastExport);
  useEffect(() => { const refresh = () => setLastExport(readLastExport()); window.addEventListener('focus', refresh); window.addEventListener('storage', refresh); return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh); }; }, []);
  const showBackup = Boolean(preferences) && backupDue(lastExport, now);
  const visible = settings.visible;
  const chartVisible = visible.trend && !!report;
  const sideCount = Number(visible.recent) + Number(visible.inventory);
  const periodControl = <Segmented<DashboardPeriod> aria-label="Dashboard period" options={DASHBOARD_PERIODS} value={period} onChange={setPeriod} block />;
  const summaryBlock = visible.summary && <Section title="Sales summary" action={periodControl}><section className="today-panel" aria-label="Revenue and sales"><div className="today-panel-main"><span className="today-date">{dateLabel}</span><span className="today-label">{period === 'Today' ? 'Today’s revenue' : 'Revenue · last ' + period}</span><strong className="today-value">{summary ? formatMoney(summary.revenueMinor) : '—'}</strong></div><div className="today-panel-stats" data-count={report && report.fabricLengthUm > 0 && preferences ? 3 : 2}><div className="today-stat"><span>{period === 'Today' ? 'Sales today' : 'Sales'}</span><strong>{summary?.count ?? '—'}</strong></div><div className="today-stat"><span>Pieces sold</span><strong>{summary?.pieceCount ?? '—'}</strong></div>{report && report.fabricLengthUm > 0 && preferences && <div className="today-stat"><span>Fabric sold</span><strong>{formatLength(report.fabricLengthUm, preferences.measurementUnit)}</strong></div>}</div></section></Section>;
  const quickBlock = visible.quickSale && preferences && inventory?.status === 'ready' && <Section title="Quick actions"><SaleShortcuts /></Section>;
  return <div className="page-stack dashboard-page">
    <div className="dashboard-heading"><PageHeading title="Dashboard" description="See how your business is doing." /><Button type="text" className="dashboard-customize" aria-label="Customize dashboard" title="Customize dashboard" icon={<SettingOutlined />} onClick={() => setCustomizing(true)}/></div>
    {(inventory?.status === 'error' || sales?.status === 'error') && <Alert type="error" showIcon message="Some records could not be loaded." description="Your saved data is still on this device. Reload to try again." />}
    {inventory?.status === 'ready' && <SetupGuide configured={!!preferences} stockReady={inventory.rows.some(row => row.isActive)} />}
    {settings.first === 'quickSale' ? <>{quickBlock}{summaryBlock}</> : <>{summaryBlock}{quickBlock}</>}
    {(visible.trend || visible.recent || visible.inventory) && <Section title="Business activity" action={visible.trend && !visible.summary ? periodControl : undefined}>
      <div className="dashboard-activity-columns" data-columns={chartVisible && sideCount > 0 ? 'two' : 'one'}>
        {visible.trend && report && <div className="activity-chart"><RevenueChart points={report.trend} /></div>}
        {sideCount > 0 && <div className="activity-side" data-wide={!chartVisible && sideCount === 2}>
        {visible.recent && <Card className="surface-card dashboard-primary" title={<CardTitle icon={<HistoryOutlined />} title="Recent sales" subtitle="Your latest orders" />} extra={<Button type="link" onClick={() => navigate(ROUTES.sales)}>All sales</Button>} loading={!sales}>
          {recent.length === 0 ? <EmptyState compact icon={<ShoppingOutlined />} title="No sales yet" description="Your sales will appear here." /> : <ul className="recent-sales-list">{recent.map(row => <li key={row.sale.id}><button type="button" className="recent-sale-row record-link" aria-label={'View sale ' + row.sale.id.slice(0, 8)} onClick={() => navigate(ROUTES.sales + '?sale=' + encodeURIComponent(row.sale.id))}><span className="recent-sale-icon" aria-hidden="true"><ShoppingOutlined /></span><div className="recent-sale-copy"><div className="recent-sale-top"><strong>{formatMoney(netAmount(row.revision), row.revision.currency)}</strong>{row.revision.status === 'CANCELLED' && <span className="plain-status is-cancelled">Cancelled</span>}</div><time className="recent-sale-meta" dateTime={row.sale.soldAt}>{saleTime(row.sale.soldAt, now, timezone)}</time></div></button></li>)}</ul>}
        </Card>}
        {visible.inventory && <Card className="surface-card" title={<CardTitle icon={<AppstoreOutlined />} title="Stock overview" subtitle="Current fabric and articles" />} extra={<Button type="link" onClick={() => navigate(ROUTES.inventory)}>Manage</Button>}><div className="overview-stats"><div className="overview-stat"><span>Fabric types</span><strong>{inventory?.status === 'ready' ? inventory.rows.filter(r => r.isActive).length : '—'}</strong></div><div className="overview-stat"><span>Articles</span><strong>{activeTemplates ?? '—'}</strong></div><div className="overview-stat"><span>Negative stock</span><strong className={negative.length ? 'negative-balance' : ''}>{inventory?.status === 'ready' ? negative.length : '—'}</strong></div></div><Typography.Paragraph className="overview-note">Stock updates when you save a sale or add fabric.</Typography.Paragraph></Card>}
        </div>}
      </div>
    </Section>}
    {((visible.stockWarning && negative.length > 0 && preferences) || (visible.backup && showBackup)) && <Section title="Reminders">
      {visible.stockWarning && negative.length > 0 && preferences && <Card className="surface-card" title="Negative stock" extra={<Button type="link" onClick={() => navigate(ROUTES.inventory + '?status=negative')}>View stock</Button>}><ul className="discrepancy-list">{negative.map(row => <li key={row.id}><button type="button" className="record-link discrepancy-link" onClick={() => navigate(ROUTES.inventory + '?tab=stock&status=negative&stock=' + encodeURIComponent(row.id))}><span>{row.name}</span><strong>{formatLength(row.balanceUm, preferences.measurementUnit)}</strong></button></li>)}</ul></Card>}
      {visible.backup && showBackup && <div className="callout-banner"><span className="callout-icon" aria-hidden="true"><SafetyCertificateOutlined /></span><div className="callout-copy"><strong>Back up your records</strong><span>Save a copy so you can recover your data if this device is lost or cleared.</span></div><Button onClick={() => navigate(ROUTES.preferences + '#backup')}>Backup</Button></div>}
    </Section>}
    {!Object.values(visible).some(Boolean) && <Card className="surface-card"><EmptyState title="Your dashboard is hidden" description="Use the settings icon to show the cards you want." icon={<SettingOutlined />} /></Card>}
    <Modal open={customizing} title="Customize dashboard" rootClassName="app-sheet dashboard-settings-sheet" width={480} centered onCancel={() => setCustomizing(false)} footer={<Button type="primary" onClick={() => setCustomizing(false)}>Done</Button>}><DashboardSettings /></Modal>
  </div>;
}
