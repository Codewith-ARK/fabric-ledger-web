import { Alert, App, Button, Card, Form, Input, Radio, Space, Typography } from 'antd';
import { useState } from 'react';
import { usePreferences } from '../../app/preferencesContext';
import { DEFAULT_CURRENCY } from '../../core/constants';
import { PageHeading } from '../../shared/PageHeading';
import { preferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { savePreferences, type PreferencesInput } from './domain';
import { version } from '../../../package.json';
export function PreferencesPage() {
  const existing = usePreferences(); const { message } = App.useApp(); const [saving, setSaving] = useState(false);
  const initialValues: PreferencesInput = existing ?? { businessName: '', measurementUnit: 'METER', theme: 'SYSTEM' };
  async function submit(values: PreferencesInput) {
    setSaving(true);
    try { await savePreferences(values, preferencesRepository); void message.success('Preferences saved on this device.'); }
    catch { void message.error('Unable to save. Check input and browser storage permissions.'); }
    finally { setSaving(false); }
  }
  return <Space direction="vertical" size="large" className="full-width">
    <PageHeading title="Preferences" description="Manage application-wide settings."/>
    <Card title="Business and display"><Form<PreferencesInput> layout="vertical" initialValues={initialValues} onFinish={submit} disabled={saving}>
      <Form.Item name="businessName" label="Business name" rules={[{ required: true, whitespace: true, max: 100 }]}><Input maxLength={100} autoComplete="organization"/></Form.Item>
      <Form.Item name="measurementUnit" label="Measurement unit" rules={[{ required: true }]} extra="Stored lengths, piece counts and prices do not change."><Radio.Group options={[{label:'Meters',value:'METER'},{label:'Yards',value:'YARD'}]}/></Form.Item>
      <Form.Item name="theme" label="Appearance" rules={[{ required: true }]}><Radio.Group options={[{label:'System',value:'SYSTEM'},{label:'Light',value:'LIGHT'},{label:'Dark',value:'DARK'}]}/></Form.Item>
      <Form.Item label="Currency"><Typography.Text>{DEFAULT_CURRENCY}</Typography.Text></Form.Item>
      <Button type="primary" htmlType="submit" loading={saving}>Save preferences</Button>
    </Form></Card>
    <Card title="Installation and data"><Space direction="vertical"><Typography.Text>Version {version} · Inventory and templates</Typography.Text><Typography.Text>Use your browser’s Install app or Add to Home Screen option. On iOS, use Safari’s Share menu.</Typography.Text><Alert type="warning" showIcon message="Not for live business records yet" description="Backup and restore must be implemented before production use."/></Space></Card>
  </Space>;
}
