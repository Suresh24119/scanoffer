import { useQuery } from '@tanstack/react-query';

import { getDashboard } from '@/services/api/dashboard';
import { DashboardPayload } from '@/features/home/types';

// ----------------------------------------------------
// 1. Query Key Factory
// ----------------------------------------------------
export const dashboardKeys = {
  all: ['dashboard'] as const,
  overview: () => [...dashboardKeys.all, 'overview'] as const,
};

// ----------------------------------------------------
// 2. Fetch Dashboard Query Hook
// ----------------------------------------------------
export function useDashboard(options?: { enabled?: boolean }) {
  return useQuery<DashboardPayload>({
    queryKey: dashboardKeys.overview(),
    queryFn: () => getDashboard(),
    enabled: options?.enabled ?? true,
  });
}
