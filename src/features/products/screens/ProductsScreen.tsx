import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { archiveManagedProduct, getProductDashboard, listManagedProducts, restoreManagedProduct } from '@/features/products/services/productManagementApi';
import type { ManagedProduct } from '@/types/productManagement';
import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { SkeletonPulse, SkeletonShape } from '@/shared/components/skeleton-pulse';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { ProductListSkeleton } from '@/features/products/components/ProductListSkeleton';

type Filter = 'all' | 'published' | 'draft' | 'archived' | 'low_stock' | 'out_of_stock';

const FILTERS: Array<{ id: Filter; label: string; status?: string; stock?: string }> = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published', status: 'published' },
  { id: 'draft', label: 'Drafts', status: 'draft' },
  { id: 'archived', label: 'Archived', status: 'archived' },
  { id: 'low_stock', label: 'Low stock', stock: 'low_stock' },
  { id: 'out_of_stock', label: 'Out of stock', stock: 'out_of_stock' },
];

function Metric({ label, value, color = DS.navy }: { label: string; value: number | string; color?: string }) {
  return <View style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={[styles.metricLabel, { color }]}>{label}</Text></View>;
}

function ProductRow({ product, onOpen, onArchive }: { product: ManagedProduct; onOpen: () => void; onArchive: () => void }) {
  const badge = product.status === 'published' ? styles.badgeGreen : product.status === 'hidden' ? styles.badgeAmber : styles.badgeGray;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={product.status === 'archived' ? `Restore ${product.name}` : `Open ${product.name}`} onPress={product.status === 'archived' ? onArchive : onOpen} style={({ pressed }) => [styles.productCard, pressed && styles.pressed]}>
      <View style={styles.productThumb}>{product.imageUrl ? <Image accessibilityLabel={`${product.name} product image`} source={{ uri: product.imageUrl }} style={styles.productImage} /> : <Text style={styles.thumbGlyph}>â–¡</Text>}</View>
      <View style={styles.productInfo}>
        <View style={styles.productTitleRow}><Text numberOfLines={1} style={styles.productTitle}>{product.name}</Text><View style={[styles.badge, badge]}><Text style={styles.badgeText}>{product.status}</Text></View></View>
        <Text style={styles.productMeta}>{product.sku} Â· {product.category}</Text>
        <Text style={styles.productPrice}>â‚¹{Number(product.sellingPrice || 0).toFixed(2)}{product.mrp > product.sellingPrice ? `  Â·  MRP â‚¹${Number(product.mrp).toFixed(2)}` : ''}</Text>
        <Text style={[styles.stock, product.availability === 'out_of_stock' ? styles.outOfStock : product.stock !== null && product.stock <= product.lowStockThreshold ? styles.lowStock : null]}>
          {product.trackInventory ? `${product.stock ?? 0} ${product.unit} in stock` : 'Inventory not tracked'}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={product.status === 'archived' ? `Restore ${product.name}` : `Archive ${product.name}`} hitSlop={8} onPress={(event) => { event.stopPropagation(); onArchive(); }} style={styles.moreButton}>
        <Text style={styles.moreText}>{product.status === 'archived' ? 'â†»' : 'â€¢â€¢â€¢'}</Text>
      </Pressable>
    </Pressable>
  );
}

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const currentFilter = FILTERS.find((item) => item.id === filter)!;
  const dashboard = useQuery({ queryKey: ['product-dashboard'], queryFn: getProductDashboard });
  const productsQuery = useQuery({
    queryKey: ['managed-products', search, currentFilter],
    queryFn: () => listManagedProducts({ search: search.trim() || undefined, status: currentFilter.status, stock: currentFilter.stock, limit: 50 }),
  });
  const products = productsQuery.data?.data || [];
  const metrics = dashboard.data?.data;
  const refreshing = dashboard.isRefetching || productsQuery.isRefetching;
  const stats = useMemo(() => [
    { label: 'Published', value: metrics?.active_products ?? 'â€”' },
    { label: 'Low stock', value: metrics?.low_stock_products ?? 'â€”', color: '#B45309' },
    { label: 'Out of stock', value: metrics?.out_of_stock_products ?? 'â€”', color: '#B91C1C' },
  ], [metrics]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['product-dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['managed-products'] });
  };

  const activeProductsCount = Math.max(0, Number(metrics?.total_products ?? 0) - Number(metrics?.archived_products ?? 0));
  const productLimit = Number(metrics?.limits?.products ?? 100);
  const handleAddProduct = () => {
    if (productLimit > 0 && activeProductsCount >= productLimit) {
      setShowUpgradeModal(true);
      return;
    }
    router.push('/products/create');
  };

  const archive = (product: ManagedProduct) => product.status === 'archived' ? Alert.alert(
    'Restore product?',
    `${product.name} will return as a private draft. Its stock and history remain attached.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Restore', onPress: async () => { try { await restoreManagedProduct(product.id); refresh(); } catch (error: any) { Alert.alert('Could not restore', error?.response?.data?.error || 'Try again.'); } } }],
  ) : Alert.alert(
    'Archive product?',
    `${product.name} will be removed from public catalogues. Its stock and history will be kept.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Archive', style: 'destructive', onPress: async () => {
        try { await archiveManagedProduct(product.id); refresh(); }
        catch (error: any) { Alert.alert('Could not archive', error?.response?.data?.error || 'Try again.'); }
      } },
    ],
  );

  return (
    <View style={styles.page}>
      <AppHeader title="Product catalogue" showBack />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={DS.navy} />}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(28, insets.bottom + 20) }]}>
        <View style={styles.hero}>
          <View style={styles.heroText}><Text style={styles.eyebrow}>YOUR CATALOGUE</Text><Text style={styles.heroTitle}>Products, stock and QR catalogues</Text><Text style={styles.heroSub}>Changes to a published product appear on its permanent QR page.</Text></View>
          <Text style={styles.heroIcon}>â–¦</Text>
        </View>

        {dashboard.isLoading ? (
          <SkeletonPulse style={styles.metricsCard}>
            <SkeletonShape width="34%" height={17} />
            <View style={styles.metricsRow}>
              {Array.from({ length: 3 }, (_, index) => (
                <View key={index} style={styles.metric}>
                  <SkeletonShape width="55%" height={22} />
                  <SkeletonShape width="78%" height={11} />
                </View>
              ))}
            </View>
          </SkeletonPulse>
        ) : dashboard.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void dashboard.refetch()} style={styles.errorCard}><Text style={styles.errorTitle}>Could not load product summary</Text><Text style={styles.linkText}>Tap to retry</Text></Pressable>
        ) : (
          <View style={styles.metricsCard}>
            <View style={styles.metricsHeader}><Text style={styles.sectionTitle}>Overview</Text><Text style={styles.plan}>{Math.max(0, Number(metrics?.total_products ?? 0) - Number(metrics?.archived_products ?? 0))}/{metrics?.limits?.products ?? 0} products Â· {metrics?.total_catalogues ?? 0} catalogues</Text></View>
            <View style={styles.metricsRow}>{stats.map((item) => <Metric key={item.label} label={item.label} value={item.value} color={item.color} />)}</View>
          </View>
        )}

        <View style={styles.primaryActions}>
          <AppButton label="Add product" trailing="+" onPress={handleAddProduct} containerStyle={styles.actionButton} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/products/catalogues')} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Catalogues</Text></Pressable>
        </View>

        <View style={styles.toolsCard}>
          <Text style={styles.sectionTitle}>Manage store</Text>
          <View style={styles.toolsGrid}>
            <Tool label="Inventory" detail="Adjustments and history" glyph="â–¤" onPress={() => router.push('/products/inventory')} />
            <Tool label="Categories" detail="Organize products" glyph="â–¦" onPress={() => router.push('/products/categories')} />
            <Tool label="Import / export" detail="CSV and Excel" glyph="â‡…" onPress={() => router.push('/products/import')} />
            <Tool label="Analytics" detail="Views and enquiries" glyph="â†—" onPress={() => router.push('/products/analytics')} />
          </View>
        </View>

        <View style={styles.listHeader}><View><Text style={styles.sectionTitle}>Products</Text><Text style={styles.listCount}>{productsQuery.data?.pagination?.total ?? products.length} items</Text></View><Pressable accessibilityRole="button" onPress={handleAddProduct} style={styles.smallAdd}><Text style={styles.smallAddText}>+ Add</Text></Pressable></View>
        <TextInput accessibilityLabel="Search products by name, SKU, or barcode" value={search} onChangeText={setSearch} placeholder="Search name, SKU or barcode" placeholderTextColor="#4B5563" returnKeyType="search" style={styles.search} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: filter === item.id }} onPress={() => setFilter(item.id)} style={[styles.filter, filter === item.id && styles.filterActive]}><Text style={[styles.filterText, filter === item.id && styles.filterTextActive]}>{item.label}</Text></Pressable>)}
        </ScrollView>

        {productsQuery.isLoading ? <ProductListSkeleton /> : productsQuery.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void productsQuery.refetch()} style={styles.errorCard}><Text style={styles.errorTitle}>Could not load products</Text><Text style={styles.linkText}>Tap to retry</Text></Pressable>
        ) : products.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.emptyGlyph}>â–¦</Text><Text style={styles.emptyTitle}>{search ? 'No matching products' : 'Your catalogue is ready for its first product'}</Text><Text style={styles.emptySub}>{search ? 'Try a different name or SKU.' : 'Add product details, set a price, then publish when the listing is ready.'}</Text>{!search && <AppButton label="Add your first product" onPress={() => router.push('/products/create')} />}</View>
        ) : products.map((product) => <ProductRow key={product.id} product={product} onOpen={() => router.push(`/products/${product.id}`)} onArchive={() => archive(product)} />)}
      </ScrollView>
      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName="Free"
        qrUsed={activeProductsCount}
        qrLimit={productLimit}
        metricLabel="Products Used"
        metricUsed={activeProductsCount}
        metricLimit={productLimit}
        message={`Your plan allows up to ${productLimit} products. Upgrade your plan to add more products.`}
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />
    </View>
  );
}

