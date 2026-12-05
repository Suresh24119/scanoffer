import type { CouponVerificationData, ResolvedScanData, ScanHistoryItem } from '@/features/scanner/types';
import axios from './httpRequest';

export type { CouponVerificationData, ResolvedScanData, ScanHistoryItem };

export const resolveScannedQr = (
  qrValue: string,
  source: 'camera' | 'gallery',
): Promise<{ success: boolean; data: ResolvedScanData }> => {
  return axios({
    method: 'POST',
    url: '/scanner/resolve',
    data: { qr_value: qrValue, source },
  });
};

export const saveScanHistory = (payload: {
  qr_type: string;
  public_id?: string;
  label: string;
  source: 'camera' | 'gallery';
  result_status: string;
}): Promise<{ success: boolean; data: ScanHistoryItem }> => {
  return axios({
    method: 'POST',
    url: '/scanner/history',
    data: payload,
  });
};

export const getScanHistory = (limit?: number): Promise<{
  success: boolean;
  data: { items: ScanHistoryItem[]; total: number; plan_limit: number | null };
}> => {
  return axios({
    method: 'GET',
    url: '/scanner/history',
    params: limit ? { limit } : undefined,
  });
};

export const deleteScanHistoryItem = (id: string): Promise<{ success: boolean }> => {
  return axios({
    method: 'DELETE',
    url: `/scanner/history/${encodeURIComponent(id)}`,
  });
};

export const clearScanHistory = (): Promise<{ success: boolean }> => {
  return axios({
    method: 'DELETE',
    url: '/scanner/history',
  });
};

export const verifyCouponCode = (
  couponToken: string,
): Promise<{ success: boolean; data: CouponVerificationData }> => {
  return axios({
    method: 'POST',
    url: '/coupons/verify',
    data: { coupon_token: couponToken },
  });
};

export const redeemCouponCode = (
  couponToken: string,
  orderAmount: number,
  idempotencyKey: string,
): Promise<{
  success: boolean;
  message: string;
  data: {
    redemption_id: string;
    code: string;
    order_amount: number;
    discount_amount: number;
    final_amount: number;
    status: string;
  };
}> => {
  return axios({
    method: 'POST',
    url: '/coupons/redeem',
    headers: { 'Idempotency-Key': idempotencyKey },
    data: { coupon_token: couponToken, order_amount: orderAmount },
  });
};
