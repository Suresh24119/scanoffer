import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  cancelSubscription,
  getCurrentSubscription,
  getSubscriptionPreferences,
  updateSubscriptionPreferences,
} from '@/features/plans/services/subscriptionApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function ManageSubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const {
    data: subRes,
    isLoading,
    isError: subscriptionLoadError,
    isFetching: fetchingSubscription,
    refetch: refetchSubscription,
  } = useQuery({
    queryKey: ['subscription', 'current'],
    queryFn: getCurrentSubscription,
  });

  const {
    data: prefsRes,
    isLoading: loadingPreferences,
    isError: preferencesLoadError,
    refetch: refetchPreferences,
  } = useQuery({
    queryKey: ['subscription', 'preferences'],
    queryFn: getSubscriptionPreferences,
  });

  const [renewalReminders, setRenewalReminders] = useState(true);
  const [expiryNotifs, setExpiryNotifs] = useState(true);
  const [paymentNotifs, setPaymentNotifs] = useState(true);
  const [savingPreferences, setSavingPreferences] = useState(false);

  useEffect(() => {
    if (prefsRes?.data) {
      setRenewalReminders(prefsRes.data.renewal_reminders);
      setExpiryNotifs(prefsRes.data.expiry_notifications);
      setPaymentNotifs(prefsRes.data.payment_notifications);
    }
  }, [prefsRes]);

  const sub = subRes?.data;
  const planId = sub?.plan_id || 'free';
  const planName = sub?.plan_name || 'Free';
  const qrUsed = sub?.usage?.qr_used ?? 0;
  const qrLimit = sub?.usage?.qr_limit ?? 1;
  const qrRemaining = sub?.usage?.qr_remaining ?? Math.max(0, qrLimit - qrUsed);
  const usagePct = qrLimit > 0 ? Math.min(100, Math.round((qrUsed / qrLimit) * 100)) : 0;
  const autoRenew = Boolean(sub?.auto_renew);
  const isExpired = Boolean(sub?.is_expired);

  const cancelMut = useMutation({
    mutationFn: cancelSubscription,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      Toast.show({
        type: 'info',
        text1: 'Auto-Renewal Cancelled',
        text2: res.message || 'Paid access remains active until period end.',
      });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Cancel Failed', text2: extractErrorMessage(e, 'Error') }),
  });

  const handleTogglePref = (
    key: 'renewal_reminders' | 'expiry_notifications' | 'payment_notifications',
    val: boolean,
  ) => {
    if (savingPreferences || loadingPreferences || preferencesLoadError) return;
    const previous = {
      renewal_reminders: renewalReminders,
      expiry_notifications: expiryNotifs,
      payment_notifications: paymentNotifs,
    };
    const next = {
      renewal_reminders: key === 'renewal_reminders' ? val : renewalReminders,
      expiry_notifications: key === 'expiry_notifications' ? val : expiryNotifs,
      payment_notifications: key === 'payment_notifications' ? val : paymentNotifs,
    };
    setRenewalReminders(next.renewal_reminders);
    setExpiryNotifs(next.expiry_notifications);
    setPaymentNotifs(next.payment_notifications);
    setSavingPreferences(true);
    void updateSubscriptionPreferences(next)
      .then(() => queryClient.invalidateQueries({ queryKey: ['subscription', 'preferences'] }))
      .catch((err) => {
        setRenewalReminders(previous.renewal_reminders);
        setExpiryNotifs(previous.expiry_notifications);
        setPaymentNotifs(previous.payment_notifications);
        Toast.show({
          type: 'error',
          text1: 'Preferences Not Saved',
          text2: extractErrorMessage(err, 'Please check your connection and retry.'),
        });
      })
      .finally(() => setSavingPreferences(false));
  };

  const confirmCancel = () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Cancel auto-renewal? Your paid access continues until expiry.')) {
        cancelMut.mutate();
      }
      return;
    }
    Alert.alert(
      'Cancel Auto-Renewal',
      'Your paid plan will stay active until the end of your current billing period.',
      [
        { text: 'Keep Plan', style: 'cancel' },
        { text: 'Cancel Renewal', style: 'destructive', onPress: () => cancelMut.mutate() },
      ],
    );
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Manage Subscription" showBack />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {isLoading && !sub ? (
          <ActivityIndicator size="large" color={DS.navy} style={{ marginTop: 32 }} />
        ) : subscriptionLoadError || !sub ? (
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Subscription details unavailable</Text>
            <Text style={styles.prefHint}>We could not confirm your plan or QR allowance. Retry before managing billing.</Text>
            <AppButton
              label={fetchingSubscription ? 'Retrying…' : 'Retry'}
              disabled={fetchingSubscription}
              onPress={() => { void refetchSubscription(); }}
            />
          </View>
        ) : (
          <>
            {isExpired ? (
              <View style={styles.expiredBanner}>
                <Text style={styles.expiredTitle}>Subscription Expired</Text>
                <Text style={styles.expiredSub}>
                  Your paid plan has expired. Renew now to unlock higher QR limits. Existing QR codes remain scannable.
                </Text>
              </View>
            ) : null}

            {/* Current Plan & Usage Card */}
            <View style={styles.planCard}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.kicker}>CURRENT PLAN</Text>
                  <Text style={styles.planTitle}>{planName} Plan</Text>
                </View>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>{isExpired ? 'EXPIRED' : 'ACTIVE'}</Text>
                </View>
              </View>

              <View style={styles.usageRow}>
                <Text style={styles.usageLabel}>QR Codes Used</Text>
                <Text style={styles.usageCount}>
                  {qrUsed} / {qrLimit} ({qrRemaining} remaining)
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${usagePct}%` }]} />
              </View>

              {sub?.expires_at ? (
                <Text style={styles.expiryNote}>
                  {autoRenew ? 'Renews on: ' : 'Access valid until: '}
                  {new Date(sub.expires_at).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              ) : null}
            </View>

            {/* Plan Actions */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Plan &amp; Billing Actions</Text>
              <AppButton
                label="Upgrade / Change Plan →"
                onPress={() => router.push('/plans')}
              />
              <Pressable
                onPress={() => router.push('/payment-history')}
                style={styles.outlineBtn}>
                <Text style={styles.outlineBtnText}>Payment History &amp; Invoices</Text>
              </Pressable>
              <Text style={styles.prefHint}>
                Razorpay subscriptions are linked to your ScanOffer account. App Store and Google Play purchase restoration is not available.
              </Text>
              {planId !== 'free' && autoRenew ? (
                <Pressable
                  onPress={confirmCancel}
                  disabled={cancelMut.isPending}
                  style={styles.dangerBtn}>
                  <Text style={styles.dangerBtnText}>
                    {cancelMut.isPending ? 'Cancelling...' : 'Cancel Auto-Renewal'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Subscription Settings */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Subscription Preferences</Text>
              {preferencesLoadError ? (
                <View>
                  <Text style={styles.prefHint}>Could not load saved preferences. Retry before changing them.</Text>
                  <AppButton label="Retry preferences" variant="secondary" onPress={() => { void refetchPreferences(); }} />
                </View>
              ) : null}
              <View style={styles.prefRow}>
                <Text style={styles.prefLabel}>Renewal Reminders</Text>
                <Switch
                  value={renewalReminders}
                  disabled={loadingPreferences || preferencesLoadError || savingPreferences}
                  onValueChange={(v) => handleTogglePref('renewal_reminders', v)}
                  trackColor={{ false: '#CBD5E1', true: '#162D4A' }}
                />
              </View>
              <View style={styles.prefRow}>
                <Text style={styles.prefLabel}>Expiry Notifications</Text>
                <Switch
                  value={expiryNotifs}
                  disabled={loadingPreferences || preferencesLoadError || savingPreferences}
                  onValueChange={(v) => handleTogglePref('expiry_notifications', v)}
                  trackColor={{ false: '#CBD5E1', true: '#162D4A' }}
                />
              </View>
              <View style={styles.prefRow}>
                <Text style={styles.prefLabel}>Payment Receipts &amp; Alerts</Text>
                <Switch
                  value={paymentNotifs}
                  disabled={loadingPreferences || preferencesLoadError || savingPreferences}
                  onValueChange={(v) => handleTogglePref('payment_notifications', v)}
                  trackColor={{ false: '#CBD5E1', true: '#162D4A' }}
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 14 },
  expiredBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  expiredTitle: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  expiredSub: { color: '#7F1D1D', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12.5 },
  planCard: {
    backgroundColor: '#162D4A',
    borderRadius: 12,
    padding: 18,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { color: '#F38C38', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10.5, letterSpacing: 0.8 },
  planTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22, fontWeight: '700' },
  statusPill: { backgroundColor: '#BEF264', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  statusPillText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  usageRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  usageLabel: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12.5 },
  usageCount: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#BEF264', borderRadius: 3 },
  expiryNote: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 16,
    gap: 10,
  },
  cardHeading: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700' },
  outlineBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { color: '#162D4A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  dangerBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLabel: { color: '#334155', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13.5 },
  prefHint: { color: '#B45309', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
});
