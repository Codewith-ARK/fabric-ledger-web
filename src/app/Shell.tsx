import { Layout, Menu, Button, Tag, Typography, theme } from 'antd';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME } from '../core/constants';
import { version } from '../../package.json';
import { NAVIGATION, activeNavigation } from './navigation';
import { usePreferences } from './preferencesContext';
export function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const active = activeNavigation(useLocation().pathname);
  const preferences = usePreferences();
  const { token } = theme.useToken();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener('online', change); window.addEventListener('offline', change);
    return () => { window.removeEventListener('online', change); window.removeEventListener('offline', change); };
  }, []);
  return <Layout className="app-shell">
    <Layout.Sider className="desktop-sidebar" width={224} theme="light" style={{ background: token.colorBgContainer, borderInlineEnd: '1px solid ' + token.colorBorderSecondary }}>
      <div className="brand"><img src="/icons/icon.svg" alt="" width={32} height={32}/><Typography.Text strong>{APP_NAME}</Typography.Text></div>
      <Menu mode="inline" selectedKeys={[active]} items={NAVIGATION} onClick={({ key }) => navigate(key)} style={{ border: 0, background: 'transparent' }}/>
      <Typography.Text type="secondary" className="sidebar-version">v{version} · Local-first</Typography.Text>
    </Layout.Sider>
    <Layout style={{ minWidth: 0 }}>
      <Layout.Header className="topbar" style={{ background: token.colorBgContainer, borderBottom: '1px solid ' + token.colorBorderSecondary }}>
        <Typography.Text strong ellipsis>{preferences?.businessName ?? APP_NAME}</Typography.Text><Tag color={online ? 'green' : 'default'}>{online ? 'Online' : 'Offline'}</Tag>
      </Layout.Header>
      <Layout.Content className="page-content">{children}</Layout.Content>
    </Layout>
    <nav className="mobile-nav" aria-label="Main navigation" style={{ background: token.colorBgContainer, borderTop: '1px solid ' + token.colorBorderSecondary }}>
      {NAVIGATION.map(item => <Button key={item.key} type={active === item.key ? 'primary' : 'text'} aria-current={active === item.key ? 'page' : undefined} onClick={() => navigate(item.key)} className="mobile-nav-button">{item.icon}<span>{item.label}</span></Button>)}
    </nav>
  </Layout>;
}
