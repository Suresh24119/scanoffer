import axios from '@/services/api/httpRequest';
import { QrAnalyticsResponse } from '@/features/qr/types';

export type AnalyticsPeriod = 'today' | '7_days' | '30_days' | '90_days' | 'daily' | 'weekly' | 'monthly';

export interface AnalyticsOverviewResponse {
  success: boolean;
  data: {
    business_id?: string;
    business_name?: string;
    period?: string;
    totalScans: number;
    total_scans?: number;
    todayScans: number;
    unique_visitors_estimate?: number;
    total_link_clicks?: number;
    clicks_per_visit?: number;
    totalQrCodes: number;
    activeQrCodes?: number;
    activeOffers: number;
    offer_interactions?: number;
    coupon_claims?: number;
    coupon_redemptions?: number;
    comparison?: {
      previous_period_scans: number;
      scan_growth_percentage: number;
    };
    dailyScans: Array<{ date: string; day?: string; count: number }>;
    device_breakdown?: { android: number; ios: number; other: number };
    engagement?: {
      whatsapp_clicks: number;
      website_clicks: number;
      pdf_downloads: number;
      offer_clicks: number;
    };
    conversion_funnel?: {
      visits: number;
      page_views: number;
      offer_interactions: number;
      coupon_claims: number;
      redemptions: number;
    };
    top_qr_codes?: Array<{
      qr_id: string;
      name: string;
      public_id: string;
      content_type: string;
      scans: number;
      share_percentage: number;
    }>;
    permissions?: {
      plan_id: string;
      history_days: number;
      can_view_hourly: boolean;
      can_view_locations: boolean;
      can_export_reports: boolean;
    };
  };
}

export const getAnalyticsOverview = (
  period: AnalyticsPeriod = '7_days',
  qrId?: string,
): Promise<AnalyticsOverviewResponse> => {
  return axios<AnalyticsOverviewResponse>({
    method: 'GET',
    url: '/analytics/overview',
    params: { period, ...(qrId ? { qr_id: qrId } : {}) },
  });
};

export const generateAnalyticsReport = (): Promise<{
  success: boolean;
  data: { report_id: string; status: string; format: string; filename: string; csv: string };
}> => {
  return axios({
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
