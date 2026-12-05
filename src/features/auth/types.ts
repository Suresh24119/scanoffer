export interface UserProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  createdAt: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  category: string;
  location: string;
  description?: string;
  phone?: string;
  website?: string;
  logoUrl?: string;
  plan: 'free';
  status: 'active' | 'inactive';
}

export interface BusinessProfileResponse {
  success: boolean;
  message?: string;
  business: BusinessProfile;
  user: UserProfile;
}

export interface UpdateBusinessProfilePayload {
  businessName: string;
  category: string;
  location?: string;
  description?: string;
  phone?: string;
  website?: string;
  logoUrl?: string;
  ownerName?: string;
}

export interface AuthPayload {
  token: string;
  user: UserProfile;
  business: BusinessProfile | null;
}

export interface SignupRequestPayload {
  fullName: string;
  phone: string;
  email: string;
  businessName: string;
  category: string;
  location: string;
  password?: string;
}

export interface SendOtpPayload {
  email: string;
  type: 'login' | 'signup';
}

export interface OtpResponse {
  success: boolean;
  message: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
  type: 'login' | 'signup';
  signupData?: SignupRequestPayload;
}

export interface LoginCredentialsPayload {
  identifier: string;
  password: string;
}
