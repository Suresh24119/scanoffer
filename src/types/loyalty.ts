import type {
  LoyaltyDashboardData,
  LoyaltyMember,
  LoyaltyReward,
  LoyaltyTransactionItem,
} from '@/features/loyalty/types';

export * from '@/features/loyalty/types';

export interface LoyaltyDashboardResponse {
  success: boolean;
  data: LoyaltyDashboardData;
}

export interface UpsertLoyaltyProgramPayload {
  name: string;
  purchase_amount_per_point: number;
  welcome_bonus_points?: number;
}

export interface UpsertLoyaltyProgramResponse {
  success: boolean;
  data: {
    program_id: string;
  };
}

export interface ListLoyaltyMembersResponse {
  success: boolean;
  data: LoyaltyMember[];
}

export interface IssueLoyaltyRewardAccessResponse {
  success: boolean;
  data: {
    access_token: string;
    expires_at: string;
  };
}

export interface EnrollLoyaltyMemberPayload {
  customer_phone: string;
  customer_name: string;
}

export interface EnrollLoyaltyMemberResponse {
  success: boolean;
  data: {
    membership_id: string;
    membership_number: string;
    available_points: number;
  };
}

export interface CalculateLoyaltyPointsPayload {
  membership_id?: string;
  membership_level?: string;
  purchase_amount: number;
}

export interface CalculateLoyaltyPointsResponse {
  success: boolean;
  data: {
    purchase_amount: number;
    base_points: number;
    membership_level: string;
    tier_multiplier: number;
    bonus_points: number;
    total_earnable_points: number;
  };
}

export interface EarnLoyaltyPointsPayload {
  membership_id: string;
  purchase_amount: number;
  order_reference?: string;
}

export interface EarnLoyaltyPointsResponse {
  success: boolean;
  message: string;
  data: {
    transaction_id: string;
    previous_balance: number;
    earned_points: number;
    new_balance: number;
    membership_level: string;
  };
}

export interface ListLoyaltyRewardsResponse {
  success: boolean;
  data: LoyaltyReward[];
}

export interface CreateLoyaltyRewardPayload {
  name: string;
  reward_type: string;
  reward_value: number;
  required_points: number;
}

export interface CreateLoyaltyRewardResponse {
  success: boolean;
  data: LoyaltyReward;
}

export interface RedeemLoyaltyRewardPayload {
  membership_id: string;
  reward_id: string;
  purchase_amount?: number;
}

export interface RedeemLoyaltyRewardResponse {
  success: boolean;
  message: string;
  data: {
    redemption_id: string;
    points_deducted: number;
    remaining_points: number;
    discount_amount: number;
    final_order_amount: number;
  };
}

export interface MemberPointTransactionsResponse {
  success: boolean;
  data: LoyaltyTransactionItem[];
}

export interface LoyaltyRedemptionItem {
  id: string;
  pointsUsed: number;
  orderReference: string;
  createdAt: string;
  rewardName: string;
  customerName: string;
  membershipNumber: string;
}

export interface LoyaltyRedemptionsResponse {
  success: boolean;
  data: LoyaltyRedemptionItem[];
}
