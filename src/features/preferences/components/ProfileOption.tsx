import { Button } from 'antd';
import { RightOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';

export function ProfileOption({ icon, title, description, onClick, disabled = false }: {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return <Button type="text" block className="profile-option" onClick={onClick} disabled={disabled}>
    <span className="profile-option-icon" aria-hidden="true">{icon}</span>
    <span className="profile-option-copy">
      <span className="profile-option-title">{title}</span>
      <span className="profile-option-description">{description}</span>
    </span>
    <RightOutlined className="profile-option-chevron" aria-hidden="true" />
  </Button>;
}
