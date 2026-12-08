export interface OfferItem {
  id: string;
  title: string;
  status: 'active' | 'paused' | 'draft' | 'scheduled' | 'archived';
  description: string;
  discountType: 'percentage' | 'flat' | 'fixed' | 'bogo' | 'custom';
  discountValue: number;
  minimumPurchase?: number;
  maximumDiscount?: number;
  bannerUrl?: string;
  terms?: string;
  couponCode?: string;
  usageLimit?: number;
  qrCodeId?: string;
  theme?: {
    background_color?: string;
    text_color?: string;
    accent_color?: string;
  };
  contact?: {
    show_whatsapp?: boolean;
    show_call_button?: boolean;
  };
  startDate: string;
  endDate: string;
  createdAt: string;
}

export interface OfferTemplate {
  id: string;
  badge: string;
  headline: string;
  category: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed' | 'bogo' | 'custom';
  discountValue: number;
  minimumPurchase: number;
  terms: string;
  theme: {
    background_color: string;
    text_color: string;
    accent_color: string;
  };
}

export interface CouponItem {
  id: string;
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  maxRedemptions: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  price: number;
  salePrice: number;
  category: string;
  stock: number;
  imageUrl: string;
  isAvailable: boolean;
  createdAt: string;
}

export interface LoyaltyProgram {
  id: string;
  name: string;
  rewardType: string;
  requiredStamps: number;
  rewardDescription: string;
  isActive: boolean;
}

export interface CustomerStamp {
  id: string;
  programId: string;
  programName: string;
  customerPhone: string;
  customerName: string;
  stamps: number;
  requiredStamps: number;
  rewardAvailable: boolean;
  updatedAt: string;
}

export interface CustomerEnquiry {
  id: string;
  customerName: string;
  customerPhone: string;
  message: string;
  createdAt: string;
}

export interface CustomerEnquiryPage {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicCustomerOffer {
  offerId: string;
  title: string;
  description: string;
  discountType: string;
  discountValue: number;
  minimumPurchase?: number;
  maximumDiscount?: number;
  bannerUrl?: string;
  terms?: string;
  startDate?: string;
  endDate?: string;
  businessId: string;
  businessName: string;
  category: string;
  location: string;
  qrSlug?: string;
}

export interface OfferTemplatesResponse {
  success: boolean;
  templates: OfferTemplate[];
}

export interface OffersListResponse {
  success: boolean;
  data: OfferItem[];
}

export interface OfferDetailResponse {
  success: boolean;
  data: OfferItem;
}

export interface UpdateOfferResponse {
  success: boolean;
  message: string;
}

export interface PublishOfferToQrResponse {
  success: boolean;
  message: string;
  data: {
    offer_id: string;
    qr_code_id: string;
    slug: string;
    permanent_url: string;
    status: string;
  };
}

export interface DuplicateOfferResponse {
  success: boolean;
  id: string;
}

export interface ToggleOfferStatusResponse {
  success: boolean;
  status: string;
}

export interface ModuleSuccessResponse {
  success: boolean;
}

export interface CouponsListResponse {
  success: boolean;
  data: CouponItem[];
}

export interface CouponItemResponse {
  success: boolean;
  data: CouponItem;
}

export interface RedeemCouponResponse {
  success: boolean;
  message: string;
  data: {
    discountAmount: number;
    finalAmount: number;
  };
}

export interface ProductsListResponse {
  success: boolean;
  data: ProductItem[];
}

export interface ProductItemResponse {
  success: boolean;
  data: ProductItem;
}

export interface LoyaltyOverviewResponse {
  success: boolean;
  programs: LoyaltyProgram[];
  customerStamps: CustomerStamp[];
}

export interface CustomerEnquiriesParams {
  q?: string;
  page?: number;
  limit?: number;
}

export interface CustomerEnquiriesResponse {
  success: boolean;
  data: CustomerEnquiry[];
  pagination: CustomerEnquiryPage;
}

export interface NearbyOffersResponse {
  success: boolean;
  data: PublicCustomerOffer[];
}

export interface PublicCustomerOfferResponse {
  success: boolean;
  data: PublicCustomerOffer;
}

export interface LoyaltyProgramResponse {
  success: boolean;
  data: LoyaltyProgram;
}

export interface AddCustomerStampsPayload {
  programId: string;
  customerPhone: string;
  customerName?: string;
  stamps?: number;
}

export interface AddCustomerStampsResponse {
  success: boolean;
  data: Record<string, unknown>;
}
