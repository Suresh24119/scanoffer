import type { BusinessBranchItem, MerchantProfileData } from '@/features/profile/types';

export * from '@/features/profile/types';

export interface MerchantProfileResponse {
  success: boolean;
  data: MerchantProfileData;
}

export interface UpdateMerchantProfilePayload {
  full_name: string;
  profile_image_url?: string;
}

export interface ProfileMessageResponse {
  success: boolean;
  message: string;
}

export interface MerchantBusinessesResponse {
  success: boolean;
  data: {
    active_business_id: string | null;
    shop_limit: number;
    shops_used: number;
    businesses: BusinessBranchItem[];
  };
}

export interface CreateMerchantBusinessPayload {
  name: string;
  category?: string;
  location?: string;
  phone?: string;
}

export interface CreateMerchantBusinessResponse {
  success: boolean;
  message: string;
  data: {
    id: string;
    name: string;
  };
}

export interface SwitchMerchantBusinessResponse {
  success: boolean;
  data: {
    active_business_id: string;
    business_name: string;
  };
}

export interface UpdateAppPreferencesResponse {
  success: boolean;
  data: MerchantProfileData['preferences'];
}

export interface SecurityPinStatusResponse {
  success: boolean;
  data: {
    pin_exists: boolean;
    pin_length: number;
    verification_required: boolean;
  };
}

export interface VerifySecurityPinResponse {
  success: boolean;
  verified: boolean;
}

export interface CreateSupportTicketResponse {
  success: boolean;
  data: {
    id: string;
    subject: string;
    status: string;
  };
}

export interface RequestAccountDeletionResponse {
  success: boolean;
  data: {
    request_id: string;
    status: string;
  };
  message: string;
}
