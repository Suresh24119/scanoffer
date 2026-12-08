import type { CouponVerificationData, ResolvedScanData, ScanHistoryItem } from '@/features/scanner/types';

export * from '@/features/scanner/types';

export interface ResolveScannedQrResponse {
  success: boolean;
  data: ResolvedScanData;
}

export interface SaveScanHistoryPayload {
  qr_type: string;
  public_id?: string;
  label: string;
  source: 'camera' | 'gallery';
  result_status: string;
}

export interface SaveScanHistoryResponse {
  success: boolean;
  data: ScanHistoryItem;
}

export interface ScanHistoryListResponse {
  success: boolean;
  data: {
    items: ScanHistoryItem[];
    total: number;
    plan_limit: number | null;
  };
}

export interface ScannerSuccessResponse {
  success: boolean;
}

export interface VerifyCouponCodeResponse {
  success: boolean;
  data: CouponVerificationData;
}

export interface RedeemCouponCodeResponse {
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
}
