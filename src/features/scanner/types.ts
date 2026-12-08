export interface ResolvedScanData {
  qr_type: 'scanoffer_dynamic' | 'coupon' | 'loyalty_reward' | 'external_url' | 'text';
  qr_id?: string;
  public_id?: string | null;
  coupon_token?: string;
  coupon_claim?: boolean;
  reward_token?: string;
  reward_claim?: boolean;
  content_type?: string;
  title?: string;
  status?: string;
  destination?: string;
  is_safe_url?: boolean;
  is_owned_by_current_business: boolean;
  permissions: {
    can_manage: boolean;
    can_edit: boolean;
    can_preview: boolean;
  };
}

export interface ScanHistoryItem {
  id: string;
  qrType: string;
  publicId: string;
  label: string;
  source: 'camera' | 'gallery';
  resultStatus: string;
  scannedAt: string;
}

export interface CouponVerificationData {
  coupon_id: string;
  code: string;
  title: string;
  discount_type: 'percentage' | 'flat';
  discount_value: number;
  status: 'valid' | 'expired' | 'already_redeemed' | 'inactive';
  usage_limit: number;
  used_count: number;
  can_redeem: boolean;
  expires_at: string | null;
  claim_id?: string;
  claim_token?: string;
}
