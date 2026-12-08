import type {
  CalculateCouponDiscountResponse,
  CouponCalculatePayload,
  CouponDashboardResponse,
  CouponSuccessResponse,
  LinkCouponToQrResponse,
} from '@/types/coupons';
import axios from '@/services/api/httpRequest';

export const getCouponDashboard = (): Promise<CouponDashboardResponse> => {
  return axios<CouponDashboardResponse>({
    method: 'GET',
    url: '/coupons/dashboard',
  });
};

export const updateCouponStatus = (
  id: string,
  status: 'active' | 'paused' | 'draft' | 'archived',
): Promise<CouponSuccessResponse> => {
  return axios<CouponSuccessResponse>({
    method: 'PATCH',
    url: `/coupons/${encodeURIComponent(id)}/status`,
    data: { status },
  });
};

export const publishCoupon = (id: string): Promise<CouponSuccessResponse> => {
  return axios<CouponSuccessResponse>({
    method: 'POST',
    url: `/coupons/${encodeURIComponent(id)}/publish`,
  });
};

export const linkCouponToQr = (couponId: string, qrId: string): Promise<LinkCouponToQrResponse> => {
  return axios<LinkCouponToQrResponse>({
    method: 'POST',
    url: `/coupons/${encodeURIComponent(couponId)}/link-qr`,
    data: { qr_id: qrId },
  });
};

export const calculateCouponDiscount = (payload: CouponCalculatePayload): Promise<CalculateCouponDiscountResponse> => {
  return axios<CalculateCouponDiscountResponse>({
    method: 'POST',
    url: '/coupons/calculate',
    data: payload,
  });
};
