import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getInventory, getInventoryMovements, getInventoryOverview } from '@/features/products/services/productManagementApi';
import type { InventoryItem } from '@/types/productManagement';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

type Filter = 'all' | 'low_stock' | 'out_of_stock';
const filters: Array<{ id: Filter; label: string }> = [{ id: 'all', label: 'All stock' }, { id: 'low_stock', label: 'Low stock' }, { id: 'out_of_stock', label: 'Out of stock' }];

export default function ProductInventoryScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const summary = useQuery({ queryKey: ['inventory-overview'], queryFn: getInventoryOverview });
  const items = useQuery({ queryKey: ['inventory', filter], queryFn: () => getInventory(filter) });
  const history = useQuery({ queryKey: ['inventory-movements'], queryFn: () => getInventoryMovements() });
  const data = summary.data?.data;
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['inventory-overview'] });
    void client.invalidateQueries({ queryKey: ['inventory'] });
    void client.invalidateQueries({ queryKey: ['inventory-movements'] });
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Inventory" showBack />
      <ScrollView refreshControl={<RefreshControl refreshing={summary.isRefetching || items.isRefetching} onRefresh={refresh} tintColor="#111827" />} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}><Text style={styles.eyebrow}>STOCK CONTROL</Text><Text style={styles.title}>Keep stock accurate</Text><Text style={styles.sub}>Adjustments are recorded in a permanent movement history. Negative stock is blocked.</Text></View>
        {summary.isLoading ? <ActivityIndicator color="#111827" style={{ padding: 20 }} /> : summary.isError ? <Pressable accessibilityRole="button" onPress={() => void summary.refetch()} style={styles.error}><Text style={styles.errorText}>Could not load inventory summary. Tap to retry.</Text></Pressable> : <View style={styles.stats}>{stat('In stock', data?.in_stock_products ?? 0)}{stat('Low stock', data?.low_stock_products ?? 0, '#B45309')}{stat('Out', data?.out_of_stock_products ?? 0, '#B91C1C')}</View>}
        <View style={styles.card}><View style={styles.sectionHeader}><Text style={styles.section}>Product stock</Text><Text style={styles.units}>{Number(data?.total_units || 0).toLocaleString()} units</Text></View><View style={styles.filters}>{filters.map((item) => <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ selected: filter === item.id }} onPress={() => setFilter(item.id)} style={[styles.filter, filter === item.id && styles.filterSelected]}><Text style={[styles.filterText, filter === item.id && styles.filterTextSelected]}>{item.label}</Text></Pressable>)}</View>{items.isLoading ? <ActivityIndicator color="#111827" /> : items.isError ? <Pressable accessibilityRole="button" onPress={() => void items.refetch()}><Text style={styles.errorText}>Could not load stock. Tap to retry.</Text></Pressable> : (items.data?.data || []).length === 0 ? <Text style={styles.body}>No products match this stock filter.</Text> : (items.data?.data || []).map((item) => <InventoryRow key={item.productId} item={item} onPress={() => router.push(`/products/${item.productId}`)} />)}</View>
        <View style={styles.card}><View style={styles.sectionHeader}><Text style={styles.section}>Recent movements</Text><Pressable accessibilityRole="button" onPress={() => void history.refetch()} style={styles.refresh}><Text style={styles.refreshText}>Refresh</Text></Pressable></View>{history.isLoading ? <ActivityIndicator color="#111827" /> : history.isError ? <Pressable accessibilityRole="button" onPress={() => void history.refetch()}><Text style={styles.errorText}>Could not load stock history. Tap to retry.</Text></Pressable> : (history.data?.data || []).length === 0 ? <Text style={styles.body}>No stock movements have been recorded yet.</Text> : (history.data?.data || []).slice(0, 12).map((movement) => <View key={movement.id} style={styles.movement}><View style={styles.movementInfo}><Text style={styles.movementName}>{movement.productName}</Text><Text style={styles.body}>{movement.movementType.replaceAll('_', ' ')} Â· {movement.reason || 'No reason provided'}</Text><Text style={styles.date}>{new Date(movement.createdAt).toLocaleString()}</Text></View><Text style={[styles.delta, movement.quantityChange < 0 && styles.deltaNegative]}>{movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange}</Text></View>)}</View>
      </ScrollView>
    </View>
  );
}

function stat(label: string, value: number, color = '#111827') { return <View key={label} style={styles.stat}><Text style={[styles.statValue, { color }]}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
function InventoryRow({ item, onPress }: { item: InventoryItem; onPress: () => void }) { const tint = item.availability === 'out_of_stock' ? '#B91C1C' : item.availability === 'low_stock' ? '#B45309' : '#166534'; return <Pressable accessibilityRole="button" onPress={onPress} style={styles.itemRow}><View style={styles.itemInfo}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.body}>{item.sku} Â· {item.category}</Text></View><View style={styles.itemStock}><Text style={[styles.stockValue, { color: tint }]}>{item.availableQuantity} {item.unit}</Text><Text style={styles.date}>{item.availability.replaceAll('_', ' ')}</Text></View></Pressable>; }

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' }, content: { padding: 20, gap: 14 }, hero: { padding: 20, borderRadius: 21, backgroundColor: '#111827', gap: 6 }, eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 }, title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23 }, sub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, stats: { flexDirection: 'row', gap: 8 }, stat: { flex: 1, padding: 13, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#D1D5DB', gap: 3 }, statValue: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 20 }, statLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 }, card: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#D1D5DB', padding: 16, gap: 12 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, units: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 }, filters: { flexDirection: 'row', gap: 7 }, filter: { flex: 1, minHeight: 48, borderRadius: 99, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }, filterSelected: { backgroundColor: '#111827', borderColor: '#111827' }, filterText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 }, filterTextSelected: { color: '#FFFFFF' }, itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingVertical: 11 }, itemInfo: { flex: 1, gap: 3 }, itemName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 }, itemStock: { alignItems: 'flex-end', gap: 3 }, stockValue: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, date: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10 }, movement: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 }, movementInfo: { flex: 1, gap: 3 }, movementName: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, delta: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, deltaNegative: { color: '#B91C1C' }, refresh: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }, refreshText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, error: { borderRadius: 16, backgroundColor: '#FFFFFF', padding: 17 }, errorText: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
});
