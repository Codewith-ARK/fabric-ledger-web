import { Layout, Menu, Button } from 'antd';
import { SafetyCertificateOutlined } from '@ant-design/icons';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME } from '../core/constants';
import { version } from '../../package.json';
import { NAVIGATION, activeNavigation } from './navigation';
import { usePreferences } from './preferencesContext';
import { QuickSaleButton } from '../shared/QuickSaleButton';
import { AccountActions } from '../infrastructure/auth/AccountActions';

export function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const active = activeNavigation(location.pathname);
  const activeItem = NAVIGATION.find(item => item.key === active) ?? NAVIGATION[0]!;
  const preferences = usePreferences();
  const [offlineBanner, setOfflineBanner] = useState(!navigator.onLine);
  const businessName = preferences?.businessName ?? APP_NAME;
  useEffect(() => {
    const change = () => setOfflineBanner(!navigator.onLine);
    window.addEventListener('online', change); window.addEventListener('offline', change);
    return () => { window.removeEventListener('online', change); window.removeEventListener('offline', change); };
  }, []);
  useEffect(() => { document.title = `${activeItem.label} · ${businessName}`; }, [activeItem.label, businessName]);
  const navButton = (item: typeof NAVIGATION[number]) => <Button key={item.key} type="text"
    aria-current={active === item.key ? 'page' : undefined}
    onClick={() => navigate(item.key)}
    className={`mobile-nav-button${active === item.key ? ' is-active' : ''}`}>
    <span className="mobile-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
  </Button>;
  return <Layout className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Layout.Sider className="desktop-sidebar" width={248} theme="light">
      <div className="brand">
        <span className="brand-mark"><img src="/icons/icon.svg" alt="" width={40} height={40}/></span>
        <span className="brand-copy"><span className="brand-name">{APP_NAME}</span><span className="brand-sub">{preferences ? businessName : 'Local fabric ledger'}</span></span>
      </div>
      <div className="sidebar-cta-space" aria-hidden="true" />
      <Menu mode="inline" selectedKeys={[active]} items={NAVIGATION} onClick={({ key }) => navigate(key)} className="sidebar-menu" />
      <div className="sidebar-footer">
        <span className="sidebar-local"><SafetyCertificateOutlined aria-hidden="true" /><span>Local-first · stored on this device</span></span>
        <span className="sidebar-version">v{version}</span>
      </div>
    </Layout.Sider>
    <Layout className="app-main">
      <Layout.Header className="topbar">
        <div className="topbar-brand">
          <img className="topbar-mark" src="/icons/icon.svg" alt="" width={30} height={30}/>
          <span className="topbar-copy"><span className="topbar-business">{businessName}</span><span className="topbar-context">{preferences ? activeItem.label : 'Set up your business'}</span></span>
        </div>
        <div className="topbar-title">{activeItem.label}</div>
        <AccountActions compact />
        {offlineBanner && <div className="offline-banner" role="status">You're offline. Records are saved on this device.<Button type="text" aria-label="Dismiss offline notice" onClick={() => setOfflineBanner(false)}>×</Button></div>}
      </Layout.Header>
      <Layout.Content id="main-content" tabIndex={-1} className="page-content">{children}</Layout.Content>
    </Layout>
    <QuickSaleButton />
    <nav className="mobile-nav" aria-label="Main navigation">
      {NAVIGATION.slice(0, 2).map(navButton)}
      <span className="mobile-nav-gap" aria-hidden="true" />
      {NAVIGATION.slice(2).map(navButton)}
    </nav>
  </Layout>;
}
