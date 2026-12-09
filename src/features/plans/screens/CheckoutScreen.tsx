import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { dashboardKeys } from '@/features/home/hooks/useDashboard';
import {
  checkQrEligibility,
  createCheckout,
  getPlanDetails,
} from '@/features/plans/services/subscriptionApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { DS } from '@/shared/constants/theme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type CheckoutStep = 'review' | 'processing' | 'success' | 'failed';

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    planId?: string;
    planName?: string;
    cadence?: 'monthly' | 'yearly';
    price?: string;
    qrLimit?: string;
  }>();

  const planId = params.planId || 'business';
  const [cadence, setCadence] = useState<'monthly' | 'yearly'>(
    params.cadence === 'yearly' ? 'yearly' : 'monthly',
  );
  const [step, setStep] = useState<CheckoutStep>('review');
  const [errorMessage, setErrorMessage] = useState('');
  const [paymentData, setPaymentData] = useState<any>(null);

  const {
    data: planRes,
    isLoading: loadingPlan,
    isError: planLoadError,
    isFetching: fetchingPlan,
    refetch: refetchPlan,
  } = useQuery({
    queryKey: ['subscription', 'plan', planId],
    queryFn: () => getPlanDetails(planId),
  });

  const plan = planRes?.data;
  const planName = plan?.name || params.planName || 'Starter';
  const qrLimit = plan?.qr_limit ?? Number(params.qrLimit || 5);
  const shopLimit = plan?.shop_limit ?? 1;
  const monthlyPrice = Number(plan?.monthly_price);
  const yearlyPrice = Number(plan?.yearly_price);
  const yearlySavingsPercent = Number.isFinite(monthlyPrice) && monthlyPrice > 0 && Number.isFinite(yearlyPrice)
    ? Math.max(0, Math.round((1 - yearlyPrice / (monthlyPrice * 12)) * 100))
    : 0;
  const payableAmount = plan
    ? cadence === 'yearly'
      ? yearlyPrice
      : monthlyPrice
    : Number(params.price || 99);
  const checkoutUnavailable = !plan || !Number.isFinite(payableAmount) || payableAmount <= 0;

  const handlePayNow = async () => {
    if (step === 'processing') return;
    if (checkoutUnavailable) {
      setErrorMessage('The plan price is unavailable. Retry loading the plan before checkout.');
      setStep('failed');
      return;
    }
    if (Platform.OS !== 'web') {
      Toast.show({
        type: 'info',
        text1: Platform.OS === 'android' ? 'Google Play Billing Required' : 'App Store Billing Required',
        text2: 'In-app subscription purchases on mobile require Play Store / App Store billing configuration.',
      });
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      setStep('processing');
      setErrorMessage('');

      const checkoutRes = await createCheckout(planId, cadence, 'razorpay');
      const checkoutId = checkoutRes?.data?.checkout_id;
      const paymentUrl = checkoutRes?.data?.payment_url;
      if (!checkoutId || !paymentUrl) {
        throw new Error('Razorpay did not return a usable checkout link.');
      }

      const parsedUrl = new URL(paymentUrl);
      if (parsedUrl.protocol !== 'https:' || !(parsedUrl.hostname === 'rzp.io' || parsedUrl.hostname.endsWith('.razorpay.com') || parsedUrl.hostname === 'razorpay.com')) {
        throw new Error('The payment provider returned an unexpected checkout URL.');
      }

      void WebBrowser.openBrowserAsync(paymentUrl).catch(() => {
        void Linking.openURL(paymentUrl).catch(() => {
          setErrorMessage('Could not open Razorpay. Use the payment link again or return to plans.');
        });
      });

      router.replace({
        pathname: '/payment-processing',
        params: {
          checkoutId,
          planId,
          planName,
          cadence,
          price: String(payableAmount),
          paymentUrl,
        },
      });
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Could not start checkout session.'));
      setStep('failed');
    }
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Secure Checkout" showBack />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {loadingPlan && !plan ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={DS.navy} />
            <Text style={styles.stateSub}>Loading plan details from server...</Text>
          </View>
        ) : planLoadError || checkoutUnavailable ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Plan details unavailable</Text>
            <Text style={styles.stateSub}>We couldn’t confirm the current price and limits. Load the plan again before continuing.</Text>
            <AppButton
              label={fetchingPlan ? 'Loading plan…' : 'Retry'}
              disabled={fetchingPlan}
              onPress={() => { void refetchPlan(); }}
              containerStyle={{ width: '100%', marginTop: 8 }}
            />
          </View>
        ) : step === 'processing' ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={DS.navy} />
            <Text style={styles.stateTitle}>Verifying Payment...</Text>
            <Text style={styles.stateSub}>
              Confirming your {planName} ({cadence}) subscription with the backend server.
            </Text>
          </View>
        ) : step === 'success' ? (
          <View style={styles.stateCard}>
            <View style={[styles.statusBadge, styles.successBadge]}>
              <SymbolView
                name={({ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as any)}
                size={40}
                tintColor="#059669"
              />
            </View>
            <Text style={styles.stateTitle}>Payment Successful!</Text>
            <Text style={styles.stateSub}>
              {planName} plan is active. You can create up to {paymentData?.qr_limit ?? qrLimit} Dynamic QR Codes ({paymentData?.qr_remaining ?? qrLimit} remaining).
            </Text>

            {paymentData?.can_create_qr !== false ? (
              <AppButton
                label="Create New QR Code →"
                onPress={() => router.replace('/create-qr')}
                containerStyle={{ width: '100%', marginTop: 8 }}
              />
            ) : null}
            <Pressable onPress={() => router.replace('/home')} style={styles.secondaryLink}>
              <Text style={styles.secondaryLinkText}>Go to Dashboard</Text>
            </Pressable>
          </View>
        ) : step === 'failed' ? (
          <View style={styles.stateCard}>
            <View style={[styles.statusBadge, styles.failedBadge]}>
              <SymbolView
                name={({ ios: 'xmark.circle.fill', android: 'error', web: 'error' } as any)}
                size={40}
                tintColor="#DC2626"
              />
            </View>
            <Text style={styles.stateTitle}>Payment Failed</Text>
            <Text style={styles.stateSub}>
              {errorMessage || 'Payment could not be completed. QR creation remains locked.'}
            </Text>

            <AppButton
              label="Retry Payment"
              onPress={handlePayNow}
              containerStyle={{ width: '100%', marginTop: 8 }}
            />
            <Pressable onPress={() => router.back()} style={styles.secondaryLink}>
              <Text style={styles.secondaryLinkText}>Cancel &amp; Go Back</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Plan Header Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.kicker}>UPGRADE YOUR PLAN</Text>
              <Text style={styles.planHeading}>{planName} Plan</Text>
              <Text style={styles.planPriceBig}>
                ₹{payableAmount} <Text style={styles.planPriceUnit}>/ {cadence === 'yearly' ? 'yr' : 'mo'}</Text>
              </Text>
              <Text style={styles.planMeta}>
                {qrLimit} Dynamic QR Codes • {shopLimit} Shop{shopLimit > 1 ? 's' : ''} • Unlimited Updates
              </Text>

              {/* Billing Cycle Toggle */}
              <View style={styles.cycleRow}>
                <Pressable
                  onPress={() => setCadence('monthly')}
                  style={[styles.cycleBtn, cadence === 'monthly' && styles.cycleBtnActive]}>
                  <Text style={[styles.cycleText, cadence === 'monthly' && styles.cycleTextActive]}>
                    Monthly
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setCadence('yearly')}
                  style={[styles.cycleBtn, cadence === 'yearly' && styles.cycleBtnActive]}>
                  <Text style={[styles.cycleText, cadence === 'yearly' && styles.cycleTextActive]}>
                    {yearlySavingsPercent > 0 ? `Yearly (Save ${yearlySavingsPercent}%)` : 'Yearly'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Payment Method */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Payment methods</Text>
              <Text style={styles.methodSub}>Choose your method on Razorpay’s secure checkout page. Available options depend on your payment account.</Text>
              {([
                { id: 'upi', title: 'UPI Payment', sub: 'Google Pay, PhonePe & supported UPI apps' },
                { id: 'card', title: 'Credit / Debit Card', sub: 'Supported Visa, Mastercard & RuPay cards' },
                { id: 'netbanking', title: 'Net Banking', sub: 'All major Indian banks via Razorpay' },
              ] as const).map((m) => (
                  <View key={m.id} style={styles.methodItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.methodTitle}>{m.title}</Text>
                      <Text style={styles.methodSub}>{m.sub}</Text>
                    </View>
                  </View>
                ))}
            </View>

            {/* Order Summary */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Order Summary</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Subscription</Text>
                <Text style={styles.priceValue}>{planName}</Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Billing Cycle</Text>
                <Text style={styles.priceValue}>{cadence === 'yearly' ? 'Yearly' : 'Monthly'}</Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.priceLabel}>Amount due now</Text>
                <Text style={styles.priceValue}>₹{payableAmount}</Text>
              </View>
              <Text style={styles.methodSub}>
                Final amount and any applicable taxes are confirmed on Razorpay before payment.
              </Text>
            </View>

            <AppButton
              label={Platform.OS === 'web' ? `Pay ₹${payableAmount} Securely` : 'Mobile billing is not available yet'}
              trailing={Platform.OS === 'web' ? '→' : undefined}
              onPress={handlePayNow}
              disabled={Platform.OS !== 'web'}
              containerStyle={styles.payBtn}
            />
            {Platform.OS !== 'web' ? (
              <Text style={styles.methodSub}>
                Play Store and App Store subscription billing are not configured in this build. Your plan will not be charged here.
              </Text>
            ) : null}

            <Pressable onPress={() => router.back()} style={styles.secondaryLink}>
              <Text style={styles.secondaryLinkText}>Cancel Checkout</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { padding: 16, gap: 14 },
  summaryCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 18,
    gap: 6,
  },
  kicker: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
    letterSpacing: 0.8,
  },
  planHeading: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
  },
  planPriceBig: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 24,
    fontWeight: '700',
  },
  planPriceUnit: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '500',
  },
  planMeta: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12.5,
  },
  cycleRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  cycleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  cycleBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  cycleText: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  cycleTextActive: {
    color: '#162D4A',
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  methodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  methodItemSelected: {
    borderColor: '#162D4A',
    backgroundColor: '#EFF6FF',
  },
  methodEmoji: { fontSize: 22 },
  methodTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13.5,
  },
  methodSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11.5,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: { borderColor: '#162D4A' },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#162D4A',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  priceValue: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  dividerLight: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  totalLabel: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
  },
  totalDark: {
    color: '#047857',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 18,
    fontWeight: '700',
  },
  payBtn: { minHeight: 50, marginTop: 4 },
  secondaryLink: { alignItems: 'center', paddingVertical: 12 },
  secondaryLinkText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  stateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  statusBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successBadge: { backgroundColor: '#ECFDF5' },
  failedBadge: { backgroundColor: '#FEF2F2' },
  stateTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
  },
});
