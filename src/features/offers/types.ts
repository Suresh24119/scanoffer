export interface CouponItem {
  id: string;
  name?: string;
  code: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minimumPurchase?: number;
  maximumDiscount?: number;
  maxRedemptions: number;
  claimLimit?: number;
  totalClaimed?: number;
  usedCount: number;
  expiresAt?: string;
  isActive: boolean;
  status?: 'active' | 'paused' | 'draft' | 'expired';
  terms?: string;
}

export interface CouponDashboardStats {
  active: number;
  claimed: number;
  redeemed: number;
}

export interface CouponCalculatePayload {
  order_amount: number;
  discount_type: 'percentage' | 'flat';
  discount_value: number;
  minimum_purchase?: number;
  maximum_discount?: number;
}

export interface CouponCalculateResult {
  order_amount: number;
  discount_amount: number;
  final_amount: number;
  eligible: boolean;
  reason?: string;
}
