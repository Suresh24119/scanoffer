import { getAdminToken, request, setAdminToken } from './httpClient';
import type {
  AdminApiResponse,
  AdminAuditLog,
  AdminAuthResponse,
  AdminAuthStatusResponse,
  AdminBusiness,
  AdminCoupon,
  AdminCustomer,
  AdminDashboardData,
  AdminFeatureFlag,
  AdminLoginPayload,
  AdminMenu,
  AdminMenuItemsData,
  AdminMerchant,
  AdminMerchantDetails,
  AdminModulesOverview,
  AdminPayment,
  AdminPlan,
  AdminProduct,
  AdminQrCode,
  AdminRevenue,
  AdminSetupPayload,
  AdminSystemHealth,
  AdminTicket,
  AdminUser,
  CreateAdminCouponPayload,
  CreateAdminMenuItemPayload,
  CreateAdminMenuPayload,
  CreateAdminProductPayload,
  CreateAdminQrPayload,
  CreateRootPlatformTypePayload,
  RootPlatformType,
  RootUsersOverviewResponse,
  UpdateAdminCouponPayload,
  UpdateAdminMenuItemPayload,
  UpdateAdminMenuPayload,
  UpdateAdminProductPayload,
  UpdateAdminQrPayload,
} from '../../types/admin';

export { getAdminToken, setAdminToken };

export const getAdminAuthStatus = () => request<AdminAuthStatusResponse>('/auth/status');
export const getAdminMe = () => request<AdminApiResponse<AdminUser>>('/auth/me');
export const setupAdmin = (body: AdminSetupPayload) =>
  request<AdminAuthResponse>('/auth/setup', { method: 'POST', body: JSON.stringify(body) });
export const loginAdmin = (body: AdminLoginPayload) =>
  request<AdminAuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) });

export const getAdminDashboard = () => request<AdminApiResponse<AdminDashboardData>>('/dashboard');
export const getAdminMerchants = (search = '') =>
  request<AdminApiResponse<AdminMerchant[]>>(`/merchants?search=${encodeURIComponent(search)}`);
export const getAdminMerchantDetails = (id: string) =>
  request<AdminApiResponse<AdminMerchantDetails>>(`/merchants/${encodeURIComponent(id)}`);
