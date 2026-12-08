import { DashboardPayload } from '@/features/home/types';
import axios from '@/services/api/httpRequest';

/**
 * Fetch authenticated merchant dashboard metrics and recent QR summary
 */
export const getDashboard = (): Promise<DashboardPayload> => {
  return axios<DashboardPayload>({
    method: 'GET',
    url: '/dashboard',
  });
};

export const toggleDashboardTask = (id: string, isDone: boolean) => {
  return axios<{ success: boolean; isDone: boolean }>({
    method: 'PATCH',
    url: `/dashboard/tasks/${encodeURIComponent(id)}`,
    data: { isDone },
  });
};
