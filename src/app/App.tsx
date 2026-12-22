import { App as AntApp, Button, ConfigProvider, Result, Spin } from 'antd';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useState } from 'react';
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
import { SyncProblem } from '../infrastructure/sync/SyncProblem';
import { buildTheme } from './theme';
import { Onboarding } from '../features/onboarding/Onboarding';
import type { PreferencesInput } from '../features/preferences/domain';
import { useVisualViewport } from '../shared/useVisualViewport';

export function App() {
  useVisualViewport();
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
  const [setupTheme, setSetupTheme] = useState<PreferencesInput['theme']>('SYSTEM');
  const selectedTheme = preferences?.theme ?? setupTheme;
  const dark = selectedTheme === 'DARK' || (selectedTheme === 'SYSTEM' && systemDark);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1615' : '#F4F1EA');
  }, [dark]);
  return <ConfigProvider theme={buildTheme(dark)}><AntApp><PreferencesContext.Provider value={preferences}>
    {!query ? <div className="startup"><div className="startup-mark"><img src="/icons/icon.svg" alt="" width={44} height={44}/></div><Spin size="large"/><span>Opening your local ledger…</span></div>
      : query.error ? <Result status="error" title="Local database unavailable" subTitle="Check browser storage permissions. Data has not been reset." extra={<Button type="primary" onClick={() => window.location.reload()}>Retry</Button>} />
      : !preferences ? <Onboarding onThemeChange={setSetupTheme}/>
      : <Shell><PwaStatus/><SyncProblem/>

        <Routes><Route path={ROUTES.dashboard} element={<DashboardPage/>}/><Route path={ROUTES.inventory} element={<InventoryPage/>}/><Route path={ROUTES.sales} element={<SalesPage/>}/><Route path={ROUTES.preferences} element={<PreferencesPage/>}/><Route path="*" element={<Navigate to={ROUTES.dashboard} replace/>}/></Routes>
      </Shell>}
  </PreferencesContext.Provider></AntApp></ConfigProvider>;
}
