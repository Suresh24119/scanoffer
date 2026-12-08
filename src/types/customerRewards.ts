export interface CustomerReward {
  id: string;
  name: string;
  rewardType: 'fixed_discount' | 'percentage_discount' | string;
  rewardValue: number;
  requiredPoints: number;
  minimumPurchase: number;
  stockLimit: number | null;
  redeemedCount: number;
}

export interface CustomerCoupon {
  id: string;
  name: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'flat' | string;
  discountValue: number;
  minimumPurchase: number;
  maximumDiscount: number;
  expiresAt: string;
  terms: string;
}

export interface SavedCustomerCoupon extends CustomerCoupon {
  claimId: string;
  couponId: string;
  claimStatus: 'claimed' | 'redeemed' | 'expired' | 'cancelled' | string;
  claimedAt: string;
  redeemedAt: string;
}

export interface CustomerRewardsData {
  businessName: string;
  programName: string;
  membership: {
    membershipNumber: string;
    availablePoints: number;
    lifetimeEarnedPoints: number;
    lifetimeQualifyingPoints: number;
    membershipLevel: string;
    joinedAt: string;
  };
  rewards: CustomerReward[];
  transactions: Array<{
    id: string;
    transactionType: string;
    pointsChange: number;
    balanceAfter: number;
    createdAt: string;
  }>;
  redemptions: Array<{
    id: string;
    pointsUsed: number;
    createdAt: string;
    rewardName: string;
  }>;
  availableCoupons: CustomerCoupon[];
  savedCoupons: SavedCustomerCoupon[];
}

export interface CustomerRewardsResponse {
  success: boolean;
  data: CustomerRewardsData;
}

export interface ClaimCustomerCouponResponse {
  success: boolean;
  data: {
    claimId: string;
    couponId: string;
    claimStatus: string;
    claimedAt: string;
    expiresAt: string;
  };
}

export interface IssueCustomerCouponTokenResponse {
  success: boolean;
  data: {
    claimToken: string;
    format: string;
    expiresAt: string;
  };
}

export interface IssueCustomerRewardTokenResponse {
  success: boolean;
  data: {
    format: string;
    rewardName: string;
    pointsRequired: number;
    expiresAt: string;
  };
}
