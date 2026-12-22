import { Avatar, Button, Card } from 'antd';
import { AppstoreOutlined, ArrowLeftOutlined, DatabaseOutlined, InfoCircleOutlined, SettingOutlined, ShopOutlined, UserOutlined } from '@ant-design/icons';
import { useLiveQuery } from 'dexie-react-hooks';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { BackupPanel } from '../backup/BackupPanel';
import { DashboardSettings } from '../dashboard/components/DashboardSettings';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { AccountActions } from '../../infrastructure/auth/AccountActions';
import { db } from '../../infrastructure/database/database';
import { ProfileOption } from './components/ProfileOption';
import { ProfileSettingsForm } from './components/ProfileSettingsForm';
import { InstallAppOption } from './components/InstallAppOption';
import { version } from '../../../package.json';
import './profile.css';

const SECTIONS = {
  business: { title: 'Business details', description: 'Manage your business name and currency.' },
  display: { title: 'Display and units', description: 'Choose your appearance and fabric length unit.' },
  dashboard: { title: 'Dashboard cards', description: 'Choose what appears on your dashboard.' },
  backup: { title: 'Backup and restore', description: 'Download or restore a copy of your records.' },
  account: { title: 'Account and sync', description: 'Manage your signed-in account and saved records.' },
  about: { title: 'About Fabric Ledger', description: 'App information and installation help.' },
  setup: { title: 'Set up your business', description: 'Enter your details before recording sales.' },
} as const;
type Section = keyof typeof SECTIONS;
function isSection(value: string | null): value is Section {
  return value !== null && Object.prototype.hasOwnProperty.call(SECTIONS, value);
}
function ProfileGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section className="profile-category"><h2>{title}</h2><Card className="surface-card profile-options-card">{children}</Card></section>;
}

export function PreferencesPage() {
  const existing = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const state = useLiveQuery(() => db.syncState.get('local'), []);
  const params = new URLSearchParams(location.search);
  const requested = params.get('section');
  const section: Section | undefined = location.hash === '#backup' ? 'backup'
    : params.get('setup') === '1' ? 'setup'
    : isSection(requested) ? requested : undefined;
  const business = existing?.businessName ?? 'Your business';
  const initials = business.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('');
  const pending = state ? Math.max(0, state.queued - state.acknowledged) : undefined;
  const syncDescription = pending === undefined ? 'Sign-in and cloud backup' : pending === 0 ? 'No pending changes' : `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to sync`;
  function open(target: Section) { navigate(`${ROUTES.preferences}?section=${target}`); }

  if (section) {
    const info = SECTIONS[section];
    return <div className="page-stack profile-page profile-detail-page">
      <Button type="text" className="profile-back" icon={<ArrowLeftOutlined />} onClick={() => navigate(ROUTES.preferences)}>Profile</Button>
      <PageHeading title={info.title} description={info.description} />
      {section === 'business' || section === 'display' || section === 'setup' ? <ProfileSettingsForm key={section} mode={section} />
        : section === 'dashboard' ? <Card className="surface-card profile-detail-card"><DashboardSettings /></Card>
        : section === 'backup' ? <div id="backup" className="backup-anchor"><BackupPanel /></div>
        : section === 'account' ? <Card className="surface-card profile-detail-card"><h2 className="profile-account-title">Signed-in account</h2><p className="field-hint">{syncDescription}. Sign-out synchronizes pending changes, then clears this device’s account data.</p><AccountActions /></Card>
        : <Card className="surface-card profile-detail-card"><div className="about-version"><span>App version</span><strong>{version}</strong></div><p>Fabric Ledger keeps your records on this device and syncs pending changes when internet is available.</p><InstallAppOption /></Card>}
    </div>;
  }

  return <div className="page-stack profile-page profile-overview">
    <PageHeading title="Profile" description="Your account, business and app settings." />
    <Card className="surface-card profile-identity-card">
      <div className="profile-identity">
        <Avatar size={56}>{initials}</Avatar>
        <div className="profile-identity-copy"><strong>{business}</strong><span className="field-hint">{state?.email ?? 'Business profile'}</span></div>
        {!existing && <Button type="primary" onClick={() => open('setup')}>Set up business</Button>}
      </div>
    </Card>
    <div className="profile-categories">
      <ProfileGroup title="Business">
        <ProfileOption icon={<ShopOutlined />} title="Business details" description={existing?.businessName ?? 'Enter your business name'} onClick={() => open(existing ? 'business' : 'setup')} />
      </ProfileGroup>
      <ProfileGroup title="Preferences">
        <ProfileOption icon={<SettingOutlined />} title="Display and units" description={existing ? `${existing.measurementUnit === 'YARD' ? 'Yards' : 'Meters'} · ${existing.theme === 'SYSTEM' ? 'System' : existing.theme === 'DARK' ? 'Dark' : 'Light'} appearance` : 'Appearance and fabric length unit'} onClick={() => open(existing ? 'display' : 'setup')} />
        <ProfileOption icon={<AppstoreOutlined />} title="Dashboard cards" description="Choose the information you see" onClick={() => open('dashboard')} />
      </ProfileGroup>
      <ProfileGroup title="Account and data">
        <ProfileOption icon={<UserOutlined />} title="Account and sync" description={syncDescription} onClick={() => open('account')} />
        <ProfileOption icon={<DatabaseOutlined />} title="Backup and restore" description="Keep a separate copy of your records" onClick={() => open('backup')} />
      </ProfileGroup>
      <ProfileGroup title="App">
        <InstallAppOption />
        <ProfileOption icon={<InfoCircleOutlined />} title="About Fabric Ledger" description={`Version ${version}`} onClick={() => open('about')} />
      </ProfileGroup>
    </div>
  </div>;
}
