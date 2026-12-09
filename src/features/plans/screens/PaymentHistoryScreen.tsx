import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getInvoices, getPaymentHistory, getSubscriptionHistory } from '@/features/plans/services/subscriptionApi';
import { AppHeader } from '@/shared/components/app-header';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

export default function PaymentHistoryScreen() {
  const insets = useSafeAreaInsets();

  const {
    data: paymentsData,
    isLoading: loadingPay,
    isError: paymentsError,
    isFetching: fetchingPayments,
    refetch: refetchPayments,
  } = useQuery({
    queryKey: ['payments', 'history'],
    queryFn: getPaymentHistory,
  });

  const {
    data: invoicesData,
    isLoading: loadingInvoices,
    isError: invoicesError,
    isFetching: fetchingInvoices,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ['payments', 'invoices'],
    queryFn: getInvoices,
  });

  const {
    data: subHistoryData,
    isLoading: loadingSubHistory,
    isError: subHistoryError,
    isFetching: fetchingSubHistory,
    refetch: refetchSubHistory,
  } = useQuery({
    queryKey: ['subscription', 'history'],
    queryFn: getSubscriptionHistory,
  });

  const payments = paymentsData?.data || [];
  const invoices = invoicesData?.data || [];
  const subHistory = subHistoryData?.data || [];

  return (
    <View style={styles.page}>
      <AppHeader title="Payments & Invoices" showBack />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <Text style={styles.sectionTitle}>Payment Transactions</Text>
        {loadingPay ? (
          <ActivityIndicator size="large" color={DS.navy} />
        ) : paymentsError ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Payment history could not be loaded.</Text>
            <Pressable accessibilityRole="button" disabled={fetchingPayments} onPress={() => { void refetchPayments(); }} style={styles.retryButton}>
              <Text style={styles.retryText}>{fetchingPayments ? 'Retrying…' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : payments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No payment transactions yet.</Text>
          </View>
        ) : (
          payments.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.title}>Plan: {String(p.plan_id || '').toUpperCase()}</Text>
                <Text style={styles.amount}>₹{(p.amount_paise || 0) / 100}</Text>
              </View>
              <Text style={styles.sub}>
                Provider: {p.provider} • Status: {String(p.status || '—').toUpperCase()}
              </Text>
              <Text style={styles.date}>{new Date(p.paid_at).toLocaleString()}</Text>
            </View>
          ))
        )}

        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Invoices ({invoices.length})</Text>
        {loadingInvoices ? (
          <ActivityIndicator size="small" color={DS.navy} />
        ) : invoicesError ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Invoices could not be loaded.</Text>
            <Pressable accessibilityRole="button" disabled={fetchingInvoices} onPress={() => { void refetchInvoices(); }} style={styles.retryButton}>
              <Text style={styles.retryText}>{fetchingInvoices ? 'Retrying…' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : invoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No invoices generated yet.</Text>
          </View>
        ) : (
          invoices.map((inv) => (
            <Pressable
              key={inv.id}
              onPress={() => router.push({ pathname: '/invoice-details', params: { id: inv.id } })}
              style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.title}>Invoice #{inv.invoice_number}</Text>
                <Text style={styles.amount}>₹{(inv.amount_paise || 0) / 100}</Text>
              </View>
              <Text style={styles.sub}>{inv.plan_name} Plan • Tap to view receipt →</Text>
              <Text style={styles.date}>{new Date(inv.created_at).toLocaleString()}</Text>
            </Pressable>
          ))
        )}

        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Plan Activity ({subHistory.length})</Text>
        {loadingSubHistory ? (
          <ActivityIndicator size="small" color={DS.navy} />
        ) : subHistoryError ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Plan activity could not be loaded.</Text>
            <Pressable accessibilityRole="button" disabled={fetchingSubHistory} onPress={() => { void refetchSubHistory(); }} style={styles.retryButton}>
              <Text style={styles.retryText}>{fetchingSubHistory ? 'Retrying…' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : subHistory.map((h) => (
          <View key={h.id} style={styles.card}>
            <Text style={styles.title}>
              {String(h.fromPlan || '').toUpperCase()} → {String(h.toPlan || '').toUpperCase()}
            </Text>
            <Text style={styles.sub}>Action: {h.action}</Text>
            <Text style={styles.date}>{new Date(h.createdAt).toLocaleString()}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 10 },
  sectionTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700', color: '#162D4A' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#DDE7ED', padding: 14, gap: 4 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#DDE7ED', padding: 18, alignItems: 'center' },
  emptyText: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  retryButton: { minHeight: 48, minWidth: 80, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  retryText: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, color: '#162D4A' },
  amount: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#047857' },
  sub: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, color: '#64748B' },
  date: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, color: '#94A3B8' },
});
