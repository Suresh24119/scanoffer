export interface MerchantProfileData {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  profile_image_url: string | null;
  role: string;
  active_business_id: string | null;
  active_business_name: string | null;
  security_pin_enabled: boolean;
  preferences: {
    language: 'en' | 'hi' | 'gu' | 'mr';
    theme: 'light' | 'dark' | 'system';
    timezone: string;
    haptic_feedback: boolean;
    auto_lock_seconds: number;
  };
}

export interface BusinessBranchItem {
  id: string;
  name: string;
  category: string;
  location: string;
  phone: string;
  qrCount: number;
  isSelected: boolean;
}
