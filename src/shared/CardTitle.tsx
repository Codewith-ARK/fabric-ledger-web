import type { ReactNode } from 'react';

export function CardTitle({ icon, title, subtitle, tone = 'default' }: { icon: ReactNode; title: string; subtitle?: string; tone?: 'default' | 'danger' | 'primary' }) {
  return <div className="card-title">
    <span className={`card-title-icon is-${tone}`} aria-hidden="true">{icon}</span>
    <span className="card-title-copy"><span className="card-title-text">{title}</span>{subtitle && <span className="card-title-sub">{subtitle}</span>}</span>
  </div>;
}
