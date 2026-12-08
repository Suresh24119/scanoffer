import type {
  ClaimCustomerCouponResponse,
  CustomerRewardsResponse,
  IssueCustomerCouponTokenResponse,
  IssueCustomerRewardTokenResponse,
} from '@/types/customerRewards';
import axios from '@/services/api/httpRequest';

export const getCustomerRewards = (accessToken: string): Promise<CustomerRewardsResponse> => {
  return axios<CustomerRewardsResponse>({
    method: 'GET',
    url: '/customer/rewards',
    timeout: 15000,
    headers: {
      Accept: 'application/json',
      'X-Loyalty-Access': accessToken,
    },
  });
};

export const claimCustomerCoupon = (accessToken: string,couponId: string): Promise<ClaimCustomerCouponResponse> => {
  return axios<ClaimCustomerCouponResponse>({
    method: 'POST',
    url: `/customer/rewards/coupons/${encodeURIComponent(couponId)}/claim`,
    data: {},
    timeout: 15000,
    headers: { 'X-Loyalty-Access': accessToken },
  });
};

export const issueCustomerCouponToken = (accessToken: string,claimId: string): Promise<IssueCustomerCouponTokenResponse> => {
  return axios<IssueCustomerCouponTokenResponse>({
    method: 'POST',
    url: `/customer/rewards/coupons/${encodeURIComponent(claimId)}/token`,
    data: {},
    timeout: 15000,
    headers: { 'X-Loyalty-Access': accessToken },
  });
};

export const issueCustomerRewardToken = (accessToken: string, rewardId: string): Promise<IssueCustomerRewardTokenResponse> => {
  return axios<IssueCustomerRewardTokenResponse>({
    method: 'POST',
    url: `/customer/rewards/${encodeURIComponent(rewardId)}/token`,
    data: {},
    timeout: 15000,
    headers: { 'X-Loyalty-Access': accessToken },
  });
};
