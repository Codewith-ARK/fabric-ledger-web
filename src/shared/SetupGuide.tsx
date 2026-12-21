import { Button, Card } from 'antd';
import { CheckCircleOutlined, RocketOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../app/navigation';
import { CardTitle } from './CardTitle';
export function SetupGuide({ configured, stockReady }: { configured: boolean; stockReady: boolean; }) {
  const navigate = useNavigate();
  const steps = [
    { label: 'Business details', help: 'Business name and measurement unit.', done: configured, path: ROUTES.preferences + '?setup=1', action: 'Set up business' },
    { label: 'Fabric stock', help: 'Name your fabric and enter how much you have.', done: stockReady, path: ROUTES.inventory + '?tab=stock&setup=1', action: 'Set up stock' },
  ];
  const next = steps.find(s => !s.done);
  if (!next) return null;
  return <Card className="surface-card" title={<CardTitle icon={<RocketOutlined />} title="Get started" subtitle={`${steps.filter(s => s.done).length} of ${steps.length} steps complete`} />}>
    <ol className="setup-steps">{steps.map((step, i) => <li key={step.label}><span className="setup-step-icon" aria-hidden="true">{step.done ? <CheckCircleOutlined /> : i + 1}</span><div><strong>{step.label}</strong><span>{step.help}</span><span className="setup-step-status">{step.done ? 'Complete' : step === next ? 'Next' : 'Pending'}</span></div></li>)}</ol>
    <Button type="primary" onClick={() => navigate(next.path)}>{next.action}</Button>
  </Card>;
}
