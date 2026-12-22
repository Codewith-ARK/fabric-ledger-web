import { App, Button, Card, Form, Input, Radio } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferences } from '../../../app/preferencesContext';
import { ROUTES } from '../../../app/navigation';
import { DEFAULT_CURRENCY } from '../../../core/constants';
import { preferencesRepository } from '../../../infrastructure/repositories/preferencesRepository';
import { useUnsavedDraft } from '../../../shared/useUnsavedDraft';
import { useUpdateGuard } from '../../../shared/useUpdateGuard';
import { savePreferences, type PreferencesInput } from '../domain';

export type SettingsMode = 'business' | 'display' | 'setup';
const DEFAULTS: PreferencesInput = { businessName: '', measurementUnit: 'METER', theme: 'SYSTEM' };

export function ProfileSettingsForm({ mode }: { mode: SettingsMode }) {
  const existing = usePreferences();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [form] = Form.useForm<Partial<PreferencesInput>>();
  const [initialValues] = useState<PreferencesInput>(() => existing ?? DEFAULTS);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const setup = mode === 'setup' || !existing;
  const business = setup || mode === 'business';
  const display = setup || mode === 'display';
  useUpdateGuard(dirty || saving);
  const guard = useUnsavedDraft(dirty, saving, () => { setDirty(false); form.resetFields(); });

  async function submit(values: Partial<PreferencesInput>) {
    if (saving) return;
    setSaving(true);
    try {
      // Only change the fields shown in this category. Preserve all other settings.
      const current = await preferencesRepository.get();
      const updates: Partial<PreferencesInput> = {};
      if (business) updates.businessName = values.businessName;
      if (display) { updates.measurementUnit = values.measurementUnit; updates.theme = values.theme; }
      await savePreferences({ ...DEFAULTS, ...current, ...updates }, preferencesRepository);
      guard.release();
      setDirty(false);
      void message.success('Settings saved.');
    } catch {
      void message.error('Could not save. Check your details and device storage.');
    } finally {
      setSaving(false);
    }
  }

  return <Card className="surface-card profile-detail-card">
    <Form<Partial<PreferencesInput>> form={form} layout="vertical" className="prefs-form"
      initialValues={initialValues} onFinish={submit} onValuesChange={() => setDirty(true)} disabled={saving}>
      {business && <>
        <Form.Item name="businessName" label="Business name" rules={[{ required: true, whitespace: true, max: 100 }]}>
          <Input size="large" maxLength={100} autoComplete="organization" placeholder="e.g. Gulshan Fabrics" />
        </Form.Item>
        <div className="readonly-row profile-currency"><div><span className="field-label">Currency</span><span className="field-hint">Prices are in Pakistani rupees.</span></div><span className="readonly-value">{DEFAULT_CURRENCY}</span></div>
      </>}
      {display && <>
        <Form.Item name="measurementUnit" label="Fabric length unit" rules={[{ required: true }]} extra="This changes how lengths are shown, not your saved records.">
          <Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'Meters', value: 'METER' }, { label: 'Yards', value: 'YARD' }]} />
        </Form.Item>
        <Form.Item name="theme" label="Appearance" rules={[{ required: true }]}>
          <Radio.Group className="choice-group" optionType="button" buttonStyle="solid" options={[{ label: 'System', value: 'SYSTEM' }, { label: 'Light', value: 'LIGHT' }, { label: 'Dark', value: 'DARK' }]} />
        </Form.Item>
      </>}
      <div className="form-actions">
        <Button type="primary" size="large" htmlType="submit" loading={saving} disabled={!!existing && !dirty}>Save changes</Button>
        {dirty && !saving && <span className="unsaved-hint" role="status">Unsaved changes</span>}
        {existing && !dirty && mode === 'setup' && <Button onClick={() => navigate(ROUTES.inventory + '?tab=stock&setup=1')}>Continue to inventory</Button>}
      </div>
    </Form>
  </Card>;
}
