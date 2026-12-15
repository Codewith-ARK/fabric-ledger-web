import { Alert, App as AntApp, Button, ConfigProvider, Result, Spin, theme } from 'antd';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { preferencesRepository } from '../infrastructure/repositories/preferencesRepository';
import { PreferencesContext } from './preferencesContext';
import { ROUTES } from './navigation';
import { Shell } from './Shell';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { SalesPage } from '../features/sales/SalesPage';
import { PreferencesPage } from '../features/preferences/PreferencesPage';
import { PwaStatus } from '../infrastructure/pwa/PwaStatus';
export function App() {
  const query = useLiveQuery(async () => {
    try { return { preferences: await preferencesRepository.get(), error: false }; }
    catch { return { preferences: undefined, error: true }; }
  }, []);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const change = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', change); return () => media.removeEventListener('change', change);
  }, []);
  const preferences = query?.preferences;
  const selectedTheme = preferences?.theme ?? 'SYSTEM';
  const dark = selectedTheme === 'DARK' || (selectedTheme === 'SYSTEM' && systemDark);
  return <ConfigProvider theme={{ algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm }}><AntApp><PreferencesContext.Provider value={preferences}>
    {!query ? <div className="startup"><Spin size="large"/></div> : query.error ? <Result status="error" title="Local database unavailable" subTitle="Check browser storage permissions. Data has not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>}/> : <Shell><PwaStatus/>
      {!preferences && <Alert className="page-notice" type="info" showIcon message="Set up your business in Preferences."/>}
      <Routes><Route path={ROUTES.dashboard} element={<DashboardPage/>}/><Route path={ROUTES.inventory} element={<InventoryPage/>}/><Route path={ROUTES.sales} element={<SalesPage/>}/><Route path={ROUTES.preferences} element={<PreferencesPage/>}/><Route path="*" element={<Navigate to={ROUTES.dashboard} replace/>}/></Routes>
    </Shell>}
  </PreferencesContext.Provider></AntApp></ConfigProvider>;
}
