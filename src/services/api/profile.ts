import type { BusinessBranchItem, MerchantProfileData } from '@/features/profile/types';
import axios from './httpRequest';

export type { BusinessBranchItem, MerchantProfileData };

export const getMerchantProfile = () => {
  return axios<{ success: boolean; data: MerchantProfileData }>({
    method: 'GET',
    url: '/profile',
  });
};

export const updateMerchantProfile = (payload: { full_name: string; profile_image_url?: string }) => {
  return axios<{ success: boolean; message: string }>({
    method: 'PATCH',
    url: '/profile',
    data: payload,
  });
};

export const listMerchantBusinesses = () => {
  return axios<{
    success: boolean;
    data: { active_business_id: string | null; shop_limit: number; shops_used: number; businesses: BusinessBranchItem[] };
  }>({
    method: 'GET',
    url: '/businesses',
  });
};

export const createMerchantBusiness = (payload: { name: string; category?: string; location?: string; phone?: string }) => {
  return axios<{ success: boolean; message: string; data: { id: string; name: string } }>({
    method: 'POST',
    url: '/businesses',
    data: payload,
  });
};

export const switchMerchantBusiness = (businessId: string) => {
  return axios<{ success: boolean; data: { active_business_id: string; business_name: string } }>({
    method: 'POST',
    url: `/businesses/${encodeURIComponent(businessId)}/switch`,
  });
};

export const updateAppPreferences = (payload: Partial<MerchantProfileData['preferences']>) => {
  return axios<{ success: boolean; data: MerchantProfileData['preferences'] }>({
    method: 'PATCH',
    url: '/settings/preferences',
    data: payload,
  });
};

export const getSecurityPinStatus = () => {
  return axios<{ success: boolean; data: { pin_exists: boolean; pin_length: number; verification_required: boolean } }>({
    method: 'GET',
    url: '/security-pin/status',
  });
};

export const setSecurityPin = (pin: string) => {
  return axios<{ success: boolean; message: string }>({
    method: 'POST',
    url: '/security-pin/set',
    data: { pin },
  });
};

export const verifySecurityPin = (pin: string) => {
  return axios<{ success: boolean; verified: boolean }>({
    method: 'POST',
    url: '/security-pin/verify',
    data: { pin },
  });
};

export const createSupportTicket = (subject: string, message: string) => {
  return axios<{ success: boolean; data: { id: string; subject: string; status: string } }>({
    method: 'POST',
    url: '/support/tickets',
    data: { subject, message },
  });
};

export const requestAccountDeletion = (reason?: string) => {
  return axios<{ success: boolean; data: { request_id: string; status: string }; message: string }>({
    method: 'POST',
    url: '/account/deletion/request',
    data: { reason },
  });
};

export const confirmAccountDeletion = () => {
  return axios<{ success: boolean; message: string }>({
    method: 'POST',
    url: '/account/deletion/confirm',
  });
};
