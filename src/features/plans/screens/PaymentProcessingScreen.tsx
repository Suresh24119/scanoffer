import { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import Animated, {
  Easing,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { dashboardKeys } from '@/features/home/hooks/useDashboard';
import {
  checkQrEligibility,
  getCheckoutStatus,
  getCurrentSubscription,
} from '@/features/plans/services/subscriptionApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type VerifyState = 'processing' | 'pending' | 'verified' | 'failed';

const VERIFY_STEPS = [
  'Payment initiated',
  'Payment provider confirmation',
  'Backend verification',
  'Subscription activation',
  'QR creation unlocked',
];

export default function PaymentProcessingScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const queryClient = useQueryClient();

  const params = useLocalSearchParams<{
    checkoutId?: string;
    planId?: string;
    planName?: string;
    cadence?: 'monthly' | 'yearly';
    price?: string;
    paymentUrl?: string;
  }>();

  const checkoutId = params.checkoutId || '';
  const planId = params.planId || 'business';
  const planName = params.planName || 'Business';
  const cadence = params.cadence === 'yearly' ? 'Yearly' : 'Monthly';
  const price = params.price || '299';
  const paymentUrl = params.paymentUrl || '';

  const [verifyState, setVerifyState] = useState<VerifyState>('processing');
  const [activeStep, setActiveStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedData, setVerifiedData] = useState<any>(null);
  const checkedRef = useRef(false);
  const navigatedRef = useRef(false);

  const rotation = useSharedValue(0);

  useEffect(() => {
    if (!reduceMotion && verifyState === 'processing') {
      rotation.value = withRepeat(
        withTiming(360, { duration: 1400, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      rotation.value = 0;
    }
  }, [verifyState, reduceMotion, rotation]);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const checkProviderStatus = async (): Promise<boolean> => {
    if (checkedRef.current) return false;
    checkedRef.current = true;
    try {
      setVerifyState('processing');
      setErrorMsg('');
      setActiveStep(2);
      const statusRes = await getCheckoutStatus(checkoutId);
      const checkout = statusRes?.data;
      if (!checkout?.payment_verified) {
        if (['expired', 'cancelled', 'failed'].includes(checkout?.status || '')) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          setVerifyState('failed');
          setErrorMsg(checkout.status === 'expired' ? 'The Razorpay payment link expired. Create a new checkout to try again.' : 'The payment was not completed. Your current plan remains active.');
        } else {
          setVerifyState('pending');
          setActiveStep(2);
          setErrorMsg('Waiting for Razorpay to confirm the payment. Your plan will not change until confirmation arrives.');
        }
        return false;
      }

      setActiveStep(3);
      await getCurrentSubscription();

      setActiveStep(4);
      const eligRes = await checkQrEligibility();

      setVerifiedData({
        ...checkout,
        can_create_qr: eligRes?.data?.allowed ?? checkout?.can_create_qr ?? false,
        qr_limit: eligRes?.data?.qr_limit ?? checkout?.qr_limit,
        qr_remaining: eligRes?.data?.qr_remaining ?? checkout?.qr_remaining,
      });

      setActiveStep(5);
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });

      setVerifyState('verified');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Toast.show({
        type: 'success',
        text1: 'Payment Verified!',
        text2: `${planName} plan is now active.`,
      });

      if (!navigatedRef.current) {
        navigatedRef.current = true;
        setTimeout(() => {
        router.replace({
          pathname: '/payment-success',
          params: {
            paymentId: checkout?.payment_id || '',
            price: String(price),
            cadence: cadence.toLowerCase(),
          },
        });
        }, 600);
      }
      return true;
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Unable to verify payment with backend.'));
      setVerifyState('pending');
      return false;
    } finally {
      checkedRef.current = false;
    }
  };

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const poll = async () => {
      if (!active || navigatedRef.current) return;
      attempts += 1;
      await checkProviderStatus();
      if (!active || navigatedRef.current) return;
      if (attempts < 90) timer = setTimeout(poll, 10000);
    };
    void poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [checkoutId]);

  const handleRecheckPending = async () => {
    if (!checkoutId) {
      setErrorMsg('Checkout reference is missing. Return to Plans and start checkout again.');
      setVerifyState('failed');
      return;
    }
    const verified = await checkProviderStatus();
    if (!verified) Toast.show({ type: 'info', text1: 'Payment status checked', text2: 'Razorpay confirmation is still pending.' });
  };

  const openPaymentLink = async () => {
    if (!paymentUrl) return;
    try {
      await WebBrowser.openBrowserAsync(paymentUrl);
    } catch {
      try {
        await Linking.openURL(paymentUrl);
      } catch {
        Toast.show({ type: 'error', text1: 'Could not open payment link', text2: 'Return to Plans to start a new checkout.' });
      }
    }
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Payment Verification" showBack={verifyState !== 'processing'} />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {/* Top Status Icon & Amount Card */}
        <Animated.View entering={FadeInUp.duration(240)} style={styles.heroCard}>
          {verifyState === 'processing' ? (
            <Animated.View style={[styles.iconCircle, styles.iconProcessing, spinnerStyle]}>
              <SymbolView
                name={({ ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' } as any)}
                size={34}
                tintColor="#162D4A"
              />
            </Animated.View>
          ) : verifyState === 'verified' ? (
            <View style={[styles.iconCircle, styles.iconSuccess]}>
              <SymbolView
                name={({ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as any)}
                size={40}
                tintColor="#059669"
              />
            </View>
          ) : verifyState === 'pending' ? (
            <View style={[styles.iconCircle, styles.iconPending]}>
              <SymbolView
                name={({ ios: 'clock.fill', android: 'schedule', web: 'schedule' } as any)}
                size={36}
                tintColor="#D97706"
              />
            </View>
          ) : (
            <View style={[styles.iconCircle, styles.iconFailed]}>
              <SymbolView
                name={({ ios: 'xmark.circle.fill', android: 'error', web: 'error' } as any)}
                size={40}
                tintColor="#DC2626"
              />
            </View>
          )}

          <Text style={styles.heroTitle}>
            {verifyState === 'processing'
              ? 'Verifying Payment...'
              : verifyState === 'verified'
                ? 'Subscription Activated!'
                : verifyState === 'pending'
                  ? 'Payment Pending'
                  : 'Verification Failed'}
          </Text>

          <Text style={styles.heroSub}>
            {verifyState === 'processing'
              ? 'Please keep this screen open while your payment is being verified.'
              : verifyState === 'verified'
                ? `${planName} plan unlocked â€¢ ${verifiedData?.qr_limit ?? ''} Dynamic QR Codes available.`
                : verifyState === 'pending'
                  ? 'Waiting for payment provider confirmation. You can recheck status anytime.'
                  : errorMsg || 'Payment could not be verified. Your existing plan is preserved.'}
          </Text>

          <View style={styles.amountPill}>
            <Text style={styles.amountValue}>â‚¹{price}.00</Text>
            <Text style={styles.amountMeta}>{planName} Plan Â· {cadence}</Text>
          </View>
        </Animated.View>

        {/* Sequential Verification Steps */}
        <View style={styles.stepsCard}>
          <Text style={styles.stepsHeading}>Verification Status</Text>
          {VERIFY_STEPS.map((label, idx) => {
            const stepNum = idx + 1;
            const isCompleted = verifyState === 'verified' || activeStep > stepNum;
            const isChecking = verifyState === 'processing' && activeStep === stepNum;
            const statusText = isCompleted ? 'Completed' : isChecking ? 'Checking' : 'Waiting';

            return (
              <View key={label} style={styles.stepRow}>
                <View style={styles.stepLeft}>
                  <View
                    style={[
                      styles.stepDot,
                      isCompleted && styles.stepDotDone,
                      isChecking && styles.stepDotChecking,
                    ]}>
                    <Text style={styles.stepDotText}>{isCompleted ? 'âœ“' : stepNum}</Text>
                  </View>
                  <Text style={[styles.stepLabel, isCompleted && styles.stepLabelDone]}>
                    {label}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.stepStatus,
                    isCompleted && styles.stepStatusDone,
                    isChecking && styles.stepStatusChecking,
                  ]}>
                  {statusText}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Action Buttons */}
        {verifyState === 'verified' ? (
          <View style={styles.actionsBox}>
            {verifiedData?.can_create_qr !== false ? (
              <AppButton
                label="Create New QR Code â†’"
                onPress={() => router.replace('/create-qr')}
              />
            ) : null}
            <Pressable onPress={() => router.replace('/home')} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Go to Dashboard</Text>
            </Pressable>
          </View>
        ) : verifyState === 'pending' ? (
          <View style={styles.actionsBox}>
            {paymentUrl ? <AppButton label="Open Razorpay payment" onPress={() => { void openPaymentLink(); }} /> : null}
            <AppButton label="Recheck Payment Status" onPress={handleRecheckPending} />
            <Pressable onPress={() => router.replace('/home')} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Go to Dashboard</Text>
            </Pressable>
          </View>
        ) : verifyState === 'failed' ? (
          <View style={styles.actionsBox}>
            <AppButton
              label="Start a new checkout"
              onPress={() => router.replace({ pathname: '/checkout', params: { planId, planName, cadence: cadence.toLowerCase(), price } })}
            />
            <Pressable onPress={() => router.back()} style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Back to Checkout</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 14 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  iconProcessing: { backgroundColor: '#EFF6FF' },
  iconSuccess: { backgroundColor: '#ECFDF5' },
  iconPending: { backgroundColor: '#FFFBEB' },
  iconFailed: { backgroundColor: '#FEF2F2' },
  heroTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
  },
  heroSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  amountPill: {
    marginTop: 6,
    backgroundColor: '#162D4A',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignItems: 'center',
    width: '100%',
    gap: 2,
  },
  amountValue: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
  },
  amountMeta: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  stepsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 16,
    gap: 12,
  },
  stepsHeading: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotChecking: { backgroundColor: '#F38C38' },
  stepDotDone: { backgroundColor: '#059669' },
  stepDotText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stepLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  stepLabelDone: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  stepStatus: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11.5,
  },
  stepStatusChecking: { color: '#D16413' },
  stepStatusDone: { color: '#059669' },
  actionsBox: { gap: 8, marginTop: 4 },
  secondaryBtn: { alignItems: 'center', paddingVertical: 12 },
  secondaryBtnText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
});
