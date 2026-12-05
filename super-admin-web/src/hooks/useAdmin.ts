import { useCallback, useEffect, useState } from 'react';
import {
  addAdminMenuItem,
  adjustAdminProductStock,
  blockAdminQr,
  createAdminCoupon,
  createAdminMenu,
  createAdminProduct,
  createAdminQr,
  deleteAdminCoupon,
  deleteAdminMenu,
  deleteAdminMenuItem,
  deleteAdminProduct,
  deleteAdminQr,
  getAdminAuditLogs,
  getAdminAuthStatus,
  getAdminBusinesses,
  getAdminCoupons,
  getAdminCustomers,
  getAdminDashboard,
  getAdminFeatureFlags,
  getAdminMe,
  getAdminMenuItems,
  getAdminMenus,
  getAdminMerchantDetails,
  getAdminMerchants,
  getAdminModules,
  getAdminPayments,
  getAdminPlans,
  getAdminProducts,
  getAdminQrs,
  getAdminRevenue,
  getAdminSystemHealth,
  getAdminTickets,
  loginAdmin,
  setAdminToken,
  setupAdmin,
  toggleAdminFeatureFlag,
  unblockAdminQr,
  updateAdminCoupon,
  updateAdminCustomerStatus,
  updateAdminMenu,
  updateAdminMenuItem,
  updateAdminMenuStatus,
  updateAdminMerchantStatus,
  updateAdminProduct,
  updateAdminProductAvailability,
  updateAdminQr,
  updateAdminTicketStatus,
} from '../services/api/admin';
import type {
  AdminLoginPayload,
  AdminSetupPayload,
  CreateAdminCouponPayload,
  CreateAdminMenuItemPayload,
  CreateAdminMenuPayload,
  CreateAdminProductPayload,
  CreateAdminQrPayload,
  UpdateAdminCouponPayload,
  UpdateAdminMenuItemPayload,
  UpdateAdminMenuPayload,
  UpdateAdminProductPayload,
  UpdateAdminQrPayload,
} from '../types/admin';

// ==========================================
// 1. Key Factory
// ==========================================
export const adminKeys = {
  all: ['admin'] as const,
  authStatus: () => [...adminKeys.all, 'authStatus'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  dashboard: () => [...adminKeys.all, 'dashboard'] as const,
  merchants: (search = '') => [...adminKeys.all, 'merchants', search] as const,
  merchantDetails: (id: string) => [...adminKeys.all, 'merchant', id] as const,
  businesses: () => [...adminKeys.all, 'businesses'] as const,
  qrs: () => [...adminKeys.all, 'qrs'] as const,
  menus: (search = '') => [...adminKeys.all, 'menus', search] as const,
  menuItems: (menuId: string) => [...adminKeys.all, 'menuItems', menuId] as const,
  products: (search = '') => [...adminKeys.all, 'products', search] as const,
  coupons: (search = '') => [...adminKeys.all, 'coupons', search] as const,
  customers: (search = '') => [...adminKeys.all, 'customers', search] as const,
  modules: () => [...adminKeys.all, 'modules'] as const,
  plans: () => [...adminKeys.all, 'plans'] as const,
  billing: () => [...adminKeys.all, 'billing'] as const,
  tickets: () => [...adminKeys.all, 'tickets'] as const,
  flags: () => [...adminKeys.all, 'flags'] as const,
  auditLogs: () => [...adminKeys.all, 'auditLogs'] as const,
  health: () => [...adminKeys.all, 'health'] as const,
};

function useAdminMutation<TArgs extends any[], TResult>(fn: (...args: TArgs) => Promise<TResult>) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutateAsync = useCallback(
    async (...args: TArgs): Promise<TResult> => {
      setIsPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (err: any) {
        const message = err?.message || 'Operation failed.';
        setError(message);
        throw err;
      } finally {
        setIsPending(false);
      }
    },
    [fn],
  );

  return { mutateAsync, isPending, error };
}

function useAdminQuery<T>(fetcher: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetcher();
      setData(res);
      return res;
    } catch (err: any) {
      setError(err?.message || 'Failed to load data.');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [fetcher]);

  useEffect(() => {
    if (enabled) {
      void refetch();
    }
  }, [enabled, refetch]);

  return { data, isLoading, error, refetch };
}

// ==========================================
// 2. Auth Hooks
// ==========================================
export function useAdminAuthStatus() {
  return useAdminQuery(useCallback(() => getAdminAuthStatus(), []));
}

export function useAdminMe(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminMe(), []), enabled);
}

export function useAdminLogin() {
  return useAdminMutation(async (payload: AdminLoginPayload) => {
    const res = await loginAdmin(payload);
    setAdminToken(res.token);
    return res;
  });
}

export function useAdminSetup() {
  return useAdminMutation(async (payload: AdminSetupPayload) => {
    const res = await setupAdmin(payload);
    setAdminToken(res.token);
    return res;
  });
}

// ==========================================
// 3. Query Hooks
// ==========================================
export function useAdminDashboard(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminDashboard(), []), enabled);
}

export function useAdminMerchants(search = '', enabled = true) {
  return useAdminQuery(useCallback(() => getAdminMerchants(search), [search]), enabled);
}

export function useAdminMerchantDetails() {
  return useAdminMutation((id: string) => getAdminMerchantDetails(id));
}

