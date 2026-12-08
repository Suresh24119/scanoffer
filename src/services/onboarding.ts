import { Platform } from 'react-native';

const ONBOARDING_KEY = 'scanoffer.onboarding.complete';
let completedInMemory = false;

export async function hasCompletedOnboarding(): Promise<boolean> {
  if (completedInMemory) return true;

  if (Platform.OS === 'web') {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_KEY) === 'true';
    } catch {
      return false;
    }
  }

  try {
    const SecureStore = await import('expo-secure-store');
    const complete = (await SecureStore.getItemAsync(ONBOARDING_KEY)) === 'true';
    completedInMemory = complete;
    return complete;
  } catch {
    return false;
  }
}

export async function markOnboardingComplete(): Promise<void> {
  completedInMemory = true;

  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // Keep onboarding complete for the current app session if browser storage is unavailable.
    }
    return;
  }

  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(ONBOARDING_KEY, 'true');
  } catch {
    // Let the user continue if secure local storage is temporarily unavailable.
  }
}
