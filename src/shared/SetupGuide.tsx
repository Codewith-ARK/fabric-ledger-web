import { Button, Card } from 'antd';
import { ArrowRightOutlined, CheckCircleFilled, ShopOutlined, InboxOutlined, RocketOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../app/navigation';
import './setupGuide.css';

export function SetupGuide({ configured, stockReady }: { configured: boolean; stockReady: boolean }) {
  const navigate = useNavigate();
  const steps = [
    { label:'Business details', help:'Name and measurement unit', icon:<ShopOutlined/>, done:configured, path:ROUTES.preferences + '?setup=1', action:'Set up business' },
    { label:'Add your first fabric', help:'Get your inventory ready', icon:<InboxOutlined/>, done:stockReady, path:ROUTES.inventory + '?tab=stock&setup=1', action:'Add fabric' },
  ];
  const next = steps.find(step => !step.done);
  if (!next) return null;
  const completed = steps.filter(step => step.done).length;
  return <Card className="setup-welcome" aria-labelledby="setup-welcome-title">
    <div className="setup-welcome-top">
      <span className="setup-welcome-icon" aria-hidden="true"><RocketOutlined/></span>
      <span className="setup-welcome-count">{completed} of {steps.length} completed</span>
    </div>
    <div className="setup-welcome-copy">
      <h2 id="setup-welcome-title">Let's get you started.</h2>
      <p>Set up your business and add your first fabric to start recording sales.</p>
    </div>
    <div className="setup-welcome-progress" role="progressbar" aria-label="Business setup" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={completed}>
      {steps.map(step => <span key={step.label} data-complete={step.done} />)}
    </div>
    <ol className="setup-welcome-steps">
      {steps.map(step => <li key={step.label}>
        <span className="setup-welcome-step-icon" aria-hidden="true">{step.icon}</span>
        <div className="setup-welcome-step-copy"><strong>{step.label}</strong><span>{step.help}</span></div>
        <span className="setup-welcome-step-state" aria-label={step.done ? 'Completed' : 'Not completed'}>{step.done ? <CheckCircleFilled/> : <span className="setup-welcome-circle"/>}</span>
      </li>)}
    </ol>
    <Button className="setup-welcome-action" type="primary" block onClick={() => navigate(next.path)}>{next.action} <ArrowRightOutlined aria-hidden="true"/></Button>
  </Card>;
}
