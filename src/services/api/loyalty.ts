import type {
  LoyaltyDashboardData,
  LoyaltyMember,
  LoyaltyReward,
  LoyaltyTransactionItem,
} from '@/features/loyalty/types';
import axios from './httpRequest';

export type {
  LoyaltyDashboardData,
  LoyaltyMember,
  LoyaltyReward,
  LoyaltyTransactionItem,
};

export const getLoyaltyDashboard = () => {
  return axios<{ success: boolean; data: LoyaltyDashboardData }>({
    method: 'GET',
    url: '/loyalty/dashboard',
  });
};

export const upsertLoyaltyProgram = (payload: {
  name: string;
  purchase_amount_per_point: number;
  welcome_bonus_points?: number;
}) => {
  return axios<{ success: boolean; data: { program_id: string } }>({
    method: 'POST',
    url: '/loyalty/program',
    data: payload,
  });
};

export const listLoyaltyMembers = () => {
  return axios<{ success: boolean; data: LoyaltyMember[] }>({
    method: 'GET',
    url: '/loyalty/customers',
  });
};

export const enrollLoyaltyMember = (payload: { customer_phone: string; customer_name: string }) => {
  return axios<{ success: boolean; data: { membership_id: string; membership_number: string; available_points: number } }>({
    method: 'POST',
    url: '/loyalty/customers',
    data: payload,
  });
};

export const calculateLoyaltyPoints = (payload: { membership_id?: string; membership_level?: string; purchase_amount: number }) => {
  return axios<{
    success: boolean;
    data: { purchase_amount: number; base_points: number; membership_level: string; tier_multiplier: number; bonus_points: number; total_earnable_points: number };
  }>({
    method: 'POST',
    url: '/loyalty/points/calculate',
    data: payload,
  });
};

export const earnLoyaltyPoints = (payload: { membership_id: string; purchase_amount: number; order_reference?: string }) => {
  return axios<{
    success: boolean;
    message: string;
    data: { transaction_id: string; previous_balance: number; earned_points: number; new_balance: number; membership_level: string };
  }>({
    method: 'POST',
    url: '/loyalty/points/earn',
    data: payload,
  });
};

export const listLoyaltyRewards = () => {
  return axios<{ success: boolean; data: LoyaltyReward[] }>({
    method: 'GET',
    url: '/loyalty/rewards',
  });
};

export const createLoyaltyReward = (payload: { name: string; reward_type: string; reward_value: number; required_points: number }) => {
  return axios<{ success: boolean; data: LoyaltyReward }>({
    method: 'POST',
    url: '/loyalty/rewards',
    data: payload,
  });
};

export const redeemLoyaltyReward = (payload: { membership_id: string; reward_id: string; purchase_amount?: number }) => {
  return axios<{
    success: boolean;
    message: string;
    data: { redemption_id: string; points_deducted: number; remaining_points: number; discount_amount: number; final_order_amount: number };
  }>({
    method: 'POST',
    url: '/loyalty/rewards/redeem',
    data: payload,
  });
};

export const getMemberPointTransactions = (membershipId: string) => {
  return axios<{ success: boolean; data: LoyaltyTransactionItem[] }>({
    method: 'GET',
    url: `/loyalty/customers/${encodeURIComponent(membershipId)}/transactions`,
  });
};

export const getLoyaltyRedemptions = () => {
  return axios<{
    success: boolean;
    data: Array<{ id: string; pointsUsed: number; orderReference: string; createdAt: string; rewardName: string; customerName: string; membershipNumber: string }>;
  }>({
    method: 'GET',
    url: '/loyalty/redemptions',
  });
};
