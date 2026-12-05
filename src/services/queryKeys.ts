import { QrFilters } from '@/features/qr/types';

export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
};

export const dashboardKeys = {
  all: ['dashboard'] as const,
  overview: () => [...dashboardKeys.all, 'overview'] as const,
};

export const qrKeys = {
  all: ['qr'] as const,
  lists: () => [...qrKeys.all, 'list'] as const,
  list: (filters?: QrFilters) => [...qrKeys.lists(), filters] as const,
  details: () => [...qrKeys.all, 'detail'] as const,
  detail: (id: string) => [...qrKeys.details(), id] as const,
};
