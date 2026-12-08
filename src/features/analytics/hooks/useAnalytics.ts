import { useQuery } from '@tanstack/react-query';

import {
  getAnalyticsOverview,
  getQrAnalyticsReport,
} from '@/features/analytics/services/analyticsApi';
import type { AnalyticsOverviewResponse, AnalyticsPeriod } from '@/types/analytics';
import type { QrAnalyticsResponse } from '@/types/qr';

export const analyticsKeys = {
  all: ['analytics'] as const,
  overview: (period: AnalyticsPeriod, qrId?: string) =>
    [...analyticsKeys.all, 'overview', period, qrId || 'all'] as const,
  qr: (qrId: string) => [...analyticsKeys.all, 'qr', qrId] as const,
};

export function useAnalyticsOverview(
  period: AnalyticsPeriod = '7_days',
  options?: { enabled?: boolean; qrId?: string }
) {
  return useQuery<AnalyticsOverviewResponse>({
    queryKey: analyticsKeys.overview(period, options?.qrId),
    queryFn: () => getAnalyticsOverview(period, options?.qrId),
    enabled: options?.enabled ?? true,
  });
}

export function useQrAnalyticsReport(qrId: string) {
  return useQuery<QrAnalyticsResponse>({
    queryKey: analyticsKeys.qr(qrId),
    queryFn: () => getQrAnalyticsReport(qrId),
    enabled: Boolean(qrId),
  });
}
