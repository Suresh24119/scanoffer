export type BillingCadence = 'monthly' | 'yearly';

export interface PlanTier {
  id: string;
  name: string;
  priceMonthly: string;
  priceYearly: string;
  qrLimit: string;
  isPopular?: boolean;
  features: string[];
}

export interface SubscriptionEligibility {
  allowed: boolean;
  show_upgrade_modal: boolean;
  reason: string | null;
  message: string | null;
  plan_id: string;
  plan_name: string;
  qr_limit: number;
  qr_used: number;
  qr_remaining: number;
  usage_percentage?: number;
  recommended_plan?: string;
}
