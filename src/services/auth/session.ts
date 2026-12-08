import { Platform } from 'react-native';
import { queryClient } from '@/services/queryClient';

const TOKEN_KEY = 'scanoffer.session';
let memoryToken: string | null = null;

export async function saveSessionToken(token: string) {
  const normalizedToken = token.trim();
  if (!normalizedToken) throw new Error('A valid session token is required.');

  await queryClient.cancelQueries();
  queryClient.clear();
  if (Platform.OS === 'web') {
    memoryToken = normalizedToken;
    return;
  }
  const SecureStore = await import('expo-secure-store');
  await SecureStore.setItemAsync(TOKEN_KEY, normalizedToken);
  memoryToken = normalizedToken;
}

export async function readSessionToken() {
  if (Platform.OS === 'web') {
    return memoryToken;
  }
  try {
    const SecureStore = await import('expo-secure-store');
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function clearSessionToken() {
  await queryClient.cancelQueries();
  if (Platform.OS === 'web') {
    memoryToken = null;
    queryClient.clear();
    return;
  }
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } finally {
    memoryToken = null;
    queryClient.clear();
  }
}
