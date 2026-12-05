import type { CouponCalculatePayload, CouponCalculateResult, CouponDashboardStats, CouponItem } from '@/features/offers/types';
import axios from './httpRequest';

export type { CouponCalculatePayload, CouponCalculateResult, CouponDashboardStats, CouponItem };

export const getCouponDashboard = () =>
  axios<{ success: boolean; data: CouponDashboardStats }>({
    method: 'GET',
    url: '/coupons/dashboard',
  });

export const updateCouponStatus = (id: string, status: 'active' | 'paused' | 'draft' | 'archived') =>
  axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/coupons/${encodeURIComponent(id)}/status`,
    data: { status },
  });

export const publishCoupon = (id: string) =>
  axios<{ success: boolean }>({
    method: 'POST',
    url: `/coupons/${encodeURIComponent(id)}/publish`,
  });

export const linkCouponToQr = (couponId: string, qrId: string) =>
  axios<{ success: boolean; data: { permanent_url: string; additional_qr_quota_consumed: boolean } }>({
    method: 'POST',
    url: `/coupons/${encodeURIComponent(couponId)}/link-qr`,
    data: { qr_id: qrId },
  });

export const calculateCouponDiscount = (payload: CouponCalculatePayload) =>
  axios<{
    success: boolean;
    data: CouponCalculateResult;
  }>({
    method: 'POST',
    url: '/coupons/calculate',
    data: payload,
  });
