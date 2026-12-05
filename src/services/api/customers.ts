import type { CrmCustomer, CrmDashboardData, CustomerFollowup } from '@/features/customer/types';
import axios from './httpRequest';

export type { CrmCustomer, CrmDashboardData, CustomerFollowup };

export const getCrmDashboard = () =>
  axios<{ success: boolean; data: CrmDashboardData }>({ method: 'GET', url: '/customers/dashboard' });

export const listCrmCustomers = (params?: { group?: string; search?: string; page?: number; limit?: number }) =>
  axios<{ success: boolean; data: { customers: CrmCustomer[]; pagination: { page: number; limit: number; total: number } } }>({
    method: 'GET',
    url: '/customers',
    params,
  });

export const createCrmCustomer = (payload: {
  full_name: string;
  mobile_number: string;
  email?: string;
  customer_group?: 'new' | 'regular' | 'vip';
}) =>
  axios<{ success: boolean; message: string; data: { id: string; customer_code: string } }>({
    method: 'POST',
    url: '/customers',
    data: payload,
  });

export const getCrmCustomerDetails = (id: string) =>
  axios<{
    success: boolean;
    data: CrmCustomer & {
      notes: Array<{ id: string; note: string; createdAt: string }>;
      followups: CustomerFollowup[];
    };
  }>({ method: 'GET', url: `/customers/${encodeURIComponent(id)}` });

export const addCrmCustomerNote = (id: string, note: string) =>
  axios<{ success: boolean; data: { id: string; note: string; createdAt: string } }>({
    method: 'POST',
    url: `/customers/${encodeURIComponent(id)}/notes`,
    data: { note },
  });

export const listCrmFollowups = () =>
  axios<{ success: boolean; data: CustomerFollowup[] }>({ method: 'GET', url: '/customer-followups' });

export const createCrmFollowup = (payload: { customer_id: string; title: string; reminder_at?: string }) =>
  axios<{ success: boolean; data: { followup_id: string } }>({
    method: 'POST',
    url: '/customer-followups',
    data: payload,
  });

export const updateCrmFollowupStatus = (id: string, status: 'pending' | 'completed' | 'cancelled') =>
  axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/customer-followups/${encodeURIComponent(id)}`,
    data: { status },
  });

export const exportCrmCustomers = () =>
  axios<{ success: boolean; data: { filename: string; csv: string } }>({
    method: 'GET',
    url: '/customers/export',
  });
