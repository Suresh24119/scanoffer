import type {
  CouponItem,
  CustomerEnquiry,
  CustomerEnquiryPage,
  CustomerStamp,
  LoyaltyProgram,
  OfferItem,
  OfferTemplate,
  ProductItem,
  PublicCustomerOffer,
} from '@/types/merchantModules';
import axios from './httpRequest';

export type {
  CouponItem,
  CustomerEnquiry,
  CustomerEnquiryPage,
  CustomerStamp,
  LoyaltyProgram,
  OfferItem,
  OfferTemplate,
  ProductItem,
  PublicCustomerOffer,
};

export const getOfferTemplates = () =>
  axios<{ success: boolean; templates: OfferTemplate[] }>({ method: 'GET', url: '/offers/templates' });
export const getOffers = () => axios<{ success: boolean; data: OfferItem[] }>({ method: 'GET', url: '/offers' });
export const getOfferById = (id: string) =>
  axios<{ success: boolean; data: OfferItem }>({ method: 'GET', url: `/offers/${encodeURIComponent(id)}` });
export const createOffer = (data: Partial<OfferItem>) =>
  axios<{ success: boolean; data: OfferItem }>({ method: 'POST', url: '/offers', data });
export const updateOffer = (id: string, data: Partial<OfferItem>) =>
  axios<{ success: boolean; message: string }>({ method: 'PATCH', url: `/offers/${encodeURIComponent(id)}`, data });
export const publishOfferToQr = (
  offerId: string,
  qrCodeId: string,
  publishMode: 'immediate' | 'scheduled' = 'immediate'
) =>
  axios<{
    success: boolean;
    message: string;
    data: { offer_id: string; qr_code_id: string; slug: string; permanent_url: string; status: string };
  }>({
    method: 'POST',
    url: `/offers/${encodeURIComponent(offerId)}/publish`,
    data: { qr_code_id: qrCodeId, publish_mode: publishMode },
  });
export const duplicateOffer = (id: string) =>
  axios<{ success: boolean; id: string }>({ method: 'POST', url: `/offers/${encodeURIComponent(id)}/duplicate` });
export const toggleOfferStatus = (id: string, status: 'active' | 'paused') =>
  axios<{ success: boolean; status: string }>({ method: 'PATCH', url: `/offers/${id}/status`, data: { status } });
export const deleteOffer = (id: string) =>
  axios<{ success: boolean }>({ method: 'DELETE', url: `/offers/${id}` });

export const getCoupons = () => axios<{ success: boolean; data: CouponItem[] }>({ method: 'GET', url: '/coupons' });
export const createCoupon = (data: Partial<CouponItem>) =>
  axios<{ success: boolean; data: CouponItem }>({ method: 'POST', url: '/coupons', data });
export const redeemCoupon = (code: string, purchaseAmount: number) =>
  axios<{ success: boolean; message: string; data: { discountAmount: number; finalAmount: number } }>({
    method: 'POST',
    url: '/coupons/redeem',
    data: { code, purchaseAmount },
  });

export const getProducts = () => axios<{ success: boolean; data: ProductItem[] }>({ method: 'GET', url: '/products' });
export const createProduct = (data: Partial<ProductItem>) =>
  axios<{ success: boolean; data: ProductItem }>({ method: 'POST', url: '/products', data });
export const deleteProduct = (id: string) =>
  axios<{ success: boolean }>({ method: 'DELETE', url: `/products/${id}` });

export const getLoyaltyOverview = () =>
  axios<{ success: boolean; programs: LoyaltyProgram[]; customerStamps: CustomerStamp[] }>({
    method: 'GET',
    url: '/loyalty',
  });

export const getCustomerEnquiries = (params: { q?: string; page?: number; limit?: number }) =>
  axios<{
    success: boolean;
    data: CustomerEnquiry[];
    pagination: CustomerEnquiryPage;
  }>({ method: 'GET', url: '/customer/enquiries', params });

export const getNearbyOffers = () =>
  axios<{ success: boolean; data: PublicCustomerOffer[] }>({ method: 'GET', url: '/customer/offers/nearby' });

export const getPublicCustomerOffer = (offerId: string) =>
  axios<{ success: boolean; data: PublicCustomerOffer }>({
    method: 'GET',
    url: `/customer/offers/${encodeURIComponent(offerId)}`,
  });
export const createLoyaltyProgram = (data: Partial<LoyaltyProgram>) =>
  axios<{ success: boolean; data: LoyaltyProgram }>({ method: 'POST', url: '/loyalty/programs', data });
export const addCustomerStamps = (data: {
  programId: string;
  customerPhone: string;
  customerName?: string;
  stamps?: number;
}) => axios<{ success: boolean; data: any }>({ method: 'POST', url: '/loyalty/stamps/add', data });
