import type {
  RedeemCouponCodeResponse,
  ResolveScannedQrResponse,
  SaveScanHistoryPayload,
  SaveScanHistoryResponse,
  ScanHistoryListResponse,
  ScannerSuccessResponse,
  VerifyCouponCodeResponse,
} from '@/types/scanner';
import axios from '@/services/api/httpRequest';

export const resolveScannedQr = (qrValue: string, source: 'camera' | 'gallery'): Promise<ResolveScannedQrResponse> => {
  return axios<ResolveScannedQrResponse>({
    method: 'POST',
    url: '/scanner/resolve',
    data: { qr_value: qrValue, source },
  });
};

export const saveScanHistory = (payload: SaveScanHistoryPayload): Promise<SaveScanHistoryResponse> => {
  return axios<SaveScanHistoryResponse>({
    method: 'POST',
    url: '/scanner/history',
    data: payload,
  });
};

export const getScanHistory = (limit?: number): Promise<ScanHistoryListResponse> => {
  return axios<ScanHistoryListResponse>({
    method: 'GET',
    url: '/scanner/history',
    params: limit ? { limit } : undefined,
  });
};

export const deleteScanHistoryItem = (id: string): Promise<ScannerSuccessResponse> => {
  return axios<ScannerSuccessResponse>({
    method: 'DELETE',
    url: `/scanner/history/${encodeURIComponent(id)}`,
  });
};

export const clearScanHistory = (): Promise<ScannerSuccessResponse> => {
  return axios<ScannerSuccessResponse>({
    method: 'DELETE',
    url: '/scanner/history',
  });
};

export const verifyCouponCode = (couponToken: string, isClaimToken = false): Promise<VerifyCouponCodeResponse> => {
  return axios<VerifyCouponCodeResponse>({
    method: 'POST',
    url: '/coupons/verify',
    data: { coupon_token: couponToken, is_claim_token: isClaimToken },
  });
};

export const redeemCouponCode = (couponToken: string, orderAmount: number, idempotencyKey: string, isClaimToken = false): Promise<RedeemCouponCodeResponse> => {
  return axios<RedeemCouponCodeResponse>({
    method: 'POST',
    url: '/coupons/redeem',
    headers: { 'Idempotency-Key': idempotencyKey },
    data: { coupon_token: couponToken, order_amount: orderAmount, is_claim_token: isClaimToken },
  });
};