export function useAdminBusinesses(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminBusinesses(), []), enabled);
}

export function useAdminQrs(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminQrs(), []), enabled);
}

export function useAdminMenus(search = '', enabled = true) {
  return useAdminQuery(useCallback(() => getAdminMenus(search), [search]), enabled);
}

export function useAdminMenuItems() {
  return useAdminMutation((menuId: string) => getAdminMenuItems(menuId));
}

export function useAdminProducts(search = '', enabled = true) {
  return useAdminQuery(useCallback(() => getAdminProducts(search), [search]), enabled);
}

export function useAdminCoupons(search = '', enabled = true) {
  return useAdminQuery(useCallback(() => getAdminCoupons(search), [search]), enabled);
}

export function useAdminCustomers(search = '', enabled = true) {
  return useAdminQuery(useCallback(() => getAdminCustomers(search), [search]), enabled);
}

export function useAdminModules(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminModules(), []), enabled);
}

export function useAdminPlans(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminPlans(), []), enabled);
}

export function useAdminBilling(enabled = true) {
  return useAdminQuery(
    useCallback(async () => {
      const [plans, payments, revenue] = await Promise.all([
        getAdminPlans(),
        getAdminPayments(),
        getAdminRevenue(),
      ]);
      return { plans: plans.data, payments: payments.data, revenue: revenue.data };
    }, []),
    enabled,
  );
}

export function useAdminTickets(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminTickets(), []), enabled);
}

export function useAdminFeatureFlags(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminFeatureFlags(), []), enabled);
}

export function useAdminAuditLogs(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminAuditLogs(), []), enabled);
}

export function useAdminSystemHealth(enabled = true) {
  return useAdminQuery(useCallback(() => getAdminSystemHealth(), []), enabled);
}

// ==========================================
// 4. Mutation Hooks
// ==========================================
export const useUpdateMerchantStatus = () =>
  useAdminMutation((id: string, status: 'active' | 'suspended', reason: string) =>
    updateAdminMerchantStatus(id, status, reason),
  );

export const useCreateAdminQr = () => useAdminMutation((body: CreateAdminQrPayload) => createAdminQr(body));
export const useUpdateAdminQr = () =>
  useAdminMutation((id: string, body: UpdateAdminQrPayload) => updateAdminQr(id, body));
export const useDeleteAdminQr = () => useAdminMutation((id: string) => deleteAdminQr(id));
export const useBlockAdminQr = () => useAdminMutation((id: string, reason: string) => blockAdminQr(id, reason));
export const useUnblockAdminQr = () => useAdminMutation((id: string) => unblockAdminQr(id));

export const useCreateAdminMenu = () => useAdminMutation((body: CreateAdminMenuPayload) => createAdminMenu(body));
export const useUpdateAdminMenu = () =>
  useAdminMutation((id: string, body: UpdateAdminMenuPayload) => updateAdminMenu(id, body));
export const useDeleteAdminMenu = () => useAdminMutation((id: string) => deleteAdminMenu(id));
export const useSetAdminMenuStatus = () =>
  useAdminMutation((id: string, status: 'active' | 'inactive') => updateAdminMenuStatus(id, status));
export const useAddAdminMenuItem = () =>
  useAdminMutation((menuId: string, body: CreateAdminMenuItemPayload) => addAdminMenuItem(menuId, body));
export const useUpdateAdminMenuItem = () =>
  useAdminMutation((menuId: string, itemId: string, body: UpdateAdminMenuItemPayload) =>
    updateAdminMenuItem(menuId, itemId, body),
  );
export const useDeleteAdminMenuItem = () =>
  useAdminMutation((menuId: string, itemId: string) => deleteAdminMenuItem(menuId, itemId));

export const useCreateAdminProduct = () =>
  useAdminMutation((body: CreateAdminProductPayload) => createAdminProduct(body));
export const useUpdateAdminProduct = () =>
  useAdminMutation((id: string, body: UpdateAdminProductPayload) => updateAdminProduct(id, body));
export const useAdjustAdminProductStock = () =>
  useAdminMutation((id: string, delta: number) => adjustAdminProductStock(id, delta));
export const useDeleteAdminProduct = () => useAdminMutation((id: string) => deleteAdminProduct(id));
export const useSetAdminProductAvailability = () =>
  useAdminMutation((id: string, isAvailable: boolean) => updateAdminProductAvailability(id, isAvailable));

export const useCreateAdminCoupon = () => useAdminMutation((body: CreateAdminCouponPayload) => createAdminCoupon(body));
export const useUpdateAdminCoupon = () =>
  useAdminMutation((id: string, body: UpdateAdminCouponPayload) => updateAdminCoupon(id, body));
export const useDeleteAdminCoupon = () => useAdminMutation((id: string) => deleteAdminCoupon(id));

export const useSetAdminCustomerStatus = () =>
  useAdminMutation((id: string, status: 'active' | 'inactive') => updateAdminCustomerStatus(id, status));

export const useUpdateAdminTicketStatus = () =>
  useAdminMutation((id: string, status: string) => updateAdminTicketStatus(id, status));
export const useToggleAdminFeatureFlag = () =>
  useAdminMutation((id: string, isEnabled: boolean) => toggleAdminFeatureFlag(id, isEnabled));
