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
