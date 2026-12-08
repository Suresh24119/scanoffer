import type { CrmCustomer, CrmDashboardData, CustomerFollowup } from '@/features/customer/types';

export * from '@/features/customer/types';

export interface CrmDashboardResponse {
  success: boolean;
  data: CrmDashboardData;
}

export interface ListCrmCustomersParams {
  group?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ListCrmCustomersResponse {
  success: boolean;
  data: {
    customers: CrmCustomer[];
    pagination: {
      page: number;
      limit: number;
      total: number;
    };
  };
}

export interface CreateCrmCustomerPayload {
  full_name: string;
  mobile_number: string;
  email?: string;
  customer_group?: 'new' | 'regular' | 'vip';
}

export interface CreateCrmCustomerResponse {
  success: boolean;
  message: string;
  data: {
    id: string;
    customer_code: string;
  };
}

export interface CrmCustomerNote {
  id: string;
  note: string;
  createdAt: string;
}

export interface CrmCustomerDetailsResponse {
  success: boolean;
  data: CrmCustomer & {
    notes: CrmCustomerNote[];
    followups: CustomerFollowup[];
  };
}

export interface AddCrmCustomerNoteResponse {
  success: boolean;
  data: CrmCustomerNote;
}

export interface ListCrmFollowupsResponse {
  success: boolean;
  data: CustomerFollowup[];
}

export interface CreateCrmFollowupPayload {
  customer_id: string;
  title: string;
  reminder_at?: string;
}

export interface CreateCrmFollowupResponse {
  success: boolean;
  data: {
    followup_id: string;
  };
}

export interface UpdateCrmFollowupStatusResponse {
  success: boolean;
}

export interface ExportCrmCustomersResponse {
  success: boolean;
  data: {
    filename: string;
    csv: string;
  };
}
