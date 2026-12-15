import { Typography } from 'antd';

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <header className="page-heading">
    <Typography.Title level={1} className="page-heading-title">{title}</Typography.Title>
    <Typography.Paragraph className="page-heading-description">{description}</Typography.Paragraph>
  </header>;
}
