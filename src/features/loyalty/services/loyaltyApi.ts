import type {
  CalculateLoyaltyPointsPayload,
  CalculateLoyaltyPointsResponse,
  CreateLoyaltyRewardPayload,
  CreateLoyaltyRewardResponse,
  EarnLoyaltyPointsPayload,
  EarnLoyaltyPointsResponse,
  EnrollLoyaltyMemberPayload,
  EnrollLoyaltyMemberResponse,
  IssueLoyaltyRewardAccessResponse,
  ListLoyaltyMembersResponse,
  ListLoyaltyRewardsResponse,
  LoyaltyDashboardResponse,
  LoyaltyRedemptionsResponse,
  LoyaltyRewardClaimVerificationResponse,
  MemberPointTransactionsResponse,
  RedeemCustomerRewardClaimResponse,
  RedeemLoyaltyRewardPayload,
  RedeemLoyaltyRewardResponse,
  UpsertLoyaltyProgramPayload,
  UpsertLoyaltyProgramResponse,
} from '@/types/loyalty';
import axios from '@/services/api/httpRequest';

export const getLoyaltyDashboard = (): Promise<LoyaltyDashboardResponse> => {
  return axios<LoyaltyDashboardResponse>({
    method: 'GET',
    url: '/loyalty/dashboard',
  });
};

export const upsertLoyaltyProgram = (payload: UpsertLoyaltyProgramPayload): Promise<UpsertLoyaltyProgramResponse> => {
  return axios<UpsertLoyaltyProgramResponse>({
    method: 'POST',
    url: '/loyalty/program',
    data: payload,
  });
};

export const listLoyaltyMembers = (): Promise<ListLoyaltyMembersResponse> => {
  return axios<ListLoyaltyMembersResponse>({
    method: 'GET',
    url: '/loyalty/customers',
  });
};

export const issueLoyaltyRewardAccess = (membershipId: string): Promise<IssueLoyaltyRewardAccessResponse> => {
  return axios<IssueLoyaltyRewardAccessResponse>({
    method: 'POST',
    url: `/loyalty/customers/${encodeURIComponent(membershipId)}/reward-access`,
  });
};

export const enrollLoyaltyMember = (payload: EnrollLoyaltyMemberPayload): Promise<EnrollLoyaltyMemberResponse> => {
  return axios<EnrollLoyaltyMemberResponse>({
    method: 'POST',
    url: '/loyalty/customers',
    data: payload,
  });
};

export const calculateLoyaltyPoints = (payload: CalculateLoyaltyPointsPayload): Promise<CalculateLoyaltyPointsResponse> => {
  return axios<CalculateLoyaltyPointsResponse>({
    method: 'POST',
    url: '/loyalty/points/calculate',
    data: payload,
  });
};

export const earnLoyaltyPoints = (payload: EarnLoyaltyPointsPayload): Promise<EarnLoyaltyPointsResponse> => {
  return axios<EarnLoyaltyPointsResponse>({
    method: 'POST',
    url: '/loyalty/points/earn',
    data: payload,
  });
};

export const listLoyaltyRewards = (): Promise<ListLoyaltyRewardsResponse> => {
  return axios<ListLoyaltyRewardsResponse>({
    method: 'GET',
    url: '/loyalty/rewards',
  });
};

export const createLoyaltyReward = (payload: CreateLoyaltyRewardPayload): Promise<CreateLoyaltyRewardResponse> => {
  return axios<CreateLoyaltyRewardResponse>({
    method: 'POST',
    url: '/loyalty/rewards',
    data: payload,
  });
};

export const redeemLoyaltyReward = (payload: RedeemLoyaltyRewardPayload): Promise<RedeemLoyaltyRewardResponse> => {
  return axios<RedeemLoyaltyRewardResponse>({
    method: 'POST',
    url: '/loyalty/rewards/redeem',
    data: payload,
  });
};

export const verifyLoyaltyRewardClaim = (claimToken: string): Promise<LoyaltyRewardClaimVerificationResponse> => {
  return axios<LoyaltyRewardClaimVerificationResponse>({
    method: 'POST',
    url: '/loyalty/rewards/claim/verify',
    data: { claim_token: claimToken },
  });
};

export const redeemLoyaltyRewardClaim = (
  claimToken: string,
  purchaseAmount: number,
  idempotencyKey: string,
): Promise<RedeemCustomerRewardClaimResponse> => {
  return axios<RedeemCustomerRewardClaimResponse>({
    method: 'POST',
    url: '/loyalty/rewards/claim/redeem',
    headers: { 'Idempotency-Key': idempotencyKey },
    data: { claim_token: claimToken, purchase_amount: purchaseAmount },
  });
};

export const getMemberPointTransactions = (membershipId: string): Promise<MemberPointTransactionsResponse> => {
  return axios<MemberPointTransactionsResponse>({
    method: 'GET',
    url: `/loyalty/customers/${encodeURIComponent(membershipId)}/transactions`,
  });
};

export const getLoyaltyRedemptions = (): Promise<LoyaltyRedemptionsResponse> => {
  return axios<LoyaltyRedemptionsResponse>({
    method: 'GET',
    url: '/loyalty/redemptions',
  });
};