export const updateAdminMerchantStatus = (id: string, status: 'active' | 'suspended', reason: string) =>
  request<{ success: boolean }>(`/merchants/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason }),
  });

export const getAdminBusinesses = () => request<AdminApiResponse<AdminBusiness[]>>('/businesses');
export const getAdminRevenue = () => request<AdminApiResponse<AdminRevenue>>('/analytics/revenue');

export const getAdminQrs = () => request<AdminApiResponse<AdminQrCode[]>>('/qr');
export const createAdminQr = (body: CreateAdminQrPayload) =>
  request<AdminApiResponse<AdminQrCode>>('/qr', { method: 'POST', body: JSON.stringify(body) });
export const updateAdminQr = (id: string, body: UpdateAdminQrPayload) =>
  request<{ success: boolean }>(`/qr/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
export const deleteAdminQr = (id: string) =>
  request<{ success: boolean }>(`/qr/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const blockAdminQr = (id: string, reason: string) =>
  request<{ success: boolean }>(`/qr/${encodeURIComponent(id)}/block`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
export const unblockAdminQr = (id: string) =>
  request<{ success: boolean }>(`/qr/${encodeURIComponent(id)}/unblock`, { method: 'POST' });

export const getAdminMenus = (search = '') =>
  request<AdminApiResponse<AdminMenu[]>>(`/menus?search=${encodeURIComponent(search)}`);
export const createAdminMenu = (body: CreateAdminMenuPayload) =>
  request<AdminApiResponse<AdminMenu>>('/menus', { method: 'POST', body: JSON.stringify(body) });
export const updateAdminMenu = (id: string, body: UpdateAdminMenuPayload) =>
  request<{ success: boolean }>(`/menus/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
export const deleteAdminMenu = (id: string) =>
  request<{ success: boolean }>(`/menus/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const getAdminMenuItems = (menuId: string) =>
  request<AdminApiResponse<AdminMenuItemsData>>(`/menus/${encodeURIComponent(menuId)}/items`);
export const addAdminMenuItem = (menuId: string, body: CreateAdminMenuItemPayload) =>
  request<AdminApiResponse<AdminMenuItemsData['items'][number]>>(`/menus/${encodeURIComponent(menuId)}/items`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const updateAdminMenuItem = (menuId: string, itemId: string, body: UpdateAdminMenuItemPayload) =>
  request<{ success: boolean }>(`/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
export const deleteAdminMenuItem = (menuId: string, itemId: string) =>
  request<{ success: boolean }>(`/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
export const updateAdminMenuStatus = (id: string, status: 'active' | 'inactive') =>
  request<{ success: boolean }>(`/menus/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const getAdminProducts = (search = '') =>
  request<AdminApiResponse<AdminProduct[]>>(`/products?search=${encodeURIComponent(search)}`);
export const createAdminProduct = (body: CreateAdminProductPayload) =>
  request<AdminApiResponse<AdminProduct>>('/products', { method: 'POST', body: JSON.stringify(body) });
export const updateAdminProduct = (id: string, body: UpdateAdminProductPayload) =>
  request<{ success: boolean }>(`/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
export const adjustAdminProductStock = (id: string, delta: number) =>
  request<AdminApiResponse<{ id: string; stock: number }>>(`/products/${encodeURIComponent(id)}/stock`, {
    method: 'PATCH',
    body: JSON.stringify({ delta }),
  });
export const deleteAdminProduct = (id: string) =>
  request<{ success: boolean }>(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const updateAdminProductAvailability = (id: string, is_available: boolean) =>
  request<{ success: boolean }>(`/products/${encodeURIComponent(id)}/availability`, {
    method: 'PATCH',
    body: JSON.stringify({ is_available }),
  });

export const getAdminCoupons = (search = '') =>
  request<AdminApiResponse<AdminCoupon[]>>(`/coupons?search=${encodeURIComponent(search)}`);
export const createAdminCoupon = (body: CreateAdminCouponPayload) =>
  request<AdminApiResponse<AdminCoupon>>('/coupons', { method: 'POST', body: JSON.stringify(body) });
export const updateAdminCoupon = (id: string, body: UpdateAdminCouponPayload) =>
  request<{ success: boolean }>(`/coupons/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
export const deleteAdminCoupon = (id: string) =>
  request<{ success: boolean }>(`/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const getAdminCustomers = (search = '') =>
  request<AdminApiResponse<AdminCustomer[]>>(`/customers?search=${encodeURIComponent(search)}`);
export const updateAdminCustomerStatus = (id: string, status: 'active' | 'inactive') =>
  request<{ success: boolean }>(`/customers/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const getAdminPlans = () => request<AdminApiResponse<AdminPlan[]>>('/plans');
export const demoActivateAdminPlan = (body: {
  userId?: string;
  customerEmail?: string;
  planId: string;
  billingCycle: 'monthly' | 'yearly';
  paymentMethod?: 'card' | 'upi' | 'netbanking';
}) =>
  request<AdminApiResponse<any>>('/plans/demo-subscribe', {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const getAdminPayments = () => request<AdminApiResponse<AdminPayment[]>>('/payments');
export const getAdminModules = () => request<AdminApiResponse<AdminModulesOverview>>('/modules');
export const getAdminTickets = () => request<AdminApiResponse<AdminTicket[]>>('/support/tickets');
export const updateAdminTicketStatus = (id: string, status: string) =>
  request<{ success: boolean }>(`/support/tickets/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
export const getAdminFeatureFlags = () => request<AdminApiResponse<AdminFeatureFlag[]>>('/feature-flags');
export const toggleAdminFeatureFlag = (id: string, is_enabled: boolean) =>
  request<{ success: boolean }>(`/feature-flags/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_enabled }),
  });
export const getAdminAuditLogs = () => request<AdminApiResponse<AdminAuditLog[]>>('/audit-logs');
export const getAdminSystemHealth = () => request<AdminApiResponse<AdminSystemHealth>>('/system/health');

export const getRootPlatformTypes = () => request<AdminApiResponse<RootPlatformType[]>>('/root/types');
export const createRootPlatformType = (body: CreateRootPlatformTypePayload) =>
  request<AdminApiResponse<RootPlatformType>>('/root/types', { method: 'POST', body: JSON.stringify(body) });
export const toggleRootPlatformType = (id: string, isActive: boolean) =>
  request<AdminApiResponse<{ id: string; isActive: boolean }>>(`/root/types/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
export const deleteRootPlatformType = (id: string) =>
  request<{ success: boolean }>(`/root/types/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const getRootUsersOverview = () => request<AdminApiResponse<RootUsersOverviewResponse>>('/root/users-overview');
export const triggerAutoBlockExpired = () =>
  request<AdminApiResponse<{ blockedCount: number }>>('/root/auto-block-expired', { method: 'POST' });

export const adminApi = {
  authStatus: getAdminAuthStatus,
  me: getAdminMe,
  setup: setupAdmin,
  login: loginAdmin,
  dashboard: getAdminDashboard,
  merchants: getAdminMerchants,
  merchantDetails: getAdminMerchantDetails,
  businesses: getAdminBusinesses,
  revenue: getAdminRevenue,
  setMerchantStatus: updateAdminMerchantStatus,
  qrs: getAdminQrs,
  createQr: createAdminQr,
  updateQr: updateAdminQr,
  deleteQr: deleteAdminQr,
  blockQr: blockAdminQr,
  unblockQr: unblockAdminQr,
  menus: getAdminMenus,
  createMenu: createAdminMenu,
  updateMenu: updateAdminMenu,
  deleteMenu: deleteAdminMenu,
  menuItems: getAdminMenuItems,
  addMenuItem: addAdminMenuItem,
  updateMenuItem: updateAdminMenuItem,
  deleteMenuItem: deleteAdminMenuItem,
  setMenuStatus: updateAdminMenuStatus,
  products: getAdminProducts,
  createProduct: createAdminProduct,
  updateProduct: updateAdminProduct,
  adjustProductStock: adjustAdminProductStock,
  deleteProduct: deleteAdminProduct,
  setProductAvailability: updateAdminProductAvailability,
  coupons: getAdminCoupons,
  createCoupon: createAdminCoupon,
  updateCoupon: updateAdminCoupon,
  deleteCoupon: deleteAdminCoupon,
  customers: getAdminCustomers,
  setCustomerStatus: updateAdminCustomerStatus,
  plans: getAdminPlans,
  payments: getAdminPayments,
  modules: getAdminModules,
  tickets: getAdminTickets,
  updateTicketStatus: updateAdminTicketStatus,
  featureFlags: getAdminFeatureFlags,
  toggleFeatureFlag: toggleAdminFeatureFlag,
  auditLogs: getAdminAuditLogs,
  health: getAdminSystemHealth,
};
