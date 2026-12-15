import { DashboardOutlined, InboxOutlined, ShoppingOutlined, SettingOutlined } from '@ant-design/icons';
export const ROUTES = { dashboard: '/', inventory: '/inventory', sales: '/sales', preferences: '/preferences' } as const;
export const NAVIGATION = [
  { key: ROUTES.dashboard, label: 'Dashboard', icon: <DashboardOutlined aria-hidden="true" /> },
  { key: ROUTES.inventory, label: 'Inventory', icon: <InboxOutlined aria-hidden="true" /> },
  { key: ROUTES.sales, label: 'Sales', icon: <ShoppingOutlined aria-hidden="true" /> },
  { key: ROUTES.preferences, label: 'Preferences', icon: <SettingOutlined aria-hidden="true" /> },
];
export function activeNavigation(path: string) {
  return NAVIGATION.find(item => item.key !== '/' && (path === item.key || path.startsWith(item.key + '/')))?.key ?? '/';
}
