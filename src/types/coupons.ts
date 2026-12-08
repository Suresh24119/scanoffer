import type { CouponCalculatePayload, CouponCalculateResult, CouponDashboardStats } from '@/features/offers/types';

export * from '@/features/offers/types';

export interface CouponDashboardResponse {
  success: boolean;
  data: CouponDashboardStats;
}

export interface CouponSuccessResponse {
  success: boolean;
}

export interface LinkCouponToQrResponse {
  success: boolean;
  data: {
    permanent_url: string;
    additional_qr_quota_consumed: boolean;
  };
}

export interface CalculateCouponDiscountResponse {
  success: boolean;
  data: CouponCalculateResult;
}
