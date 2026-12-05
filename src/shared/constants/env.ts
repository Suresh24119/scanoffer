import { Platform } from 'react-native';

const rawEnvUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
const fallbackApiUrl = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
const baseCandidate = rawEnvUrl || fallbackApiUrl;
const cleanCandidate = baseCandidate.replace(/\/+$/, '');

export const ENV = {
  API_BASE_URL: cleanCandidate.endsWith('/api') ? cleanCandidate : `${cleanCandidate}/api`,
  PUBLIC_QR_BASE_URL: `${cleanCandidate.replace(/\/api$/, '')}/q`,
} as const;
