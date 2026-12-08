import type {
  CreateMerchantBusinessPayload,
  CreateMerchantBusinessResponse,
  CreateSupportTicketResponse,
  MerchantBusinessesResponse,
  MerchantProfileData,
  MerchantProfileResponse,
  ProfileMessageResponse,
  RequestAccountDeletionResponse,
  SecurityPinStatusResponse,
  SwitchMerchantBusinessResponse,
  UpdateAppPreferencesResponse,
  UpdateMerchantProfilePayload,
  VerifySecurityPinResponse,
} from '@/types/profile';
import axios from '@/services/api/httpRequest';

export const getMerchantProfile = (): Promise<MerchantProfileResponse> => {
  return axios<MerchantProfileResponse>({
    method: 'GET',
    url: '/profile',
  });
};

export const updateMerchantProfile = (payload: UpdateMerchantProfilePayload): Promise<ProfileMessageResponse> => {
  return axios<ProfileMessageResponse>({
    method: 'PATCH',
    url: '/profile',
    data: payload,
  });
};

export const listMerchantBusinesses = (): Promise<MerchantBusinessesResponse> => {
  return axios<MerchantBusinessesResponse>({
    method: 'GET',
    url: '/businesses',
  });
};

export const createMerchantBusiness = (payload: CreateMerchantBusinessPayload): Promise<CreateMerchantBusinessResponse> => {
  return axios<CreateMerchantBusinessResponse>({
    method: 'POST',
    url: '/businesses',
    data: payload,
  });
};

export const switchMerchantBusiness = (businessId: string): Promise<SwitchMerchantBusinessResponse> => {
  return axios<SwitchMerchantBusinessResponse>({
    method: 'POST',
    url: `/businesses/${encodeURIComponent(businessId)}/switch`,
  });
};

export const updateAppPreferences = (payload: Partial<MerchantProfileData['preferences']>): Promise<UpdateAppPreferencesResponse> => {
  return axios<UpdateAppPreferencesResponse>({
    method: 'PATCH',
    url: '/settings/preferences',
    data: payload,
  });
};

export const getSecurityPinStatus = (): Promise<SecurityPinStatusResponse> => {
  return axios<SecurityPinStatusResponse>({
    method: 'GET',
    url: '/security-pin/status',
  });
};

export const setSecurityPin = (pin: string): Promise<ProfileMessageResponse> => {
  return axios<ProfileMessageResponse>({
    method: 'POST',
    url: '/security-pin/set',
    data: { pin },
  });
};

export const verifySecurityPin = (pin: string): Promise<VerifySecurityPinResponse> => {
  return axios<VerifySecurityPinResponse>({
    method: 'POST',
    url: '/security-pin/verify',
    data: { pin },
  });
};

export const createSupportTicket = (subject: string, message: string): Promise<CreateSupportTicketResponse> => {
  return axios<CreateSupportTicketResponse>({
    method: 'POST',
    url: '/support/tickets',
    data: { subject, message },
  });
};

export const requestAccountDeletion = (reason?: string): Promise<RequestAccountDeletionResponse> => {
  return axios<RequestAccountDeletionResponse>({
    method: 'POST',
    url: '/account/deletion/request',
    data: { reason },
  });
};

export const confirmAccountDeletion = (): Promise<ProfileMessageResponse> => {
  return axios<ProfileMessageResponse>({
    method: 'POST',
    url: '/account/deletion/confirm',
  });
};
