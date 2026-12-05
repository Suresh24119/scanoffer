import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

import { clearSessionToken, readSessionToken } from '@/services/auth/session';
import { ENV } from '@/shared/constants/env';

export const API_BASE_URL = ENV.API_BASE_URL;

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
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
    return config;
  },
  (error) => Promise.reject(error),
);

axiosInstance.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSessionToken().catch(() => {});
    }
    return Promise.reject(error);
  },
);

export default function httpRequest<T = any>(config: AxiosRequestConfig): Promise<T> {
  return axiosInstance(config) as Promise<T>;
}
