import { Card, Empty, Space } from 'antd';
import { PageHeading } from '../../shared/PageHeading';
export function SalesPage() { return <Space direction="vertical" size="large" className="full-width"><PageHeading title="Sales" description="Record and reconcile fabric orders."/><Card><Empty description="Transactional sales and editing are planned for v0.3."/></Card></Space>; }
