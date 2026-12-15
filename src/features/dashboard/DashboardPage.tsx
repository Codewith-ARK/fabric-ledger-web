import { Alert, Button, Card, Col, List, Row, Space, Statistic, Tag, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { PageHeading } from '../../shared/PageHeading';
import { ROUTES } from '../../app/navigation';
import { usePreferences } from '../../app/preferencesContext';
import { useInventory } from '../inventory/application/useInventory';
import { useSales } from '../sales/application/useSales';
import { formatMoney } from '../../core/money';
import { formatLength } from '../../core/measurement';
import { netAmount } from '../sales/domain/rules';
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
  return <Space direction="vertical" size="large" className="full-width">
    <PageHeading title="Dashboard" description={'Your daily fabric ledger · ' + today} />
    <Button type="primary" onClick={() => navigate(preferences ? ROUTES.sales + '?new=1' : ROUTES.preferences)}>{preferences ? 'Record a sale' : 'Set up business'}</Button>
    {(inventory?.status === 'error' || sales?.status === 'error') && <Alert type="error" showIcon message="Some business records could not be loaded." />}
    {preferences && backupDue(readLastExport(), Date.parse(now)) && <Alert type="info" showIcon message="Backup recommended" description="Keep a separate copy of your local records." action={<Button size="small" onClick={() => navigate(ROUTES.preferences)}>Backup</Button>} />}
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={8}><Card><Statistic title="Today's revenue" value={summary ? formatMoney(summary.revenueMinor) : '—'} /></Card></Col>
      <Col xs={12} sm={8}><Card><Statistic title="Sales today" value={summary?.count ?? '—'} /></Card></Col>
      <Col xs={12} sm={8}><Card><Statistic title="Pieces sold" value={summary?.pieceCount ?? '—'} /></Card></Col>
      <Col xs={12} sm={8}><Card><Statistic title="Active stock" value={inventory?.status === 'ready' ? inventory.rows.filter(row => row.isActive).length : '—'} /></Card></Col>
      <Col xs={12} sm={8}><Card><Statistic title="Active templates" value={inventory?.status === 'ready' ? inventory.templates.filter(row => row.isActive).length : '—'} /></Card></Col>
      <Col xs={24} sm={8}><Card><Statistic title="Negative stock" value={inventory?.status === 'ready' ? negative.length : '—'} /></Card></Col>
    </Row>
    {negative.length > 0 && preferences && <Card title="Stock discrepancies" extra={<Button onClick={() => navigate(ROUTES.inventory)}>Inventory</Button>}><List rowKey="id" dataSource={negative} renderItem={row => <List.Item><Typography.Text>{row.name}</Typography.Text><Typography.Text type="danger">{formatLength(row.balanceUm, preferences.measurementUnit)}</Typography.Text></List.Item>} /></Card>}
    <Card title="Recent sales" extra={<Button onClick={() => navigate(ROUTES.sales)}>All sales</Button>} loading={!sales}><List rowKey={row => row.sale.id} dataSource={sales?.status === 'ready' ? sales.rows.slice(0, RECENT_LIMIT) : []} renderItem={row => <List.Item><Space direction="vertical" size={2}><Typography.Text>{new Date(row.sale.soldAt).toLocaleString('en-PK', { timeZone: timezone })}</Typography.Text><Tag>{row.revision.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</Tag></Space><Typography.Text strong>{formatMoney(netAmount(row.revision))}</Typography.Text></List.Item>} /></Card>
  </Space>;
}
