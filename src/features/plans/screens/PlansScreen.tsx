import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  cancelSubscription,
  getCurrentSubscription,
  getSubscriptionPlans,
} from '@/features/plans/services/subscriptionApi';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

import { BillingCadenceToggle } from '@/features/plans/components/BillingCadenceToggle';
import { PlanGuaranteeBanner } from '@/features/plans/components/PlanGuaranteeBanner';
import { PlanTierCard } from '@/features/plans/components/PlanTierCard';
import { BillingCadence, PlanTier } from '@/features/plans/types';
import { AppHeader } from '@/shared/components/app-header';

function mapBackendPlans(rawPlans: any[]): PlanTier[] {
  return rawPlans.map((p) => ({
    id: p.id,
    name: p.name,
    priceMonthly: `₹${p.monthly_price ?? 0}`,
    priceYearly: `₹${p.yearly_price ?? 0}`,
    qrLimit: `${p.qr_limit ?? 1} Dynamic QR Code${(p.qr_limit ?? 1) > 1 ? 's' : ''}`,
    isPopular: p.id === 'business',
    features: [
      `Up to ${Number(p.scan_limit ?? 500).toLocaleString('en-IN')} tracked scans / month`,
      `Up to ${p.shop_limit ?? 1} shop${(p.shop_limit ?? 1) > 1 ? 's' : ''}`,
      p.features?.custom_logo ? 'Custom QR logo & branding' : 'Standard PNG QR download',
      p.features?.loyalty ? 'Loyalty & Coupon system included' : 'Unlimited content updates',
    ],
  }));
}

