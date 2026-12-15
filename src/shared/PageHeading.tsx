import { Space, Typography } from 'antd';
export function PageHeading({ title, description }: { title: string; description: string }) {
  return <Space direction="vertical" size={4}><Typography.Title level={2} className="page-heading">{title}</Typography.Title><Typography.Text type="secondary">{description}</Typography.Text></Space>;
}
