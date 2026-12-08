import type {
  CancelSubscriptionResponse,
  CheckoutStatusResponse,
  QrEligibilityResponse,
  SubscriptionDataResponse,
  SubscriptionMessageResponse,
  SubscriptionPlansResponse,
  SubscriptionPreferences,
  SubscriptionUsageResponse,
  VerifyPaymentPayload,
} from '@/types/subscription';
import axios from '@/services/api/httpRequest';

export const getSubscriptionPlans = (): Promise<SubscriptionPlansResponse> => {
  return axios<SubscriptionPlansResponse>({
    method: 'GET',
    url: '/subscriptions/plans',
  });
};

export const getPlanDetails = (planId: string): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'GET',
    url: `/subscriptions/plans/${encodeURIComponent(planId)}`,
  });
};

export const getCurrentSubscription = (): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'GET',
    url: '/subscriptions/current',
  });
};

export const getSubscriptionUsage = (): Promise<SubscriptionUsageResponse> => {
  return axios<SubscriptionUsageResponse>({
    method: 'GET',
    url: '/subscriptions/usage',
  });
};

export const checkQrEligibility = (): Promise<QrEligibilityResponse> => {
  return axios<QrEligibilityResponse>({
    method: 'GET',
    url: '/subscriptions/eligibility',
    params: { action: 'create_qr' },
  });
};

export const upgradeSubscription = (planId: string): Promise<SubscriptionMessageResponse> => {
  return axios<SubscriptionMessageResponse>({
    method: 'POST',
    url: '/subscriptions/upgrade',
    data: { planId },
  });
};

export const cancelSubscription = (): Promise<CancelSubscriptionResponse> => {
  return axios<CancelSubscriptionResponse>({
    method: 'POST',
    url: '/subscriptions/cancel',
  });
};

export const createCheckout = (planId: string, billingCycle: 'monthly' | 'yearly', provider = 'razorpay'): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'POST',
    url: '/subscriptions/checkout',
    data: { plan_id: planId, billing_cycle: billingCycle, provider },
  });
};

export const getCheckoutStatus = (checkoutId: string): Promise<CheckoutStatusResponse> => {
  return axios<CheckoutStatusResponse>({
    method: 'GET',
    url: `/subscriptions/checkout/${encodeURIComponent(checkoutId)}`,
  });
};

export const verifyPayment = (payload: VerifyPaymentPayload): Promise<SubscriptionMessageResponse> => {
  return axios<SubscriptionMessageResponse>({
    method: 'POST',
    url: '/payments/verify',
    data: payload,
  });
};

export const getPaymentHistory = (): Promise<SubscriptionDataResponse<any[]>> => {
  return axios<SubscriptionDataResponse<any[]>>({
    method: 'GET',
    url: '/payments/history',
  });
};

export const getPaymentDetails = (paymentId: string): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'GET',
    url: `/payments/${encodeURIComponent(paymentId)}`,
  });
};

export const getInvoices = (): Promise<SubscriptionDataResponse<any[]>> => {
  return axios<SubscriptionDataResponse<any[]>>({
    method: 'GET',
    url: '/payments/invoices',
  });
};

export const getSubscriptionHistory = (): Promise<SubscriptionDataResponse<any[]>> => {
  return axios<SubscriptionDataResponse<any[]>>({
    method: 'GET',
    url: '/subscriptions/history',
  });
};

export const restorePurchases = (): Promise<SubscriptionMessageResponse> => {
  return axios<SubscriptionMessageResponse>({
    method: 'POST',
    url: '/subscriptions/restore',
  });
};

export const getInvoiceDetails = (id: string): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'GET',
    url: `/payments/invoices/${encodeURIComponent(id)}`,
  });
};

export const getSubscriptionPreferences = (): Promise<SubscriptionDataResponse<SubscriptionPreferences>> => {
  return axios<SubscriptionDataResponse<SubscriptionPreferences>>({
    method: 'GET',
    url: '/subscriptions/preferences',
  });
};

export const updateSubscriptionPreferences = (prefs: SubscriptionPreferences): Promise<SubscriptionDataResponse> => {
  return axios<SubscriptionDataResponse>({
    method: 'PATCH',
    url: '/subscriptions/preferences',
    data: prefs,
  });
};
