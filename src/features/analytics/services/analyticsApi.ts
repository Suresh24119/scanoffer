import axios from '@/services/api/httpRequest';
import type {
  AnalyticsOverviewResponse,
  AnalyticsPeriod,
  GenerateAnalyticsReportResponse,
} from '@/types/analytics';
import type { QrAnalyticsResponse } from '@/types/qr';

export const getAnalyticsOverview = (period: AnalyticsPeriod = '7_days',qrId?: string): Promise<AnalyticsOverviewResponse> => {
  return axios<AnalyticsOverviewResponse>({
    method: 'GET',
    url: '/analytics/overview',
    params: { period, ...(qrId ? { qr_id: qrId } : {}) },
  });
};

export const generateAnalyticsReport = (): Promise<GenerateAnalyticsReportResponse> => {
  return axios<GenerateAnalyticsReportResponse>({
    method: 'POST',
    url: '/analytics/reports',
    data: { format: 'csv' },
  });
};

export const getQrAnalyticsReport = (qrId: string): Promise<QrAnalyticsResponse> => {
  return axios<QrAnalyticsResponse>({
    method: 'GET',
    url: `/analytics/qr/${encodeURIComponent(qrId)}`,
  });
};