export default function PlansScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [cadence, setCadence] = useState<BillingCadence>('monthly');
  const [selectedPlan, setSelectedPlan] = useState('business');

  const {
    data: plansData,
    isLoading: loadingPlans,
    isError: plansError,
    refetch: refetchPlans,
  } = useQuery({
    queryKey: ['subscription', 'plans'],
    queryFn: getSubscriptionPlans,
  });

  const { data: currentSub } = useQuery({
    queryKey: ['subscription', 'current'],
    queryFn: getCurrentSubscription,
  });

  const rawPlans = plansData?.data || [];
  const plansList = mapBackendPlans(rawPlans);
  const razorpayConfigured = plansData?.payment_providers?.razorpay === true;

  const currentPlanId = currentSub?.data?.plan_id || 'free';
  const currentPlanName = currentSub?.data?.plan_name || 'Free';
  const qrUsed = currentSub?.data?.usage?.qr_used ?? 0;
  const qrLimit = currentSub?.data?.usage?.qr_limit ?? 1;
  const usagePct = qrLimit > 0 ? Math.min(100, Math.round((qrUsed / qrLimit) * 100)) : 0;
  const autoRenew = Boolean(currentSub?.data?.auto_renew);

  const selectedRaw = rawPlans.find((p) => p.id === selectedPlan);
  const selectedPrice = cadence === 'yearly' ? (selectedRaw?.yearly_price ?? 0) : (selectedRaw?.monthly_price ?? 0);

  const cancelMutation = useMutation({
    mutationFn: () => cancelSubscription(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      Toast.show({
        type: 'info',
        text1: 'Auto-Renewal Cancelled',
        text2: res.message || 'Paid access remains active until period end.',
      });
    },
    onError: (err) => {
      Toast.show({
        type: 'error',
        text1: 'Cancel Failed',
        text2: extractErrorMessage(err, 'Could not cancel auto-renewal.'),
      });
    },
  });

  const handleSelectPlan = (plan: PlanTier, _priceLabel: string) => {
    void Haptics.selectionAsync().catch(() => {});
    setSelectedPlan(plan.id);
  };

  const handleSubscribeNow = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const target = plansList.find((p) => p.id === selectedPlan);
    if (!target) return;

    if (target.id === currentPlanId) {
      Toast.show({ type: 'info', text1: 'Current Plan', text2: `You are already on the ${target.name} plan.` });
      return;
    }
    if (target.id === 'free') {
      cancelMutation.mutate();
      return;
    }

    if (!razorpayConfigured) {
      Toast.show({
        type: 'error',
        text1: 'Checkout is not configured',
        text2: 'The server needs Razorpay credentials before you can subscribe.',
      });
      return;
    }

    router.push({
      pathname: '/checkout',
      params: {
        planId: target.id,
        planName: target.name,
        cadence,
        price: String(selectedPrice),
        qrLimit: String(selectedRaw?.qr_limit ?? 5),
      },
    });
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Subscription Plans" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 140 + insets.bottom },
        ]}>
        {/* Midnight & Lime Hero + QR Usage Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.planBadge}>
              <Text style={styles.planBadgeText}>{currentPlanName} Plan</Text>
            </View>
            {currentPlanId !== 'free' && autoRenew ? (
              <Pressable
                onPress={() => cancelMutation.mutate()}
                disabled={cancelMutation.isPending}
                style={styles.cancelAutoBtn}>
                <Text style={styles.cancelAutoText}>
                  {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Auto-Renew'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.heroTitle}>Unlock your business potential.</Text>
          <Text style={styles.heroSub}>More QR Codes. More Customers. More Growth.</Text>

          <View style={styles.usageBox}>
            <View style={styles.usageTopRow}>
              <Text style={styles.usageLabel}>Current QR Usage</Text>
              <Text style={styles.usageCount}>
                {qrUsed} / {qrLimit}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${usagePct}%` }]} />
            </View>
            <Text style={styles.usageHint}>
              {qrUsed >= qrLimit
                ? 'Upgrade to create more dynamic QR codes.'
                : `${qrLimit - qrUsed} QR code${qrLimit - qrUsed === 1 ? '' : 's'} remaining on your plan.`}
            </Text>
          </View>
        </View>

        <BillingCadenceToggle cadence={cadence} onChange={setCadence} />

        {loadingPlans && plansList.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#111827" />
            <Text style={styles.subtext}>Loading plans from server...</Text>
          </View>
        ) : plansError ? (
          <View style={styles.loadingBox}>
            <Text style={styles.errorText}>Could not load subscription plans.</Text>
            <Pressable onPress={() => { void refetchPlans(); }} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.plansList}>
            {plansList.map((plan, index) => (
              <PlanTierCard
                key={plan.id}
                plan={plan}
                index={index}
                cadence={cadence}
                isSelected={selectedPlan === plan.id}
                isCurrent={plan.id === currentPlanId}
                onSelect={handleSelectPlan}
              />
            ))}
          </View>
        )}

        <PlanGuaranteeBanner />

        <View style={styles.linksRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/manage-subscription')}
            style={styles.linkBtn}>
            <Text style={styles.linkBtnText}>Manage Subscription</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/payment-history')}
            style={styles.linkBtn}>
            <Text style={styles.linkBtnText}>Payment History</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Sticky Subscribe Now Bar (Web checkout only; native mobile hides external digital checkout for Play/App Store compliance) */}
      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {Platform.OS === 'web' ? (
          <>
            {selectedPlan !== currentPlanId && selectedPlan !== 'free' && !razorpayConfigured ? (
              <Text style={styles.secureNote}>Online checkout is unavailable until Razorpay is configured on the server.</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={loadingPlans || plansError || (selectedPlan !== currentPlanId && selectedPlan !== 'free' && !razorpayConfigured)}
              onPress={handleSubscribeNow}
              style={({ pressed }) => [styles.subscribeBtn, (loadingPlans || plansError || (selectedPlan !== currentPlanId && selectedPlan !== 'free' && !razorpayConfigured)) && { opacity: 0.55 }, pressed && { opacity: 0.9 }]}>
              <Text style={styles.subscribeBtnText}>
                {selectedPlan === currentPlanId
                  ? `${selectedRaw?.name || 'Current'} Plan Active`
                  : selectedPlan === 'free'
                    ? 'Switch to Free Plan'
                    : razorpayConfigured
                      ? `Subscribe Now — ₹${selectedPrice}`
                      : 'Payment Setup Required'}
              </Text>
            </Pressable>
            {razorpayConfigured ? <Text style={styles.secureNote}>Secure Payment · Subscription Management</Text> : null}
          </>
        ) : (
          <Text style={styles.secureNote}>
            Current Plan: {currentPlanName}. Plan changes are managed via your ScanOffer account portal.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planBadge: {
    backgroundColor: '#BEF264',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  planBadgeText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22 },
  heroSub: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  usageBox: {
    backgroundColor: '#1F2937',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    marginTop: 4,
  },
  usageTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  usageLabel: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  usageCount: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  progressTrack: { height: 7, borderRadius: 999, backgroundColor: '#374151', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#BEF264', borderRadius: 999 },
  usageHint: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  subtext: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, textAlign: 'center' },
  plansList: { gap: 10 },
  loadingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  errorText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  retryBtn: { backgroundColor: '#111827', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8 },
  retryBtnText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  cancelAutoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#7F1D1D',
  },
  cancelAutoText: { color: '#FECACA', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  linksRow: { flexDirection: 'row', gap: 10 },
  linkBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 6,
  },
  subscribeBtn: {
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribeBtnText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  secureNote: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
    textAlign: 'center',
  },
});
