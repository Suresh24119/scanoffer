import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getInvoiceDetails } from '@/features/plans/services/subscriptionApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { DS } from '@/shared/constants/theme';
import { useLocalSearchParams } from '@/shared/utils/navigation';

export default function InvoiceDetailsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const invoiceId = params.id || '';

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['payments', 'invoice', invoiceId],
    queryFn: () => getInvoiceDetails(invoiceId),
    enabled: Boolean(invoiceId),
  });

  const inv = data?.data;
  const amount = inv ? ((inv.amount_paise || 0) / 100).toFixed(2) : '0.00';

  const handleShareInvoice = async () => {
    if (!inv) return;
    await Share.share({
      message: `ScanOffer Invoice #${inv.invoice_number}\nPlan: ${inv.plan_name}\nAmount: INR ${amount}\nDate: ${new Date(inv.created_at).toLocaleDateString('en-IN')}`,
    }).catch(() => {});
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Invoice Details" showBack />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {isLoading ? (
          <ActivityIndicator size="large" color={DS.navy} style={{ marginTop: 32 }} />
        ) : isError ? (
          <View style={styles.card}>
            <Text style={styles.title}>Could not load this invoice.</Text>
            <AppButton label={isFetching ? 'Retrying...' : 'Retry'} disabled={isFetching} onPress={() => { void refetch(); }} />
          </View>
        ) : !inv ? (
          <View style={styles.card}>
            <Text style={styles.title}>Invoice not found.</Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.kicker}>TAX INVOICE / RECEIPT</Text>
              <Text style={styles.title}>Invoice #{inv.invoice_number}</Text>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={styles.label}>Plan</Text>
                <Text style={styles.val}>{inv.plan_name} Plan</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Payment ID</Text>
                <Text style={styles.val}>{inv.payment_id}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Billing Date</Text>
                <Text style={styles.val}>{new Date(inv.created_at).toLocaleDateString('en-IN')}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Status</Text>
                <Text style={[styles.val, { color: '#059669' }]}>PAID</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={styles.totalLabel}>Total Paid</Text>
                <Text style={styles.totalVal}>â‚¹{amount}</Text>
              </View>
            </View>

            <AppButton label="Share / Download Receipt â†—" onPress={handleShareInvoice} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 18,
    gap: 10,
  },
  kicker: { color: '#E87722', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10.5, letterSpacing: 0.8 },
  title: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  val: { color: '#162D4A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  totalLabel: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  totalVal: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, fontWeight: '700' },
});
