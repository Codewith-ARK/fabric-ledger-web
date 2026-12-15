import { Button, Card, Col, Row, Space, Statistic, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { PageHeading } from '../../shared/PageHeading';
import { ROUTES } from '../../app/navigation';
import { usePreferences } from '../../app/preferencesContext';
export function DashboardPage() {
  const navigate = useNavigate(); const preferences = usePreferences();
  return <Space direction="vertical" size="large" className="full-width">
    <PageHeading title="Dashboard" description="Your daily fabric ledger."/>
    <Row gutter={[16,16]}>{['Today’s revenue','Sales today','Pieces sold'].map(label => <Col key={label} xs={24} sm={8}><Card><Statistic title={label} value="—"/></Card></Col>)}</Row>
    <Card title="Getting started"><Space direction="vertical"><Typography.Text>{preferences ? 'Business settings saved on this device.' : 'Set up your business and measurement preferences.'}</Typography.Text><Button type="primary" onClick={() => navigate(ROUTES.preferences)}>{preferences ? 'View preferences' : 'Set up business'}</Button><Typography.Text type="secondary">Inventory and sales are planned for the next milestones. No sample transactions are created.</Typography.Text></Space></Card>
  </Space>;
}
