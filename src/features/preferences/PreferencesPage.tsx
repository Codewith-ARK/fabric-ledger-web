import { Alert, App, Avatar, Button, Card, Form, Input, Radio } from 'antd';
import { DownloadOutlined, EditOutlined, MobileOutlined, SafetyCertificateOutlined, SettingOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BackupPanel } from '../backup/BackupPanel';
import { DashboardSettings } from '../dashboard/components/DashboardSettings';
import { useUpdateGuard } from '../../shared/useUpdateGuard';
import { useUnsavedDraft } from '../../shared/useUnsavedDraft';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { DEFAULT_CURRENCY } from '../../core/constants';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { preferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { savePreferences, type PreferencesInput } from './domain';
import { version } from '../../../package.json';

import { AccountActions } from '../../infrastructure/auth/AccountActions';

export function PreferencesPage() {
  const existing = usePreferences(), location = useLocation(), navigate = useNavigate();
  const { message } = App.useApp();
  const [saving, setSaving] = useState(false), [dirty, setDirty] = useState(false);
  const setup = new URLSearchParams(location.search).get('setup') === '1';
  const [showPreferences, setShowPreferences] = useState(!existing || setup || location.hash === '#backup');
  const [form] = Form.useForm<PreferencesInput>();
  useUpdateGuard(dirty || saving);
  const guard = useUnsavedDraft(dirty, saving);
  useEffect(() => { if (setup || location.hash === '#backup' || !existing) setShowPreferences(true); }, [setup, location.hash, existing]);
  useEffect(() => { if (showPreferences && location.hash === '#backup') document.getElementById('backup')?.scrollIntoView({ block: 'start' }); }, [showPreferences, location.hash]);
  const initialValues: PreferencesInput = existing ?? { businessName: '', measurementUnit: 'METER', theme: 'SYSTEM' };
  async function submit(values: PreferencesInput) {
    if (saving) return; setSaving(true);
    try { await savePreferences(values, preferencesRepository); guard.release(); setDirty(false); void message.success('Preferences saved on this device.'); }
    catch { void message.error('Could not save. Check your details and device storage.'); }
    finally { setSaving(false); }
  }
  const business = existing?.businessName ?? 'Your business';
  return <div className="page-stack profile-page">
    <PageHeading title="Profile" description="Your business and app settings." />
    <Card className="surface-card"><div className="profile-identity"><Avatar size={56}>{business.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('')}</Avatar><div className="profile-identity-copy"><strong>{business}</strong><span className="field-hint">{existing ? 'Business profile · saved on this device' : 'Add your business name to get started.'}</span></div><Button icon={<EditOutlined />} onClick={() => { setShowPreferences(true); window.requestAnimationFrame(() => form.scrollToField('businessName', { focus: true })); }}>Edit</Button></div><AccountActions /></Card>
    <details className="profile-preferences" open={showPreferences} onToggle={e => setShowPreferences(e.currentTarget.open)}>
      <summary>Preferences</summary>
      <div className="prefs-grid">
        <div className="prefs-main">
          <Card className="surface-card" title={<CardTitle icon={<SettingOutlined />} title="Business settings" subtitle="Your name, units and appearance" />}>
            <Form<PreferencesInput> form={form} className="prefs-form" layout="vertical" initialValues={initialValues} onFinish={submit} onValuesChange={() => setDirty(true)} disabled={saving}>
              <Form.Item name="businessName" label="Business name" rules={[{ required: true, whitespace: true, max: 100 }]}><Input size="large" maxLength={100} autoComplete="organization" placeholder="e.g. Gulshan Fabrics" /></Form.Item>
              <Form.Item name="measurementUnit" label="Measurement unit" rules={[{ required: true }]} extra="Choose how fabric lengths are shown. Your saved sales and stock stay the same."><Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'Meters', value: 'METER' }, { label: 'Yards', value: 'YARD' }]} /></Form.Item>
              <Form.Item name="theme" label="Appearance" rules={[{ required: true }]}><Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'System', value: 'SYSTEM' }, { label: 'Light', value: 'LIGHT' }, { label: 'Dark', value: 'DARK' }]} /></Form.Item>
              <div className="readonly-row"><div><span className="field-label">Currency</span><span className="field-hint">Prices are in Pakistani rupees.</span></div><span className="readonly-value">{DEFAULT_CURRENCY}</span></div>
              <div className="form-actions"><Button type="primary" size="large" htmlType="submit" loading={saving}>Save preferences</Button>{dirty && !saving && <span className="unsaved-hint" role="status">Unsaved changes</span>}{existing && !dirty && setup && <Button type="link" onClick={() => navigate(ROUTES.inventory + '?tab=stock&setup=1')}>Continue to inventory</Button>}</div>
            </Form>
          </Card>
          <div id="backup" className="backup-anchor"><BackupPanel /></div>
        </div>
        <aside className="prefs-aside"><Card className="surface-card" title="Dashboard cards"><DashboardSettings /></Card><details className="advanced-preferences"><summary>About and installation</summary><Card className="surface-card about-card" title={<CardTitle icon={<MobileOutlined />} title="About this app" subtitle="Works without internet" />}><div className="about-version"><span>Version</span><strong>{version}</strong></div><ul className="info-list"><li><span className="info-icon"><DownloadOutlined /></span><div><strong>Install the app</strong><span>Use your browser’s Install app or Add to Home Screen option. On iPhone, use Safari’s Share menu.</span></div></li><li><span className="info-icon"><SafetyCertificateOutlined /></span><div><strong>Records on this device</strong><span>Records sync when connected. Keep a separate backup regularly.</span></div></li></ul><Alert type="warning" showIcon message="Test before using for real sales" description="Check offline use and backup recovery on your device." /></Card></details></aside>
      </div>
    </details>
  </div>;
}
