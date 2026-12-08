import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from '@/shared/utils/navigation';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { QrColors } from '@/shared/constants/theme';
import { getDashboard } from '@/features/home/services/dashboardApi';
import { clearSessionToken, readSessionToken } from '@/services/auth/session';
import { hasCompletedOnboarding } from '@/services/onboarding';

export default function SplashScreen() {
  const scanProgress = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const scanLineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scanProgress.value, [0, 0.5, 1], [0.12, 0.7, 0.12]),
    transform: [{ translateY: interpolate(scanProgress.value, [0, 1], [-70, 70]) }],
  }));

  useEffect(() => {
    let active = true;
    const continueToApp = async () => {
      let token: string | null;
      try {
        token = await readSessionToken();
      } catch {
        if (active) router.replace('/login');
        return;
      }
      if (!active) return;
      if (!token) {
        const hasOnboarded = await hasCompletedOnboarding();
        if (active) router.replace(hasOnboarded ? '/login' : '/onboarding');
        return;
      }

      try {
        await getDashboard();
        if (active) router.replace('/home');
      } catch (error: any) {
        if (error?.response?.status === 401) {
          try {
            await clearSessionToken();
          } catch {
            // Continue to Login even if clearing an old token fails.
          }
          if (active) router.replace('/login');
          return;
        }
        // Keep the session so Home can show the API connection error and retry.
        if (active) router.replace('/home');
      }
    };

    if (!reduceMotion) {
      scanProgress.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
        -1,
        false
      );
    }
    const timer = setTimeout(() => { void continueToApp(); }, reduceMotion ? 700 : 2400);

    return () => {
      active = false;
      clearTimeout(timer);
      cancelAnimation(scanProgress);
    };
  }, [reduceMotion, scanProgress]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.page}>
        <View pointerEvents="none" style={[styles.spark, styles.sparkOne]} />
        <View pointerEvents="none" style={[styles.spark, styles.sparkTwo]} />
        <View pointerEvents="none" style={[styles.spark, styles.sparkThree]} />

        <View style={styles.splashCard}>
          <Animated.View entering={reduceMotion ? undefined : ZoomIn.duration(520).springify()} style={styles.logoCard}>
            <ScanOfferLogo size={112} />
            <Animated.View style={[styles.scanLine, scanLineStyle]} />
            <View style={styles.logoCardAccent} />
          </Animated.View>

          <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(150).duration(380)} style={styles.brand}>
            <Text style={styles.brandName}>ScanOffer</Text>
            <Text style={styles.tagline}>One QR. Endless Possibilities.</Text>
          </Animated.View>

          <View style={styles.loader}>
            <View style={styles.dots}>
              {[0, 1, 2].map((dot) => (
                <Animated.View
                  key={dot}
                  entering={reduceMotion ? undefined : FadeIn.delay(420 + dot * 130).duration(240)}
                  style={[styles.dot, dot === 2 && styles.dotBright]}
                />
              ))}
            </View>
            <Text style={styles.loadingText}>Preparing your workspace</Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: QrColors.page },
  page: { flex: 1, paddingHorizontal: 20, paddingVertical: 14, justifyContent: 'center' },
  splashCard: {
    flex: 1,
    maxHeight: 790,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  logoCard: {
    width: 196,
    height: 204,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 16px 30px rgba(11, 28, 48, 0.12)',
  },
  scanLine: {
    position: 'absolute',
    width: 160,
    height: 3,
    borderRadius: 3,
    backgroundColor: QrColors.accent,
  },
  logoCardAccent: {
    position: 'absolute',
    bottom: 0,
    height: 8,
    width: '100%',
    backgroundColor: '#B0F0D6',
  },
  brand: { alignItems: 'center', marginTop: 36, gap: 6 },
  brandName: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  tagline: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 16,
    textAlign: 'center',
  },
  loader: { position: 'absolute', bottom: 54, alignItems: 'center', gap: 11 },
  dots: { flexDirection: 'row', gap: 9 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#85B9AA' },
  dotBright: { backgroundColor: QrColors.accent },
  loadingText: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
  },
  spark: { position: 'absolute', backgroundColor: '#DCEFEA', borderRadius: 3, opacity: 0.55 },
  sparkOne: { width: 18, height: 18, top: '20%', left: '26%' },
  sparkTwo: { width: 12, height: 12, top: '37%', right: '22%' },
  sparkThree: { width: 16, height: 16, bottom: '32%', left: '70%' },
});
