import { Card, Empty, Space } from 'antd';
import { PageHeading } from '../../shared/PageHeading';
export function InventoryPage() { return <Space direction="vertical" size="large" className="full-width"><PageHeading title="Inventory" description="Physical fabric stock and reusable article templates."/><Card><Empty description="Stock and template management are planned for v0.2."/></Card></Space>; }
