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
