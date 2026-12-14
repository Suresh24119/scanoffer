import { useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import Toast from 'react-native-toast-message';

/**
 * Checks for an Over-The-Air (OTA) update via expo-updates.
 * Safe to call in development, Expo Go, or Web (gracefully reports when disabled).
 */
export async function checkForOtaUpdate(options: { silent?: boolean } = {}): Promise<void> {
  const { silent = false } = options;

  if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) {
    if (!silent) {
      Toast.show({
        type: 'info',
        text1: 'OTA Updates',
        text2:
          Platform.OS === 'web'
            ? 'OTA updates are only active on iOS & Android builds.'
            : 'App is running in development mode. Build with EAS to test OTA updates.',
      });
    }
    return;
  }

  try {
    if (!silent) {
      Toast.show({
        type: 'info',
        text1: 'Checking for Updates...',
        text2: 'Connecting to ScanOffer update server.',
      });
    }

    const update = await Updates.checkForUpdateAsync();

    if (!update.isAvailable) {
      if (!silent) {
        Toast.show({
          type: 'success',
          text1: 'App is Up to Date',
          text2: `You are running the latest version (${Updates.runtimeVersion || '1.0.0'}).`,
        });
      }
      return;
    }

    const fetchResult = await Updates.fetchUpdateAsync();
    if (fetchResult.isNew) {
      Alert.alert(
        'Update Ready',
        'A new version of ScanOffer has been downloaded. Restart now to apply the update?',
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Restart Now',
            onPress: () => {
              void Updates.reloadAsync();
            },
          },
        ],
      );
    }
  } catch (err) {
    if (!silent) {
      Toast.show({
        type: 'error',
        text1: 'Update Check Failed',
        text2: err instanceof Error ? err.message : 'Could not check for updates.',
      });
    }
  }
}

const SPLASH_UPDATE_TIMEOUT_MS = 3000;

/**
 * Automatically checks for OTA updates once when the app mounts in native release builds.
 * If a new bundle downloads within the 3s splash window, reloads seamlessly;
 * otherwise lets the app open normally and applies the downloaded update on next launch.
 */
export function useAutoOtaCheck() {
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) {
      return;
    }

    let splashActive = true;
    const timer = setTimeout(() => {
      splashActive = false;
    }, SPLASH_UPDATE_TIMEOUT_MS);

    void (async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (!update.isAvailable) return;

        const fetchResult = await Updates.fetchUpdateAsync();
        if (fetchResult.isNew && splashActive) {
          clearTimeout(timer);
          await Updates.reloadAsync();
        }
      } catch {
        // Error-safe: offline or update server error never blocks app launch
      } finally {
        clearTimeout(timer);
        splashActive = false;
      }
    })();

    return () => {
      splashActive = false;
      clearTimeout(timer);
    };
  }, []);
}
