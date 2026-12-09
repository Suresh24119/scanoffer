import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { adjustInventory, createProductQr, getInventoryMovements, getManagedProduct, setProductStatus } from '@/features/products/services/productManagementApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

export default function ProductDetailScreen() {
  const { id: routeId } = useLocalSearchParams<{ id?: string }>();
  const id = typeof routeId === 'string' ? routeId : '';
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('Stock count correction');
  const [movementType, setMovementType] = useState<'stock_in' | 'stock_out'>('stock_in');
  const productQuery = useQuery({ queryKey: ['managed-product', id], queryFn: () => getManagedProduct(id), enabled: Boolean(id) });
  const movementsQuery = useQuery({ queryKey: ['product-movements', id], queryFn: () => getInventoryMovements(id), enabled: Boolean(id) });
  const product = productQuery.data?.data;

  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['managed-product', id] }),
    queryClient.invalidateQueries({ queryKey: ['managed-products'] }),
    queryClient.invalidateQueries({ queryKey: ['product-dashboard'] }),
    queryClient.invalidateQueries({ queryKey: ['product-movements', id] }),
  ]);

  const statusMutation = useMutation({
    mutationFn: () => setProductStatus(id, product?.status === 'published' ? 'draft' : 'published', product?.version || 1),
    onSuccess: () => { void refresh(); },
    onError: (error: any) => Alert.alert('Could not change visibility', error?.response?.data?.error || 'Refresh the product and try again.'),
  });
  const stockMutation = useMutation({
    mutationFn: () => adjustInventory({
      product_id: id, movement_type: movementType, quantity_change: Number(quantity), reason: reason.trim(),
      idempotency_key: `stock-${id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }),
    onSuccess: async () => { setQuantity(''); await refresh(); },
    onError: (error: any) => Alert.alert('Stock was not changed', error?.response?.data?.error || 'Check the quantity and try again.'),
  });

  const createQr = async () => {
    try {
      const response = await createProductQr(id);
      const url = response.data?.permanent_url;
      Alert.alert('Product QR ready', url ? `Permanent URL\n${url}` : 'The QR has been created.', url ? [{ text: 'Done' }, { text: 'Open link', onPress: () => void Linking.openURL(url) }] : [{ text: 'Done' }]);
      await refresh();
    } catch (error: any) {
      const body = error?.response?.data;
      Alert.alert(body?.data?.show_upgrade_modal ? 'QR plan limit reached' : 'Could not create QR', body?.error || 'Publish the product and try again.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]);
    }
  };

  if (productQuery.isLoading) return <View style={styles.page}><AppHeader title="Product details" showBack /><ActivityIndicator style={{ marginTop: 36 }} color="#111827" /></View>;
  if (!product) return <View style={styles.page}><AppHeader title="Product details" showBack /><Pressable onPress={() => void productQuery.refetch()} style={styles.notice}><Text style={styles.noticeText}>Could not load this product. Tap to retry.</Text></Pressable></View>;

  return (
    <View style={styles.page}>
      <AppHeader title="Product details" showBack rightAction={<Pressable accessibilityRole="button" accessibilityLabel="Edit product" onPress={() => router.push(`/products/${id}/edit`)} style={styles.headerAction}><Text style={styles.headerActionText}>Edit</Text></Pressable>} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}><View style={styles.heroTitleRow}><Text style={styles.name}>{product.name}</Text><Text style={styles.status}>{product.status}</Text></View><Text style={styles.meta}>{product.sku}{product.barcode ? ` · ${product.barcode}` : ''} · {product.category}</Text><View style={styles.priceRow}><Text style={styles.price}>₹{Number(product.sellingPrice).toFixed(2)}</Text>{product.mrp > product.sellingPrice && <Text style={styles.mrp}>MRP ₹{Number(product.mrp).toFixed(2)}</Text>}</View></View>
          <View style={styles.card}><Text style={styles.section}>Listing</Text><Info label="Brand" value={product.brand || '—'} /><Info label="Description" value={product.description || 'No description'} /><Info label="Unit" value={product.unit} /><Info label="Visibility" value={product.status === 'published' ? 'Visible to customers' : 'Private draft'} /><AppButton label={statusMutation.isPending ? 'Updating…' : product.status === 'published' ? 'Move to draft' : 'Publish product'} variant={product.status === 'published' ? 'secondary' : 'primary'} onPress={() => statusMutation.mutate()} /></View>
          <View style={styles.card}><Text style={styles.section}>Inventory</Text>{product.trackInventory ? product.hasVariants ? <><Info label="Variant-managed stock" value={`${product.stock ?? 0} ${product.unit} total`} /><Text style={styles.body}>Choose a variant to adjust its stock. Variant quantities are tracked separately.</Text><AppButton label="Manage variant stock" variant="secondary" onPress={() => router.push(`/products/${id}/variants`)} /></> : <><Info label="Available" value={`${product.stock ?? 0} ${product.unit}`} /><Info label="Low-stock alert" value={`${product.lowStockThreshold} ${product.unit}`} /><View style={styles.typeRow}><Choice label="Stock in" selected={movementType === 'stock_in'} onPress={() => setMovementType('stock_in')} /><Choice label="Stock out" selected={movementType === 'stock_out'} onPress={() => setMovementType('stock_out')} /></View><Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder={product.unit === 'piece' ? 'Whole number' : '0.000'} /><Field label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Received shipment" /><AppButton label={stockMutation.isPending ? 'Saving stock…' : 'Record stock movement'} disabled={!Number(quantity) || Number(quantity) <= 0 || !reason.trim() || stockMutation.isPending} onPress={() => stockMutation.mutate()} /></> : <Text style={styles.body}>Stock tracking is off for this product.</Text>}</View>
          <View style={styles.card}><View style={styles.cardHeading}><Text style={styles.section}>Variants</Text><Pressable accessibilityRole="button" onPress={() => router.push(`/products/${id}/variants`)} style={styles.smallLink}><Text style={styles.smallLinkText}>{product.hasVariants ? 'Manage' : 'Add variants'}</Text></Pressable></View><Text style={styles.body}>{product.hasVariants ? 'Variant stock is managed per option. Parent stock is not counted twice.' : 'Add options such as size or colour on a plan that includes variants.'}</Text></View>
          <View style={styles.card}><Text style={styles.section}>Private margin data</Text><Info label="Cost price" value={product.costPrice == null ? 'Not set' : `₹${Number(product.costPrice).toFixed(2)}`} /><Text style={styles.helper}>Cost price is visible only to your business account. Public QR pages never include it.</Text></View>
          <View style={styles.actions}><AppButton label="Create product QR" onPress={() => void createQr()} containerStyle={styles.actionButton} /><AppButton label="Edit details" variant="secondary" onPress={() => router.push(`/products/${id}/edit`)} containerStyle={styles.actionButton} /></View>
          <View style={styles.card}><View style={styles.cardHeading}><Text style={styles.section}>Stock history</Text><Pressable accessibilityRole="button" onPress={() => void movementsQuery.refetch()} style={styles.smallLink}><Text style={styles.smallLinkText}>Refresh</Text></Pressable></View>{movementsQuery.isLoading ? <ActivityIndicator color="#111827" /> : movementsQuery.isError ? <Pressable accessibilityRole="button" onPress={() => { void movementsQuery.refetch(); }} style={styles.retryButton}><Text style={styles.body}>Could not load stock history. Tap to retry.</Text></Pressable> : movementsQuery.data?.data?.length ? movementsQuery.data.data.map((item) => <View key={item.id} style={styles.movement}><View style={styles.movementText}><Text style={styles.movementTitle}>{item.movementType.replaceAll('_', ' ')}</Text><Text style={styles.helper}>{item.reason} · {new Date(item.createdAt).toLocaleDateString()}</Text></View><Text style={[styles.movementQuantity, item.quantityChange < 0 && styles.negative]}>{item.quantityChange > 0 ? '+' : ''}{item.quantityChange} {product.unit}</Text></View>) : <Text style={styles.body}>No stock movements recorded yet.</Text>}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Info({ label, value }: { label: string; value: string }) { return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }
function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.choice, selected && styles.choiceSelected]}><Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text></Pressable>; }
function Field({ label, value, onChangeText, placeholder, keyboardType = 'default' }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'decimal-pad' }) { return <View style={styles.field}><Text style={styles.infoLabel}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType={keyboardType} style={styles.input} /></View>; }

const styles = StyleSheet.create({
  retryButton: { minHeight: 48, justifyContent: 'center' },
  page: { flex: 1, backgroundColor: '#F7FEE7' }, flex: { flex: 1 }, content: { padding: 20, gap: 14 }, hero: { borderRadius: 22, backgroundColor: '#111827', padding: 20, gap: 10 }, heroTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }, name: { flex: 1, color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 24, lineHeight: 31 }, status: { color: '#111827', backgroundColor: '#BEF264', borderRadius: 99, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, textTransform: 'capitalize' }, meta: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 }, priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }, price: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 22 }, mrp: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textDecorationLine: 'line-through' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 12 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, info: { gap: 3 }, infoLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 }, infoValue: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, helper: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 }, typeRow: { flexDirection: 'row', gap: 9 }, choice: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' }, choiceSelected: { backgroundColor: '#111827', borderColor: '#111827' }, choiceText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 }, choiceTextSelected: { color: '#FFFFFF' }, field: { gap: 6 }, input: { minHeight: 50, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 13, color: '#111827', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 }, actions: { gap: 10 }, actionButton: { minHeight: 50, borderRadius: 14 }, movement: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 }, movementText: { flex: 1, gap: 3 }, movementTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, textTransform: 'capitalize' }, movementQuantity: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, negative: { color: '#B91C1C' }, smallLink: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }, smallLinkText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, headerAction: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' }, headerActionText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 }, notice: { margin: 20, padding: 18, backgroundColor: '#FFFFFF', borderRadius: 16 }, noticeText: { color: '#991B1B', textAlign: 'center', fontFamily: 'PlusJakartaSans_600SemiBold' },
});
