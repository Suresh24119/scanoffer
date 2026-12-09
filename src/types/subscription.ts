import type { SubscriptionEligibility } from '@/features/plans/types';

export * from '@/features/plans/types';

export interface SubscriptionPlansResponse {
  success: boolean;
  currency: string;
  payment_providers?: { razorpay?: boolean };
  data: any[];
}

export interface SubscriptionDataResponse<T = any> {
  success: boolean;
  data: T;
}

export interface SubscriptionMessageResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
}

export interface SubscriptionUsageResponse {
  success: boolean;
  data: {
    plan_name?: string;
    qr_codes_used?: number;
    qr_limit?: number;
    qr_remaining?: number;
  };
}

export interface QrEligibilityResponse {
  success: boolean;
  data: SubscriptionEligibility;
}

export interface CancelSubscriptionResponse {
  success: boolean;
  message: string;
  data: {
    auto_renew: boolean;
    status: string;
    access_until: string | null;
  };
}

export interface CheckoutStatusResponse {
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
}

export interface VerifyPaymentPayload {
  checkout_id: string;
  plan_id: string;
  razorpay_payment_id?: string;
  razorpay_subscription_id?: string;
  razorpay_signature?: string;
}

export interface SubscriptionPreferences {
  renewal_reminders: boolean;
  expiry_notifications: boolean;
  payment_notifications: boolean;
}