function Tool({ label, detail, glyph, onPress }: { label: string; detail: string; glyph: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tool, pressed && styles.pressed]}><Text style={styles.toolGlyph}>{glyph}</Text><Text style={styles.toolLabel}>{label}</Text><Text style={styles.toolDetail}>{detail}</Text></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  content: { padding: 20, gap: 16 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#111827', borderRadius: 22, padding: 20 },
  heroText: { flex: 1, gap: 7 }, eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 21, lineHeight: 28 }, heroSub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, heroIcon: { color: '#BEF264', fontSize: 32, fontWeight: '700' },
  metricsCard: { backgroundColor: '#FFFFFF', borderColor: '#D1D5DB', borderWidth: 1, borderRadius: 20, padding: 16, gap: 14 }, metricsHeader: { gap: 3 }, sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17 }, plan: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 }, metricsRow: { flexDirection: 'row', justifyContent: 'space-between' }, metric: { flex: 1, gap: 3 }, metricValue: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 22 }, metricLabel: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  primaryActions: { flexDirection: 'row', gap: 10, alignItems: 'center' }, actionButton: { flex: 1, minHeight: 50, backgroundColor: '#111827', borderRadius: 14 }, secondaryAction: { minHeight: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: '#BEF264', paddingHorizontal: 17, borderRadius: 14 }, secondaryActionText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  toolsCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#D1D5DB', padding: 16, gap: 12 }, toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, tool: { width: '48%', minHeight: 105, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 15, padding: 12, gap: 4, backgroundColor: '#FFFFFF' }, toolGlyph: { color: '#111827', fontSize: 21 }, toolLabel: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, toolDetail: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 15 },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }, listCount: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, marginTop: 3 }, smallAdd: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#111827' }, smallAddText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, search: { minHeight: 52, borderRadius: 14, backgroundColor: '#FFFFFF', borderColor: '#D1D5DB', borderWidth: 1, paddingHorizontal: 15, color: '#111827', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 15 }, filters: { gap: 8, paddingRight: 16 }, filter: { minHeight: 48, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' }, filterActive: { backgroundColor: '#111827', borderColor: '#111827' }, filterText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, filterTextActive: { color: '#FFFFFF' },
  productCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#D1D5DB', padding: 12 }, productThumb: { width: 64, height: 64, backgroundColor: '#ECFCCB', borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, productImage: { width: '100%', height: '100%' }, thumbGlyph: { color: '#365314', fontSize: 25 }, productInfo: { flex: 1, gap: 4, minWidth: 0 }, productTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, productTitle: { flexShrink: 1, color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 }, productMeta: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 }, productPrice: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, stock: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 }, lowStock: { color: '#B45309' }, outOfStock: { color: '#B91C1C' }, badge: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3 }, badgeGreen: { backgroundColor: '#DCFCE7' }, badgeAmber: { backgroundColor: '#FEF3C7' }, badgeGray: { backgroundColor: '#F3F4F6' }, badgeText: { color: '#374151', textTransform: 'capitalize', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 9 }, moreButton: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center' }, moreText: { color: '#4B5563', fontSize: 16, fontWeight: '700' },
  emptyCard: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, backgroundColor: '#FFFFFF', padding: 22, alignItems: 'center', gap: 10 }, emptyGlyph: { fontSize: 32, color: '#65A30D' }, emptyTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16, textAlign: 'center' }, emptySub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: 4 }, loading: { padding: 24 }, errorCard: { backgroundColor: '#FFFFFF', borderColor: '#FECACA', borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 }, errorTitle: { color: '#991B1B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 }, linkText: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, pressed: { opacity: 0.75 },
});
