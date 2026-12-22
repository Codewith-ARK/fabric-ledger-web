import type { DashboardPreferences } from '../../features/dashboard/domain/dashboardPreferences';
export interface SyncState {
  id: 'local'; ownerId: string; email: string; deviceId: string;
  initialized: boolean; unlocked: boolean; queued: number; acknowledged: number;
  dashboard: DashboardPreferences;
  // Prevent writes from any tab while an explicit sign-out is in progress.
  closing?: boolean;
}
