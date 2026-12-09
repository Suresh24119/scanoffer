import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  checkQrEligibility,
  getCurrentSubscription,
  getPaymentDetails,
} from '@/features/plans/services/subscriptionApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { DS } from '@/shared/constants/theme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

export default function PaymentSuccessScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [checkingQr, setCheckingQr] = useState(false);

  const params = useLocalSearchParams<{
    paymentId?: string;
    price?: string;
    cadence?: string;
  }>();

  const paymentId = params.paymentId || '';

  const {
    data: subRes,
    isLoading: loadingSub,
    isError: subscriptionError,
    isFetching: fetchingSub,
    refetch: refetchSub,
  } = useQuery({
    queryKey: ['subscription', 'current'],
    queryFn: getCurrentSubscription,
  });

  const {
    data: payRes,
    isLoading: loadingPayment,
    isError: paymentError,
    isFetching: fetchingPayment,
    refetch: refetchPayment,
  } = useQuery({
    queryKey: ['payments', 'detail', paymentId],
    queryFn: () => getPaymentDetails(paymentId),
    enabled: Boolean(paymentId),
  });

  const sub = subRes?.data;
  const payment = payRes?.data;

  useEffect(() => {
    if (sub) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [sub]);

  const planName = sub?.plan_name || 'Subscription';
  const billingCycle = (sub?.billing_cycle || params.cadence || 'monthly').replace(/^[a-z]/, (c: string) =>
    c.toUpperCase(),
  );
  const qrLimit = sub?.usage?.qr_limit;
  const qrUsed = sub?.usage?.qr_used;
  const qrRemaining = sub?.usage?.qr_remaining;
  const usagePct = qrLimit && qrLimit > 0 && qrUsed != null
    ? Math.min(100, Math.round((qrUsed / qrLimit) * 100))
    : 0;

  const amountRupees = payment?.amount_paise != null
    ? (payment.amount_paise / 100).toFixed(2)
    : params.price && Number.isFinite(Number(params.price))
    ? Number(params.price).toFixed(2)
    : null;

  const validUntil = sub?.expires_at
    ? new Date(sub.expires_at).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  const handleCreateQrNow = async () => {
    if (checkingQr) return;
    try {
      setCheckingQr(true);
      const eligRes = await checkQrEligibility();
      if (eligRes?.data?.allowed) {
        router.replace('/create-qr');
      } else {
        Alert.alert(
          'Limit Reached',
          eligRes?.data?.message || 'Unable to verify QR creation permission.',
        );
      }
    } catch {
      Alert.alert('Unable to verify subscription', 'Please check your connection and try again.');
    } finally {
      setCheckingQr(false);
    }
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Subscription Activated" />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <>
            {/* Celebration Hero Card */}
            <Animated.View
              entering={reduceMotion ? undefined : ZoomIn.duration(300)}
              style={styles.heroCard}>
              <View style={styles.checkCircle}>
                <SymbolView
                  name={({ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } as any)}
                  size={44}
                  tintColor="#059669"
                />
              </View>
              <Text style={styles.heroTitle}>Payment Successful!</Text>
              <Text style={styles.heroSub}>
                Congratulations! Your subscription has been activated.
              </Text>

              {amountRupees ? <Text style={styles.amountText}>₹{amountRupees}</Text> : null}
              <View style={styles.verifiedPill}>
                <Text style={styles.verifiedPillText}>✓ Payment Verified</Text>
              </View>
            </Animated.View>

            {/* Activated Plan & QR Limit Card */}
            <Animated.View
              entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(260)}
              style={styles.planCard}>
              {loadingSub && !sub ? (
                <View style={styles.loadingCard}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.loadingText}>Loading activated plan details…</Text>
                </View>
              ) : subscriptionError || !sub ? (
                <View style={{ gap: 8 }}>
                  <Text style={styles.planName}>Plan details unavailable</Text>
                  <Text style={styles.planCycle}>The payment was confirmed, but plan and QR usage could not be loaded.</Text>
                  <AppButton label={fetchingSub ? 'Retrying…' : 'Retry plan details'} disabled={fetchingSub} onPress={() => { void refetchSub(); }} />
                </View>
              ) : (
                <>
                  <View style={styles.planTopRow}>
                    <View>
                      <Text style={styles.planName}>{planName} Plan</Text>
                      <Text style={styles.planCycle}>{billingCycle} Subscription</Text>
                    </View>
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>{sub.status || 'Active'}</Text>
                    </View>
                  </View>

                  <View style={styles.limitRow}>
                    <View style={styles.limitBox}>
                      <Text style={styles.limitLabel}>New QR Limit</Text>
                      <Text style={styles.limitValue}>{qrLimit ?? '—'}</Text>
                    </View>
                    <View style={styles.limitBox}>
                      <Text style={styles.limitLabel}>QR Remaining</Text>
                      <Text style={[styles.limitValue, { color: '#059669' }]}>{qrRemaining ?? '—'}</Text>
                    </View>
                  </View>

                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${usagePct}%` }]} />
                  </View>
                  <Text style={styles.usageCaption}>
                    {qrUsed ?? '—'} QR used • {qrRemaining ?? '—'} QR remaining
                  </Text>
                </>
              )}
            </Animated.View>

            {/* Payment Receipt Details */}
            <Animated.View
              entering={reduceMotion ? undefined : FadeInUp.delay(140).duration(260)}
              style={styles.receiptCard}>
              <Text style={styles.receiptTitle}>Payment Details</Text>
              {loadingPayment ? (
                <ActivityIndicator size="small" color={DS.navy} />
              ) : paymentError || !payment ? (
                <View style={{ gap: 8 }}>
                  <Text style={styles.loadingText}>Receipt details are unavailable right now.</Text>
                  {paymentId ? <AppButton label={fetchingPayment ? 'Retrying…' : 'Retry receipt'} disabled={fetchingPayment} onPress={() => { void refetchPayment(); }} /> : null}
                </View>
              ) : (
                <>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Transaction ID</Text>
                    <Text style={styles.receiptValue}>{payment.provider_payment_id || payment.id || '—'}</Text>
                  </View>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Payment Amount</Text>
                    <Text style={styles.receiptValue}>₹{amountRupees ?? '—'}</Text>
                  </View>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Billing Cycle</Text>
                    <Text style={styles.receiptValue}>{billingCycle}</Text>
                  </View>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Payment Status</Text>
                    <Text style={[styles.receiptValue, { color: payment.status === 'paid' ? '#059669' : '#64748B' }]}>{String(payment.status || '—').toUpperCase()}</Text>
                  </View>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Valid Until</Text>
                    <Text style={styles.receiptValue}>{validUntil}</Text>
                  </View>
                </>
              )}
            </Animated.View>

            {/* Primary & Secondary Actions */}
            <AppButton
              label={checkingQr ? 'Checking Permission...' : 'Create QR Code Now →'}
              disabled={checkingQr}
              onPress={handleCreateQrNow}
              containerStyle={styles.primaryBtn}
            />

            <Pressable
              onPress={() => router.push('/payment-history')}
              style={styles.outlineBtn}>
              <Text style={styles.outlineBtnText}>View Payment Receipt &amp; History</Text>
            </Pressable>

            <Pressable
              onPress={() => router.replace('/home')}
              style={styles.linkBtn}>
              <Text style={styles.linkBtnText}>Back to Dashboard</Text>
            </Pressable>
        </>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 14 },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 32,
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  loadingText: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  checkCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
  },
  heroSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    textAlign: 'center',
  },
  amountText: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 28,
    fontWeight: '700',
    marginTop: 4,
  },
  verifiedPill: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  verifiedPillText: {
    color: '#047857',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11.5,
  },
  planCard: {
    backgroundColor: '#162D4A',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  planTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planName: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 18,
    fontWeight: '700',
  },
  planCycle: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  activeBadge: {
    backgroundColor: '#BEF264',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  activeBadgeText: {
    color: '#111827',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
  },
  limitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  limitBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    padding: 12,
    gap: 2,
  },
  limitLabel: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11.5,
  },
  limitValue: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#BEF264',
    borderRadius: 3,
  },
  usageCaption: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  receiptCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 16,
    gap: 10,
  },
  receiptTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  receiptValue: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  primaryBtn: { minHeight: 50, marginTop: 2 },
  outlineBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13.5,
  },
  linkBtn: { alignItems: 'center', paddingVertical: 10 },
  linkBtnText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
});
