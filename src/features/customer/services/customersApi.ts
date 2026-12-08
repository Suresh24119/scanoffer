import type {
  AddCrmCustomerNoteResponse,
  CreateCrmCustomerPayload,
  CreateCrmCustomerResponse,
  CreateCrmFollowupPayload,
  CreateCrmFollowupResponse,
  CrmCustomerDetailsResponse,
  CrmDashboardResponse,
  ExportCrmCustomersResponse,
  ListCrmCustomersParams,
  ListCrmCustomersResponse,
  ListCrmFollowupsResponse,
  UpdateCrmFollowupStatusResponse,
} from '@/types/customers';
import axios from '@/services/api/httpRequest';

export const getCrmDashboard = (): Promise<CrmDashboardResponse> => {
  return axios<CrmDashboardResponse>({
    method: 'GET',
    url: '/customers/dashboard',
  });
};

export const listCrmCustomers = (params?: ListCrmCustomersParams): Promise<ListCrmCustomersResponse> => {
  return axios<ListCrmCustomersResponse>({
    method: 'GET',
    url: '/customers',
    params,
  });
};

export const createCrmCustomer = (payload: CreateCrmCustomerPayload): Promise<CreateCrmCustomerResponse> => {
  return axios<CreateCrmCustomerResponse>({
    method: 'POST',
    url: '/customers',
    data: payload,
  });
};

export const getCrmCustomerDetails = (id: string): Promise<CrmCustomerDetailsResponse> => {
  return axios<CrmCustomerDetailsResponse>({
    method: 'GET',
    url: `/customers/${encodeURIComponent(id)}`,
  });
};

export const addCrmCustomerNote = (id: string, note: string): Promise<AddCrmCustomerNoteResponse> => {
  return axios<AddCrmCustomerNoteResponse>({
    method: 'POST',
    url: `/customers/${encodeURIComponent(id)}/notes`,
    data: { note },
  });
};

export const listCrmFollowups = (): Promise<ListCrmFollowupsResponse> => {
  return axios<ListCrmFollowupsResponse>({
    method: 'GET',
    url: '/customer-followups',
  });
};

export const createCrmFollowup = (payload: CreateCrmFollowupPayload): Promise<CreateCrmFollowupResponse> => {
  return axios<CreateCrmFollowupResponse>({
    method: 'POST',
    url: '/customer-followups',
    data: payload,
  });
};

export const updateCrmFollowupStatus = (id: string, status: 'pending' | 'completed' | 'cancelled'): Promise<UpdateCrmFollowupStatusResponse> => {
  return axios<UpdateCrmFollowupStatusResponse>({
    method: 'PATCH',
    url: `/customer-followups/${encodeURIComponent(id)}`,
    data: { status },
  });
};

export const exportCrmCustomers = (): Promise<ExportCrmCustomersResponse> => {
  return axios<ExportCrmCustomersResponse>({
    method: 'GET',
    url: '/customers/export',
  });
};
