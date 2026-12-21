import { Button, Radio, Switch } from 'antd';
import { DASHBOARD_CARDS, type DashboardCard } from '../domain/dashboardPreferences';
import { useDashboardPreferences } from '../application/useDashboardPreferences';
const GROUPS: { title: string; ids: DashboardCard[] ;}[] = [
  { title: 'Sales and shortcuts', ids: ['summary', 'quickSale'] },
  { title: 'Business activity', ids: ['trend', 'recent', 'inventory'] },
  { title: 'Reminders', ids: ['stockWarning', 'backup'] },
];
export function DashboardSettings() {
  const { settings, update, reset } = useDashboardPreferences();
  return <div className="dashboard-settings">
    <p className="field-hint">Choose what to show on your dashboard. Changes save automatically on this device.</p>
    {GROUPS.map(group => <section className="dashboard-settings-group" key={group.title}><h3>{group.title}</h3>{group.ids.map(id => { const card = DASHBOARD_CARDS.find(c => c.id === id)!; return <div className="dashboard-setting-row" key={id}><span>{card.label}</span><Switch aria-label={'Show ' + card.label} checked={settings.visible[id]} onChange={checked => update({ ...settings, visible: { ...settings.visible, [id]: checked } })} /></div>; })}</section>)}
    <div className="dashboard-order"><strong>Show first</strong><Radio.Group value={settings.first} onChange={event => update({ ...settings, first: event.target.value === 'quickSale' ? 'quickSale' : 'summary' })} options={[{ label: 'Sales summary', value: 'summary' }, { label: 'Quick sales', value: 'quickSale' }]} /></div>
    <Button onClick={reset}>Reset to default</Button>
  </div>;
}
