import type {
  AddCustomerStampsPayload,
  AddCustomerStampsResponse,
  CouponItem,
  CouponItemResponse,
  CouponsListResponse,
  CustomerEnquiriesParams,
  CustomerEnquiriesResponse,
  DuplicateOfferResponse,
  LoyaltyOverviewResponse,
  LoyaltyProgram,
  LoyaltyProgramResponse,
  ModuleSuccessResponse,
  NearbyOffersResponse,
  OfferDetailResponse,
  OfferItem,
  OffersListResponse,
  OfferTemplatesResponse,
  ProductItem,
  ProductItemResponse,
  ProductsListResponse,
  PublicCustomerOfferResponse,
  PublishOfferToQrResponse,
  RedeemCouponResponse,
  ToggleOfferStatusResponse,
  UpdateOfferResponse,
} from '@/types/merchantModules';
import axios from '@/services/api/httpRequest';

export const getOfferTemplates = (): Promise<OfferTemplatesResponse> => {
  return axios<OfferTemplatesResponse>({
    method: 'GET',
    url: '/offers/templates',
  });
};

export const getOffers = (): Promise<OffersListResponse> => {
  return axios<OffersListResponse>({
    method: 'GET',
    url: '/offers',
  });
};

export const getOfferById = (id: string): Promise<OfferDetailResponse> => {
  return axios<OfferDetailResponse>({
    method: 'GET',
    url: `/offers/${encodeURIComponent(id)}`,
  });
};

export const createOffer = (data: Partial<OfferItem>): Promise<OfferDetailResponse> => {
  return axios<OfferDetailResponse>({
    method: 'POST',
    url: '/offers',
    data,
  });
};

export const updateOffer = (id: string, data: Partial<OfferItem>): Promise<UpdateOfferResponse> => {
  return axios<UpdateOfferResponse>({
    method: 'PATCH',
    url: `/offers/${encodeURIComponent(id)}`,
    data,
  });
};

export const publishOfferToQr = (offerId: string,qrCodeId: string,publishMode: 'immediate' | 'scheduled' = 'immediate'): Promise<PublishOfferToQrResponse> => {
  return axios<PublishOfferToQrResponse>({
    method: 'POST',
    url: `/offers/${encodeURIComponent(offerId)}/publish`,
    data: { qr_code_id: qrCodeId, publish_mode: publishMode },
  });
};

export const duplicateOffer = (id: string): Promise<DuplicateOfferResponse> => {
  return axios<DuplicateOfferResponse>({
    method: 'POST',
    url: `/offers/${encodeURIComponent(id)}/duplicate`,
  });
};

export const toggleOfferStatus = (id: string, status: 'active' | 'paused'): Promise<ToggleOfferStatusResponse> => {
  return axios<ToggleOfferStatusResponse>({
    method: 'PATCH',
    url: `/offers/${id}/status`,
    data: { status },
  });
};

export const deleteOffer = (id: string): Promise<ModuleSuccessResponse> => {
  return axios<ModuleSuccessResponse>({
    method: 'DELETE',
    url: `/offers/${id}`,
  });
};

export const getCoupons = (): Promise<CouponsListResponse> => {
  return axios<CouponsListResponse>({
    method: 'GET',
    url: '/coupons',
  });
};

export const createCoupon = (data: Partial<CouponItem>): Promise<CouponItemResponse> => {
  return axios<CouponItemResponse>({
    method: 'POST',
    url: '/coupons',
    data,
  });
};

export const redeemCoupon = (code: string, purchaseAmount: number): Promise<RedeemCouponResponse> => {
  return axios<RedeemCouponResponse>({
    method: 'POST',
    url: '/coupons/redeem',
    data: { code, purchaseAmount },
  });
};

export const getProducts = (): Promise<ProductsListResponse> => {
  return axios<ProductsListResponse>({
    method: 'GET',
    url: '/products',
  });
};

export const createProduct = (data: Partial<ProductItem>): Promise<ProductItemResponse> => {
  return axios<ProductItemResponse>({
    method: 'POST',
    url: '/products',
    data,
  });
};

export const deleteProduct = (id: string): Promise<ModuleSuccessResponse> => {
  return axios<ModuleSuccessResponse>({
    method: 'DELETE',
    url: `/products/${id}`,
  });
};

export const getLoyaltyOverview = (): Promise<LoyaltyOverviewResponse> => {
  return axios<LoyaltyOverviewResponse>({
    method: 'GET',
    url: '/loyalty',
  });
};

export const getCustomerEnquiries = (params: CustomerEnquiriesParams): Promise<CustomerEnquiriesResponse> => {
  return axios<CustomerEnquiriesResponse>({
    method: 'GET',
    url: '/customer/enquiries',
    params,
  });
};

export const getNearbyOffers = (): Promise<NearbyOffersResponse> => {
  return axios<NearbyOffersResponse>({
    method: 'GET',
    url: '/customer/offers/nearby',
  });
};

export const getPublicCustomerOffer = (offerId: string): Promise<PublicCustomerOfferResponse> => {
  return axios<PublicCustomerOfferResponse>({
    method: 'GET',
    url: `/customer/offers/${encodeURIComponent(offerId)}`,
  });
};

export const createLoyaltyProgram = (data: Partial<LoyaltyProgram>): Promise<LoyaltyProgramResponse> => {
  return axios<LoyaltyProgramResponse>({
    method: 'POST',
    url: '/loyalty/programs',
    data,
  });
};

export const addCustomerStamps = (data: AddCustomerStampsPayload): Promise<AddCustomerStampsResponse> => {
  return axios<AddCustomerStampsResponse>({
    method: 'POST',
    url: '/loyalty/stamps/add',
    data,
  });
};
