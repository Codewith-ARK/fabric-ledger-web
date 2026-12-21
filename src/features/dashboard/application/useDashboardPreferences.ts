import { App } from 'antd';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../infrastructure/database/database';
import { queueCommand } from '../../../infrastructure/sync/queue';
import { defaultDashboardPreferences, type DashboardPreferences } from '../domain/dashboardPreferences';
export function useDashboardPreferences() {
  const state = useLiveQuery(() => db.syncState.get('local'), []);
  const { message } = App.useApp();
  function update(value: DashboardPreferences) {
    void queueCommand({ kind: 'dashboard.save', value }, async () => { await db.syncState.update('local', { dashboard: value }); }).catch(() => message.error('Could not save dashboard settings.'));
  }
  return { settings: state?.dashboard ?? defaultDashboardPreferences(), update, reset: () => update(defaultDashboardPreferences()) };
}
