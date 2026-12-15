import { BackupPanel } from '../backup/BackupPanel';
import { useUpdateGuard } from '../../shared/useUpdateGuard';
import { Alert, App, Button, Card, Form, Input, Radio } from 'antd';
import { DownloadOutlined, MobileOutlined, SafetyCertificateOutlined, SettingOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { usePreferences } from '../../app/preferencesContext';
import { DEFAULT_CURRENCY } from '../../core/constants';
import { PageHeading } from '../../shared/PageHeading';
import { CardTitle } from '../../shared/CardTitle';
import { preferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { savePreferences, type PreferencesInput } from './domain';
import { version } from '../../../package.json';

export function PreferencesPage() {
  const existing = usePreferences(); const { message } = App.useApp(); const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false); useUpdateGuard(dirty || saving);
  const initialValues: PreferencesInput = existing ?? { businessName: '', measurementUnit: 'METER', theme: 'SYSTEM' };
  async function submit(values: PreferencesInput) {
    setSaving(true);
    try { await savePreferences(values, preferencesRepository); setDirty(false); void message.success('Preferences saved on this device.'); }
    catch { void message.error('Unable to save. Check input and browser storage permissions.'); }
    finally { setSaving(false); }
  }
  return <div className="page-stack">
    <PageHeading title="Preferences" description="Manage business details, appearance and local data protection." />
    <div className="prefs-grid">
      <div className="prefs-main">
        <Card className="surface-card" title={<CardTitle icon={<SettingOutlined />} title="Business and display" subtitle="Used on this device and in your records" />}>
          <Form<PreferencesInput> className="prefs-form" layout="vertical" initialValues={initialValues} onFinish={submit} onValuesChange={() => setDirty(true)} disabled={saving}>
            <Form.Item name="businessName" label="Business name" rules={[{ required: true, whitespace: true, max: 100 }]}><Input size="large" maxLength={100} autoComplete="organization" placeholder="e.g. Gulshan Fabrics" /></Form.Item>
            <Form.Item name="measurementUnit" label="Measurement unit" rules={[{ required: true }]} extra="Changes how lengths are displayed. Stored lengths, piece counts and prices do not change.">
              <Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'Meters', value: 'METER' }, { label: 'Yards', value: 'YARD' }]} />
            </Form.Item>
            <Form.Item name="theme" label="Appearance" rules={[{ required: true }]}>
              <Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'System', value: 'SYSTEM' }, { label: 'Light', value: 'LIGHT' }, { label: 'Dark', value: 'DARK' }]} />
            </Form.Item>
            <div className="readonly-row"><div><span className="field-label">Currency</span><span className="field-hint">All prices are recorded in Pakistani rupees.</span></div><span className="readonly-value">{DEFAULT_CURRENCY}</span></div>
            <div className="form-actions"><Button type="primary" size="large" htmlType="submit" loading={saving}>Save preferences</Button>{dirty && !saving && <span className="unsaved-hint" role="status">Unsaved changes</span>}</div>
          </Form>
        </Card>
        <BackupPanel />
      </div>
      <aside className="prefs-aside">
        <Card className="surface-card about-card" title={<CardTitle icon={<MobileOutlined />} title="Install and about" subtitle="Offline-ready local ledger" />}>
          <div className="about-version"><span>Version</span><strong>{version}</strong></div>
          <ul className="info-list">
            <li><span className="info-icon" aria-hidden="true"><DownloadOutlined /></span><div><strong>Install on your device</strong><span>Use your browser’s Install app or Add to Home Screen option. On iOS, use Safari’s Share menu.</span></div></li>
            <li><span className="info-icon" aria-hidden="true"><SafetyCertificateOutlined /></span><div><strong>Local-first storage</strong><span>Sales, inventory and backups stay on this device. No account or cloud sync is used.</span></div></li>
          </ul>
          <Alert type="warning" showIcon message="Not for live business records yet" description="Verify offline behavior and backups on your actual devices before using live business records." />
        </Card>
      </aside>
    </div>
  </div>;
}
