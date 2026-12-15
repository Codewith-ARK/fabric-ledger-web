import type { ReactNode } from 'react';
import { Typography } from 'antd';

export function EmptyState({ icon, title, description, compact = false }: { icon: ReactNode; title: string; description: string; compact?: boolean }) {
  return <div className={`empty-state${compact ? ' is-compact' : ''}`}>
    <span className="empty-state-icon" aria-hidden="true">{icon}</span>
    <Typography.Text strong className="empty-state-title">{title}</Typography.Text>
    <Typography.Text className="empty-state-copy">{description}</Typography.Text>
  </div>;
}
