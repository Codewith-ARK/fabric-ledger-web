import { Alert, Button, Card, Col, Row, Space, Statistic, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { PageHeading } from '../../shared/PageHeading';
import { ROUTES } from '../../app/navigation';
import { usePreferences } from '../../app/preferencesContext';
import { useInventory } from '../inventory/application/useInventory';

export function DashboardPage() {
  const navigate = useNavigate();
  const preferences = usePreferences();
  const inventory = useInventory();
  const ready = inventory?.status === 'ready';
  const negative = ready ? inventory.rows.filter(row => row.balanceUm < 0).length : 0;
  return <Space direction="vertical" size="large" className="full-width">
    <PageHeading title="Dashboard" description="Your daily fabric ledger." />
    {inventory?.status === 'error' && <Alert type="error" showIcon message="Inventory summary unavailable." />}
    <Row gutter={[16, 16]}>
      <Col xs={12} sm={8}><Card><Statistic title="Active stock" value={ready ? inventory.rows.filter(row => row.isActive).length : '—'} /></Card></Col>
      <Col xs={12} sm={8}><Card><Statistic title="Article templates" value={ready ? inventory.templates.filter(template => template.isActive).length : '—'} /></Card></Col>
      <Col xs={24} sm={8}><Card><Statistic title="Negative stock" value={ready ? negative : '—'} /></Card></Col>
    </Row>
    {negative > 0 && <Alert type="warning" showIcon message="Some recorded stock balances are negative." action={<Button size="small" onClick={() => navigate(ROUTES.inventory)}>View stock</Button>} />}
    <Card title="Getting started"><Space direction="vertical"><Typography.Text>{preferences ? 'Create fabric stock and article templates before recording sales.' : 'Set up your business and measurement preferences.'}</Typography.Text><Button type="primary" onClick={() => navigate(preferences ? ROUTES.inventory : ROUTES.preferences)}>{preferences ? 'Manage inventory' : 'Set up business'}</Button><Typography.Text type="secondary">Sales recording and revenue reports are planned for subsequent milestones.</Typography.Text></Space></Card>
  </Space>;
}
