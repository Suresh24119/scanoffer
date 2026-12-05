import { useMutation, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';

import {
  loginWithCredentials,
  registerAccount,
  requestSignup,
  sendOtp,
  verifyOtp,
} from '@/features/auth/services/authApi';
import {
  AuthPayload,
  LoginCredentialsPayload,
  OtpResponse,
  SendOtpPayload,
  SignupRequestPayload,
  VerifyOtpPayload,
} from '@/features/auth/types';
import { extractErrorMessage } from '@/shared/utils/normalize';
import { dashboardKeys } from '@/features/home/hooks/useDashboard';
import { qrKeys } from '@/features/qr/hooks/useQr';

// ----------------------------------------------------
// 1. Query Key Factory
// ----------------------------------------------------
export const authKeys = {
  all: ['auth'] as const,
  session: () => [...authKeys.all, 'session'] as const,
};

// ----------------------------------------------------
// 2. Signup Request Mutation
// ----------------------------------------------------
export function useRequestSignup() {
  return useMutation<OtpResponse, any, SignupRequestPayload>({
    mutationFn: (payload) => requestSignup(payload),
    onSuccess: (data) => {
      Toast.show({
        type: 'success',
        text1: 'Verification Code Sent',
        text2: data?.message || 'Check your email or backend console for the 6-digit OTP.',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Could not send verification code.');
      Toast.show({
        type: 'error',
        text1: 'Signup Error',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 3. Send OTP Mutation
// ----------------------------------------------------
export function useSendOtp() {
  return useMutation<OtpResponse, any, SendOtpPayload>({
    mutationFn: (payload) => sendOtp(payload),
    onSuccess: (data) => {
      Toast.show({
        type: 'success',
        text1: 'OTP Sent',
        text2: data?.message || 'Verification code sent to your email.',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Could not send OTP.');
      Toast.show({
        type: 'error',
        text1: 'OTP Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 4. Verify OTP Mutation
// ----------------------------------------------------
export function useVerifyOtp() {
  const queryClient = useQueryClient();

  return useMutation<AuthPayload, any, VerifyOtpPayload>({
    mutationFn: (payload) => verifyOtp(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: qrKeys.all });
      Toast.show({
        type: 'success',
        text1: 'Verified',
        text2: 'Welcome to ScanOffer!',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Invalid or expired verification code.');
      Toast.show({
        type: 'error',
        text1: 'Verification Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 5. Password Login Mutation
// ----------------------------------------------------
export function useLoginWithCredentials() {
  const queryClient = useQueryClient();

  return useMutation<AuthPayload, any, LoginCredentialsPayload>({
    mutationFn: (payload) => loginWithCredentials(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: qrKeys.all });
      Toast.show({
        type: 'success',
        text1: 'Signed In',
        text2: 'Welcome back!',
      });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Invalid credentials.');
      Toast.show({
        type: 'error',
        text1: 'Login Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}

// ----------------------------------------------------
// 6. Direct Register Mutation
// ----------------------------------------------------
export function useRegisterAccount() {
  const queryClient = useQueryClient();

  return useMutation<AuthPayload, any, SignupRequestPayload>({
    mutationFn: (payload) => registerAccount(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: qrKeys.all });
    },
    onError: (error) => {
      const errMsg = extractErrorMessage(error, 'Registration failed.');
      Toast.show({
        type: 'error',
        text1: 'Registration Failed',
        text2: errMsg,
        visibilityTime: 5000,
      });
    },
  });
}
