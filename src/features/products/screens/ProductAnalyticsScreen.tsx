import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getProductAnalytics } from '@/features/products/services/productManagementApi';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

type Period = 7 | 30 | 90;
const periods: Period[] = [7, 30, 90];

export default function ProductAnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<Period>(30);
  const query = useQuery({ queryKey: ['product-analytics', days], queryFn: () => getProductAnalytics(days) });
  const data = query.data?.data;
  return (
    <View style={styles.page}>
      <AppHeader title="Product analytics" showBack />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}><Text style={styles.eyebrow}>CUSTOMER INTEREST</Text><Text style={styles.title}>See what customers view</Text><Text style={styles.heroSub}>These are catalogue views, product views and enquiries. They are not orders or confirmed sales.</Text></View>
        <View style={styles.periods}>{periods.map((period) => <Pressable key={period} accessibilityRole="radio" accessibilityState={{ selected: days === period }} onPress={() => setDays(period)} style={[styles.period, days === period && styles.periodActive]}><Text style={[styles.periodText, days === period && styles.periodTextActive]}>{period} days</Text></Pressable>)}</View>
        {query.isLoading ? <ActivityIndicator color="#111827" style={{ padding: 24 }} /> : query.isError ? <Pressable accessibilityRole="button" onPress={() => void query.refetch()} style={styles.card}><Text style={styles.error}>Could not load product analytics. Tap to retry.</Text></Pressable> : data ? <>
          <View style={styles.stats}>{stat('Catalogue visits', data.catalogue_visits)}{stat('Product views', data.product_views)}</View>
          <View style={styles.stats}>{stat('Enquiries', data.enquiries, '#365314')}{stat('Shares', data.shares)}</View>
          <View style={styles.card}><Text style={styles.section}>Top products</Text>{data.top_products?.length ? data.top_products.map((item, index) => <View key={item.id} style={styles.productRow}><View style={styles.rank}><Text style={styles.rankText}>{index + 1}</Text></View><View style={styles.productCopy}><Text style={styles.productName}>{item.name}</Text><Text style={styles.subtle}>{item.sku}</Text></View><View style={styles.productMetrics}><Text style={styles.metricNumber}>{item.views} views</Text><Text style={styles.subtle}>{item.enquiries} enquiries</Text></View></View>) : <Text style={styles.body}>Product view events will appear after customers open your published catalogues.</Text>}</View>
          {data.daily?.length ? <View style={styles.card}><Text style={styles.section}>Daily activity</Text>{data.daily.slice(-14).map((item) => { const total = Number(item.catalogueVisits || 0) + Number(item.productViews || 0) + Number(item.enquiries || 0); return <View key={String(item.date)} style={styles.daily}><Text style={styles.date}>{String(item.date)}</Text><View style={styles.barTrack}><View style={[styles.bar, { width: `${Math.min(100, total * 8)}%` }]} /></View><Text style={styles.dailyCount}>{total}</Text></View>; })}</View> : null}
          <View style={styles.note}><Text style={styles.noteTitle}>Sales are not measured</Text><Text style={styles.body}>{data.sales_note}</Text></View>
          {data.premium ? <Pressable accessibilityRole="button" onPress={() => router.push('/plans')} style={styles.upgrade}><Text style={styles.upgradeTitle}>Unlock detailed product trends</Text><Text style={styles.upgradeSub}>Advanced daily activity and top product reporting requires an eligible plan.</Text><Text style={styles.upgradeLink}>View plans â†’</Text></Pressable> : null}
        </> : null}
      </ScrollView>
    </View>
  );
}

function stat(label: string, value: number, color = '#111827') { return <View key={label} style={styles.stat}><Text style={[styles.statValue, { color }]}>{Number(value || 0).toLocaleString()}</Text><Text style={styles.statLabel}>{label}</Text></View>; }

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F7FEE7' }, content: { padding: 20, gap: 14 }, hero: { backgroundColor: '#111827', borderRadius: 22, padding: 20, gap: 7 }, eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 }, title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 }, sub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 }, heroSub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, periods: { flexDirection: 'row', gap: 8 }, period: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }, periodActive: { backgroundColor: '#111827', borderColor: '#111827' }, periodText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, periodTextActive: { color: '#FFFFFF' }, stats: { flexDirection: 'row', gap: 9 }, stat: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 18, padding: 15, gap: 4 }, statValue: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 25 }, statLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 12 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, productRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#E5E7EB' }, rank: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#ECFCCB', alignItems: 'center', justifyContent: 'center' }, rankText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, productCopy: { flex: 1, gap: 2 }, productName: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, subtle: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10 }, productMetrics: { alignItems: 'flex-end', gap: 2 }, metricNumber: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 }, daily: { flexDirection: 'row', alignItems: 'center', gap: 9 }, date: { width: 86, color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 }, barTrack: { flex: 1, height: 9, backgroundColor: '#F3F4F6', borderRadius: 99, overflow: 'hidden' }, bar: { height: '100%', borderRadius: 99, backgroundColor: '#65A30D' }, dailyCount: { width: 25, color: '#111827', textAlign: 'right', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 }, note: { backgroundColor: '#ECFCCB', borderRadius: 16, padding: 15, gap: 5 }, noteTitle: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, upgrade: { borderRadius: 18, borderWidth: 1, borderColor: '#111827', backgroundColor: '#FFFFFF', padding: 17, gap: 7 }, upgradeTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 }, upgradeSub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 17 }, upgradeLink: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, error: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
});
