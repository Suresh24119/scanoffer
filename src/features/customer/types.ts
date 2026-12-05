export interface CrmCustomer {
  id: string;
  customerCode: string;
  fullName: string;
  mobileE164: string;
  mobile_number_masked: string;
  email: string;
  customerGroup: 'new' | 'regular' | 'vip';
  totalPurchases: number;
  lifetimeOrderValue: number;
  lastPurchaseAt: string;
  status: string;
  createdAt: string;
}

export interface CrmDashboardData {
  business_name: string;
  total_customers: number;
  active_customers: number;
  vip_customers: number;
  repeat_customers: number;
  new_customers: number;
  pending_followups: number;
}

export interface CustomerFollowup {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  reminderAt: string;
  priority: string;
  status: 'pending' | 'completed' | 'cancelled';
}
