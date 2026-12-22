import { Alert, Button, Card, Form, Input, Radio, Switch } from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, CheckCircleFilled, DesktopOutlined, BulbOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_CURRENCY } from '../../core/constants';
import { ROUTES } from '../../app/navigation';
import { type PreferencesInput, savePreferences } from '../preferences/domain';
import { DASHBOARD_CARDS, defaultDashboardPreferences } from '../dashboard/domain/dashboardPreferences';
import { db } from '../../infrastructure/database/database';
import { queueCommands } from '../../infrastructure/sync/queue';
import { preferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { PwaStatus } from '../../infrastructure/pwa/PwaStatus';
import { signOutAccount } from '../../infrastructure/auth/logout';
import './onboarding.css';

const STEPS = ['Business', 'Appearance', 'Dashboard'] as const;
const THEMES = [
  { value:'SYSTEM', label:'System', icon:<DesktopOutlined/> },
  { value:'LIGHT', label:'Light', icon:<BulbOutlined/> },
  { value:'DARK', label:'Dark', icon:<span aria-hidden="true">☾</span> },
] as const;

export function Onboarding({ onThemeChange }: { onThemeChange: (theme: PreferencesInput['theme']) => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [business, setBusiness] = useState<Pick<PreferencesInput,'businessName'|'measurementUnit'>>({ businessName:'', measurementUnit:'METER' });
  const [theme, setTheme] = useState<PreferencesInput['theme']>('SYSTEM');
  const [dashboard, setDashboard] = useState(defaultDashboardPreferences);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  function chooseTheme(value: PreferencesInput['theme']) { setTheme(value); onThemeChange(value); }
  async function finish() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      // Save both existing command types atomically. The preferences record is
      // the completion marker, including after a cloud restore. No new schema.
      await savePreferences({ ...business, theme }, {
        get: preferencesRepository.get,
        save: value => queueCommands([
          { kind:'dashboard.save', value:dashboard },
          { kind:'preferences.save', value },
        ], async () => {
          if (await db.preferences.get(value.id)) throw Error('Business setup was already completed in another tab.');
          await db.syncState.update('local', { dashboard });
          await db.preferences.put(value);
        }),
      });
      navigate(ROUTES.dashboard, { replace:true });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save setup. Please retry.'); }
    finally { setBusy(false); }
  }
  async function signOut() {
    if (!online || busy) return;
    setBusy(true); setError('');
    try { await signOutAccount(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not sign out.'); }
    finally { setBusy(false); }
  }
  return <main className="onboarding-shell">
    <Card className="onboarding-card">
      <header className="onboarding-brand"><img src="/icons/icon.svg" width={40} height={40} alt=""/><strong>Fabric Ledger</strong><Button type="text" disabled={!online || busy} onClick={() => void signOut()}>Sign out</Button></header>
      <nav className="onboarding-steps" aria-label="Setup progress">
        {STEPS.map((label, index) => <div key={label} className="onboarding-step" data-complete={index < step} aria-current={index === step ? 'step' : undefined}><span className="onboarding-step-dot">{index < step ? <CheckCircleFilled/> : index + 1}</span><span>{label}</span></div>)}
      </nav>
      <div className="onboarding-content">
        <PwaStatus/>
        {error && <Alert type="error" showIcon message={error}/>}
        {step === 0 && <>
          <div className="onboarding-heading"><span className="field-hint">Step 1 of 3</span><h1>Set up your business</h1><p>Give your ledger a name and choose how you measure fabric.</p></div>
          <Form<Pick<PreferencesInput,'businessName'|'measurementUnit'>> layout="vertical" initialValues={business} onFinish={values => {setBusiness(values);setStep(1);}} disabled={busy}>
            <Form.Item name="businessName" label="Business name" rules={[{required:true,whitespace:true,max:100}]}><Input size="large" maxLength={100} autoComplete="organization" placeholder="e.g. Gulshan Fabrics"/></Form.Item>
            <Form.Item name="measurementUnit" label="Fabric length unit" rules={[{required:true}]}><Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{label:'Meters',value:'METER'},{label:'Yards',value:'YARD'}]}/></Form.Item>
            <div className="onboarding-currency"><span>Currency</span><strong>{DEFAULT_CURRENCY}</strong></div>
            <Button className="onboarding-primary" type="primary" size="large" block htmlType="submit">Continue <ArrowRightOutlined/></Button>
          </Form>
        </>}
        {step === 1 && <>
          <div className="onboarding-heading"><span className="field-hint">Step 2 of 3</span><h1>Make it yours</h1><p>Choose an appearance that feels comfortable. You can change it anytime.</p></div>
          <Radio.Group className="onboarding-themes" value={theme} onChange={event => chooseTheme(event.target.value as PreferencesInput['theme'])} disabled={busy}>
            {THEMES.map(option => <Radio key={option.value} value={option.value} className="onboarding-theme-option"><span className="onboarding-theme-icon">{option.icon}</span><strong>{option.label}</strong></Radio>)}
          </Radio.Group>
          <div className="onboarding-actions"><Button type="text" icon={<ArrowLeftOutlined/>} onClick={() => setStep(0)}>Back</Button><Button type="primary" size="large" onClick={() => setStep(2)}>Continue <ArrowRightOutlined/></Button></div>
        </>}
        {step === 2 && <>
          <div className="onboarding-heading"><span className="field-hint">Step 3 of 3</span><h1>Choose your dashboard</h1><p>Keep the information you need in view. Defaults are ready to use.</p></div>
          <div className="onboarding-card-options">
            {DASHBOARD_CARDS.map(card => <div className="dashboard-setting-row" key={card.id}><span>{card.label}</span><Switch aria-label={'Show '+card.label} checked={dashboard.visible[card.id]} disabled={busy} onChange={checked => setDashboard(old => ({...old,visible:{...old.visible,[card.id]:checked}}))}/></div>)}
          </div>
          <div className="onboarding-order"><strong>Show first</strong><Radio.Group disabled={busy} value={dashboard.first} onChange={event => setDashboard(old => ({...old,first:event.target.value === 'quickSale' ? 'quickSale' : 'summary'}))} options={[{label:'Sales summary',value:'summary'},{label:'Quick sales',value:'quickSale'}]}/></div>
          <div className="onboarding-actions"><Button type="text" icon={<ArrowLeftOutlined/>} disabled={busy} onClick={() => setStep(1)}>Back</Button><Button type="primary" size="large" loading={busy} onClick={() => void finish()}>Open dashboard <ArrowRightOutlined/></Button></div>
        </>}
      </div>
    </Card>
  </main>;
}
