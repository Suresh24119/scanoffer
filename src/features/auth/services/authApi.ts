import {
  AuthPayload,
  LoginCredentialsPayload,
  OtpResponse,
  SendOtpPayload,
  SignupRequestPayload,
  VerifyOtpPayload,
} from '@/features/auth/types';
import axios from '@/services/api/httpRequest';

/**
 * Submit signup request and send email OTP
 */
export const requestSignup = (payload: SignupRequestPayload): Promise<OtpResponse> => {
  return axios<OtpResponse>({
    method: 'POST',
    url: '/auth/signup-request',
    data: payload,
  });
};

/**
 * Send OTP code for login or signup
 */
export const sendOtp = (payload: SendOtpPayload): Promise<OtpResponse> => {
  return axios<OtpResponse>({
    method: 'POST',
    url: '/auth/send-otp',
    data: payload,
  });
};

/**
 * Verify OTP code and obtain JWT session
 */
export const verifyOtp = (payload: VerifyOtpPayload): Promise<AuthPayload> => {
  return axios<AuthPayload>({
    method: 'POST',
    url: '/auth/verify-otp',
    data: payload,
  });
};

/**
 * Register account directly
 */
export const registerAccount = (payload: SignupRequestPayload): Promise<AuthPayload> => {
  return axios<AuthPayload>({
    method: 'POST',
    url: '/auth/register',
    data: payload,
  });
};

/**
 * Sign in with email/phone and password
 */
export const loginWithCredentials = (payload: LoginCredentialsPayload): Promise<AuthPayload> => {
  return axios<AuthPayload>({
    method: 'POST',
    url: '/auth/login',
    data: payload,
  });
};
