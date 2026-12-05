import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

export default function PaymentStatusScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    status?: 'failed' | 'pending';
    planName?: string;
    price?: string;
    reason?: string;
    checkoutId?: string;
  }>();

  const isPending = params.status === 'pending';
  const planName = params.planName || 'Business';
  const price = params.price || '299';
  const reason = params.reason || (isPending ? 'Waiting for provider confirmation' : 'Payment declined');

  return (
    <View style={styles.page}>
      <AppHeader title={isPending ? 'Payment Pending' : 'Payment Failed'} showBack />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <Animated.View entering={FadeInUp.duration(260)} style={styles.card}>
          <View style={[styles.iconCircle, isPending ? styles.pendingBg : styles.failedBg]}>
            <SymbolView
              name={({
                ios: isPending ? 'clock.fill' : 'xmark.circle.fill',
                android: isPending ? 'schedule' : 'error',
                web: isPending ? 'schedule' : 'error',
              } as any)}
              size={42}
              tintColor={isPending ? '#D97706' : '#DC2626'}
            />
          </View>

          <Text style={styles.title}>{isPending ? 'Payment Pending' : 'Payment Failed'}</Text>
          <Text style={styles.subtitle}>
            {isPending
              ? 'Your payment is being confirmed by the provider. Do not pay again right now.'
              : "We couldn't complete your payment. Your existing subscription remains unchanged."}
          </Text>

          <View style={styles.summaryBox}>
            <Text style={styles.amount}>₹{price}.00</Text>
            <Text style={styles.planMeta}>{planName} Plan</Text>
            <Text style={styles.reasonText}>Reason: {reason}</Text>
          </View>

          {!isPending ? (
            <AppButton
              label="Retry Payment →"
              onPress={() => router.replace('/plans')}
              containerStyle={{ width: '100%' }}
            />
          ) : (
            <AppButton
              label="Check Status"
              onPress={() =>
                router.replace({
                  pathname: '/payment-processing',
                  params: { checkoutId: params.checkoutId, planName, price },
                })
              }
              containerStyle={{ width: '100%' }}
            />
          )}

          <Pressable onPress={() => router.push('/payment-history')} style={styles.linkBtn}>
            <Text style={styles.linkText}>View Transaction History</Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/home')} style={styles.linkBtn}>
            <Text style={styles.mutedLink}>Back to Dashboard</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  iconCircle: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' },
  failedBg: { backgroundColor: '#FEF2F2' },
  pendingBg: { backgroundColor: '#FFFBEB' },
  title: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22, fontWeight: '700' },
  subtitle: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  summaryBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    gap: 4,
    marginVertical: 4,
  },
  amount: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 24, fontWeight: '700' },
  planMeta: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  reasonText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, marginTop: 2 },
  linkBtn: { paddingVertical: 8 },
  linkText: { color: '#162D4A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  mutedLink: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
});
