import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

import { clearSessionToken, readSessionToken } from '@/services/auth/session';
import { ENV } from '@/shared/constants/env';
import { router } from '@/shared/utils/navigation';

export const API_BASE_URL = ENV.API_BASE_URL;

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  async (config) => {
    const token = await readSessionToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const method = String(config.method || 'GET').toUpperCase();
    const fullUrl = `${config.baseURL || ''}${config.url || ''}`;
    console.log(`[API REQUEST] ${method} ${fullUrl}`, {
      params: config.params ?? undefined,
      hasBody: Boolean(config.data),
    });
    return config;
  },
  (error) => Promise.reject(error),
);

axiosInstance.interceptors.response.use(
  (response) => {
    const method = String(response.config?.method || 'GET').toUpperCase();
    console.log(`[API RESPONSE] ${method} ${response.config?.url || ''} -> ${response.status}`);
    return response.data;
  },
  async (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || '');
    console.log(`[API ERROR] ${requestUrl} -> status=${status || 'NETWORK_ERR'} message=${error?.message || ''}`);
    const hasBearerToken = Boolean(
      error?.config?.headers?.Authorization || error?.config?.headers?.authorization,
    );
    const isCredentialRequest = /(?:^|\/)auth\/(?:login|send-otp|verify-otp|signup-request)(?:$|[/?])/i.test(requestUrl);
    if (status === 401 && hasBearerToken && !isCredentialRequest) {
      await clearSessionToken().catch(() => {});
      router.replace('/login');
    }
    return Promise.reject(error);
  },
);

export default function httpRequest<T = any>(config: AxiosRequestConfig): Promise<T> {
  return axiosInstance(config) as Promise<T>;
}
