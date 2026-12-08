export interface LoyaltyMember {
  id: string;
  programId: string;
  customerPhone: string;
  customerName: string;
  membershipNumber: string;
  availablePoints: number;
  lifetimeEarnedPoints: number;
  lifetimeQualifyingPoints: number;
  membershipLevel: 'bronze' | 'silver' | 'gold' | 'platinum';
  status: string;
  joinedAt: string;
}

export interface LoyaltyReward {
  id: string;
  programId: string;
  name: string;
  rewardType: string;
  rewardValue: number;
  requiredPoints: number;
  minimumPurchase: number;
  stockLimit: number | null;
  redeemedCount: number;
  isActive: boolean;
}

export interface LoyaltyRewardClaimVerificationData {
  claimId: string;
  rewardId: string;
  rewardName: string;
  rewardType: string;
  rewardValue: number;
  requiredPoints: number;
  availablePoints: number;
  minimumPurchase: number;
  membershipNumber: string;
  expiresAt: string;
  status: 'valid' | 'redeemed' | 'expired' | 'cancelled' | 'inactive' | 'out_of_stock' | 'insufficient_points' | string;
  canRedeem: boolean;
}

export interface LoyaltyRewardClaimVerificationResponse {
  success: boolean;
  data: LoyaltyRewardClaimVerificationData;
}

export interface RedeemCustomerRewardClaimResponse {
  success: boolean;
  message: string;
  data: {
    redemption_id: string;
    previous_balance?: number;
    points_deducted?: number;
    remaining_points?: number;
    discount_amount?: number;
    final_order_amount?: number;
    status: string;
  };
}

export interface LoyaltyDashboardData {
  business_name: string;
  program: {
    id: string;
    name: string;
    purchase_amount_per_point: number;
    welcome_bonus_points: number;
    minimum_purchase: number;
    is_active: boolean;
  } | null;
  stats: {
    loyalty_members: number;
    points_issued: number;
    rewards_redeemed: number;
    points_redeemed: number;
  };
  top_customers: LoyaltyMember[];
}

export interface LoyaltyTransactionItem {
  id: string;
  transactionType: string;
  pointsChange: number;
  balanceAfter: number;
  orderReference: string;
  description: string;
  createdAt: string;
}
