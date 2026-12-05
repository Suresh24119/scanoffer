export interface AdminUser {
  id?: string;
  full_name: string;
  email: string;
  role_key: string;
  is_root?: boolean;
}

export interface AdminAuthStatusResponse {
  success: boolean;
  data: {
    needs_setup: boolean;
  };
}

export interface AdminAuthResponse {
  success: boolean;
  token: string;
  admin: AdminUser;
}

export interface AdminLoginPayload {
  email: string;
  password: string;
}

export interface AdminSetupPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface AdminApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface AdminMerchant {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: string;
  plan: string;
  businessCount: number;
  qrCount: number;
  businessName?: string;
  createdAt: string;
}

export interface AdminBusiness {
  id: string;
  name: string;
  category: string;
  location: string;
  ownerEmail: string;
  qrCount: number;
  createdAt: string;
}

export interface AdminQrCode {
  id: string;
  publicId: string;
  title: string;
  status: string;
  moderationStatus: string;
  contentType: string;
  destination?: string;
  description?: string;
  businessName: string;
  ownerEmail?: string;
  ownerName?: string;
  totalScans: number;
  createdAt?: string;
}

export interface AdminMenu {
  id: string;
  name: string;
  description?: string;
  currency: string;
  language?: string;
  status: string;
  qrCodeId?: string;
  businessName: string;
  ownerEmail?: string;
  categoryCount: number;
  itemCount: number;
  createdAt: string;
}

export interface AdminMenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  salePrice?: number | null;
  foodType: string;
  isAvailable: boolean | number;
  categoryName?: string;
}

export interface AdminMenuItemsData {
  menu: { id: string; name: string; currency: string };
  categories: Array<{ id: string; name: string }>;
  items: AdminMenuItem[];
}

export interface AdminProduct {
  id: string;
  name: string;
  description?: string;
  price: number;
  salePrice: number;
  category: string;
  stock: number;
  isAvailable: boolean;
  businessName: string;
  ownerEmail?: string;
  createdAt: string;
}

export interface AdminCoupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxRedemptions: number;
  usedCount: number;
  expiresAt?: string;
  isActive: boolean;
  businessName: string;
  ownerEmail?: string;
  createdAt: string;
}

export interface AdminCustomer {
  id: string;
  customerCode: string;
  fullName: string;
  mobile: string;
  email?: string;
  customerGroup: string;
  totalPurchases: number;
  lifetimeValue: number;
  status: string;
  businessName: string;
  ownerEmail?: string;
  createdAt: string;
}

export interface AdminPlan {
  id: string;
  name: string;
  monthlyPrice?: number;
  yearlyPrice?: number;
  priceMonthlyInr?: number;
  qrLimit: number;
  productLimit: number;
  menuLimit: number;
  categoriesPerMenu: number;
  itemsPerMenu: number;
  shopLimit: number;
  scanLimit: number;
  features?: Record<string, boolean | number>;
}

export interface AdminPayment {
  id: string;
  userId: string;
  merchantEmail?: string;
  planId: string;
  amount: number;
  currency: string;
  provider?: string;
  status: string;
  createdAt: string;
}

export interface AdminRevenue {
  currency: string;
  mrr: number;
  arr: number;
  paid_subscribers: number;
  gross_collections: number;
}

export interface AdminTicket {
  id: string;
  userId: string;
  merchantEmail?: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface AdminFeatureFlag {
  id: string;
  featureKey: string;
  label: string;
  isEnabled: boolean;
  version: number;
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  adminEmail?: string;
  action: string;
  resourceType: string;
  resourceId: string;
  reason?: string;
  createdAt: string;
}

export interface AdminSystemHealth {
  status: string;
  db_latency_ms: number;
  api_uptime_seconds: number;
}

export interface AdminDashboardData {
  total_merchants: number;
  active_merchants: number;
  suspended_merchants: number;
  paid_subscribers: number;
  total_businesses: number;
  total_qr_codes: number;
  total_menus: number;
  total_products: number;
  total_customers: number;
  period_qr_visits: number;
  open_support_tickets: number;
  finance: {
    currency: string;
    gross_collections: number;
  };
  recent_merchants: AdminMerchant[];
  recent_qrs: AdminQrCode[];
}

export interface AdminMerchantDetails {
  merchant_id: string;
  full_name: string;
  email: string;
  phone?: string;
  status: string;
  created_at: string;
  subscription: {
    plan: string;
    status: string;
    billingInterval: string;
  };
  businesses: AdminBusiness[];
  qr_codes: AdminQrCode[];
  qr_used: number;
  menu_count: number;
  product_count: number;
  customer_count: number;
  menus: any[];
  products: any[];
  coupons: any[];
  customers: any[];
  offers: any[];
  loyalty_programs: any[];
  staff: any[];
  scan_history: any[];
  notifications: any[];
  payments: any[];
}

export interface AdminModulesOverview {
  offers: any[];
  loyalty_programs: any[];
  staff_members: any[];
  scan_history: any[];
  notifications: any[];
}

export interface CreateAdminQrPayload {
  businessId: string;
  title: string;
  contentType: string;
  destination?: string;
  description?: string;
}

export interface UpdateAdminQrPayload {
  title: string;
  contentType: string;
  destination?: string;
  description?: string;
}

export interface CreateAdminMenuPayload {
  businessId: string;
  name: string;
  description?: string;
  currency?: string;
}

export interface UpdateAdminMenuPayload {
  name: string;
  description?: string;
  currency?: string;
}

export interface CreateAdminMenuItemPayload {
  name: string;
  price: number;
  salePrice?: number | null;
  foodType?: string;
  categoryName?: string;
  description?: string;
}

export interface UpdateAdminMenuItemPayload {
  name: string;
  price: number;
  salePrice?: number | null;
  foodType?: string;
  description?: string;
  isAvailable?: boolean;
}

export interface CreateAdminProductPayload {
  businessId: string;
  name: string;
  sku?: string;
  category?: string;
  price: number;
  salePrice?: number;
  stock?: number;
  description?: string;
}

export interface UpdateAdminProductPayload {
  name: string;
  category?: string;
  price: number;
  salePrice?: number;
  stock?: number;
  description?: string;
}

export interface CreateAdminCouponPayload {
  businessId: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxRedemptions?: number;
  expiresAt?: string;
}

export interface UpdateAdminCouponPayload {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxRedemptions?: number;
  isActive?: boolean;
}

export type RootPlatformTypeGroup = 'qr_type' | 'business_type' | 'more_type';

export interface RootPlatformType {
  id: string;
  groupKey: RootPlatformTypeGroup;
  typeKey: string;
  label: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateRootPlatformTypePayload {
  groupKey: RootPlatformTypeGroup;
  label: string;
  typeKey?: string;
  description?: string;
}

export interface RootUserOverview {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  status: string;
  createdAt: string;
  planId: string;
  planStatus: string;
  currentPeriodEnd?: string;
  isPlanExpired: boolean;
  daysOverdue: number;
  businessCount: number;
  qrCount: number;
  blockedQrCount: number;
  totalScans: number;
  menuCount: number;
  productCount: number;
  customerCount: number;
  qrCodes: Array<{
    id: string;
    title: string;
    publicId: string;
    moderationStatus: string;
    totalScans: number;
  }>;
}

export interface RootUsersOverviewResponse {
  autoBlockedNow: number;
  users: RootUserOverview[];
}
