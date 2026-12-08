import { BusinessProfileResponse, UpdateBusinessProfilePayload } from '@/features/auth/types';
import axios from '@/services/api/httpRequest';

/**
 * Fetch merchant business profile details
 */
export const getBusinessProfile = (): Promise<BusinessProfileResponse> => {
  return axios<BusinessProfileResponse>({
    method: 'GET',
    url: '/business/profile',
  });
};

/**
 * Update merchant business profile details
 */
export const updateBusinessProfile = (payload: UpdateBusinessProfilePayload): Promise<BusinessProfileResponse> => {
  return axios<BusinessProfileResponse>({
    method: 'PUT',
    url: '/business/profile',
    data: payload,
  });
};
