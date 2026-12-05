import type { SubscriptionEligibility } from '@/features/plans/types';
import axios from './httpRequest';

export type { SubscriptionEligibility };

export const getSubscriptionPlans = () =>
  axios<{ success: boolean; currency: string; data: any[] }>({
    method: 'GET',
    url: '/subscriptions/plans',
  });

export const getPlanDetails = (planId: string) =>
  axios<{ success: boolean; data: any }>({
    method: 'GET',
    url: `/subscriptions/plans/${encodeURIComponent(planId)}`,
  });

export const getCurrentSubscription = () =>
  axios<{ success: boolean; data: any }>({
    method: 'GET',
    url: '/subscriptions/current',
  });

export const getSubscriptionUsage = () =>
  axios<{
    success: boolean;
    data: {
      plan_name?: string;
      qr_codes_used?: number;
      qr_limit?: number;
      qr_remaining?: number;
    };
  }>({
    method: 'GET',
    url: '/subscriptions/usage',
  });

export const checkQrEligibility = () =>
  axios<{ success: boolean; data: SubscriptionEligibility }>({
    method: 'GET',
    url: '/subscriptions/eligibility',
    params: { action: 'create_qr' },
  });

export const upgradeSubscription = (planId: string) =>
  axios<{ success: boolean; message: string; data: any }>({
    method: 'POST',
    url: '/subscriptions/upgrade',
    data: { planId },
  });

export const cancelSubscription = () =>
  axios<{ success: boolean; message: string; data: { auto_renew: boolean; status: string; access_until: string | null } }>({
    method: 'POST',
    url: '/subscriptions/cancel',
  });

export const createCheckout = (planId: string, billingCycle: 'monthly' | 'yearly', provider = 'razorpay') =>
  axios<{ success: boolean; data: any }>({
    method: 'POST',
    url: '/subscriptions/checkout',
    data: { plan_id: planId, billing_cycle: billingCycle, provider },
  });

export const getCheckoutStatus = (checkoutId: string) =>
  axios<{
    success: boolean;
    data: {
      checkout_id: string;
      status: 'creating' | 'pending' | 'paid' | 'expired' | 'cancelled' | 'failed';
      subscription_status: string;
      payment_verified: boolean;
      payment_id: string;
      plan_id: string;
      amount_paise: number;
      qr_limit?: number;
      qr_used?: number;
      qr_remaining?: number;
      can_create_qr?: boolean;
    };
  }>({ method: 'GET', url: `/subscriptions/checkout/${encodeURIComponent(checkoutId)}` });

export const verifyPayment = (payload: {
  checkout_id: string;
  plan_id: string;
  razorpay_payment_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature?: string;
}) =>
  axios<{ success: boolean; message: string; data: any }>({
    method: 'POST',
    url: '/payments/verify',
    data: payload,
  });

export const getPaymentHistory = () =>
  axios<{ success: boolean; data: any[] }>({
    method: 'GET',
    url: '/payments/history',
  });

export const getPaymentDetails = (paymentId: string) =>
  axios<{ success: boolean; data: any }>({
    method: 'GET',
    url: `/payments/${encodeURIComponent(paymentId)}`,
  });

export const getInvoices = () =>
  axios<{ success: boolean; data: any[] }>({
    method: 'GET',
    url: '/payments/invoices',
  });

export const getSubscriptionHistory = () =>
  axios<{ success: boolean; data: any[] }>({
    method: 'GET',
    url: '/subscriptions/history',
  });

export const restorePurchases = () =>
  axios<{ success: boolean; message: string; data: any }>({
    method: 'POST',
    url: '/subscriptions/restore',
  });

export const getInvoiceDetails = (id: string) =>
  axios<{ success: boolean; data: any }>({
    method: 'GET',
    url: `/payments/invoices/${encodeURIComponent(id)}`,
  });

export const getSubscriptionPreferences = () =>
  axios<{ success: boolean; data: { renewal_reminders: boolean; expiry_notifications: boolean; payment_notifications: boolean } }>({
    method: 'GET',
    url: '/subscriptions/preferences',
  });

export const updateSubscriptionPreferences = (prefs: {
  renewal_reminders: boolean;
  expiry_notifications: boolean;
  payment_notifications: boolean;
}) =>
  axios<{ success: boolean; data: any }>({
    method: 'PATCH',
    url: '/subscriptions/preferences',
    data: prefs,
  });
