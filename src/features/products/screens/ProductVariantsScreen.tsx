import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { adjustInventory, createProductVariant, getManagedProduct, getProductVariants, updateProductVariant } from '@/features/products/services/productManagementApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

function parseAttributes(value: string) {
  const entries = value.split(',').map((entry) => entry.split('=').map((part) => part.trim())).filter(([key, item]) => key && item);
  return Object.fromEntries(entries);
}

export default function ProductVariantsScreen() {
  const { id: routeId } = useLocalSearchParams<{ id?: string }>();
  const id = typeof routeId === 'string' ? routeId : '';
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [sku, setSku] = useState('');
  const [attributesText, setAttributesText] = useState('');
  const [mrp, setMrp] = useState('');
  const [price, setPrice] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [selectedId, setSelectedId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('Stock count correction');
  const [movementType, setMovementType] = useState<'stock_in' | 'stock_out'>('stock_in');
  const productQuery = useQuery({ queryKey: ['managed-product', id], queryFn: () => getManagedProduct(id), enabled: Boolean(id) });
  const variantsQuery = useQuery({ queryKey: ['product-variants', id], queryFn: () => getProductVariants(id), enabled: Boolean(id) });
  const product = productQuery.data?.data;
  const variants = variantsQuery.data?.data || [];
  const selectedVariant = variants.find((item) => item.id === selectedId);
  const attributes = useMemo(() => parseAttributes(attributesText), [attributesText]);

  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['product-variants', id] }),
    queryClient.invalidateQueries({ queryKey: ['managed-product', id] }),
    queryClient.invalidateQueries({ queryKey: ['product-movements', id] }),
  ]);
  const addMutation = useMutation({
    mutationFn: () => createProductVariant(id, { sku: sku.trim(), attributes, mrp: mrp ? Number(mrp) : undefined, selling_price: Number(price), opening_stock: Number(openingStock || 0) }),
    onSuccess: async () => { setSku(''); setAttributesText(''); setMrp(''); setPrice(''); setOpeningStock('0'); await refresh(); },
    onError: (error: any) => {
      const body = error?.response?.data;
      Alert.alert(body?.data?.show_upgrade_modal ? 'Variants need a plan upgrade' : 'Could not add variant', body?.error || 'Check the SKU, prices, and option values.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]);
    },
  });
  const toggleMutation = useMutation({
    mutationFn: (variant: (typeof variants)[number]) => updateProductVariant(id, variant.id, { expected_version: variant.version, is_active: !variant.isActive }),
    onSuccess: () => { void refresh(); },
    onError: (error: any) => Alert.alert('Could not update variant', error?.response?.data?.error || 'Refresh and try again.'),
  });
  const stockMutation = useMutation({
    mutationFn: () => adjustInventory({ product_id: id, variant_id: selectedVariant!.id, movement_type: movementType, quantity_change: Number(quantity), reason: reason.trim(), idempotency_key: `variant-stock-${selectedVariant!.id}-${Date.now()}` }),
    onSuccess: async () => { setQuantity(''); await refresh(); },
    onError: (error: any) => Alert.alert('Stock was not changed', error?.response?.data?.error || 'Check the quantity and try again.'),
  });

  if (productQuery.isLoading) return <View style={styles.page}><AppHeader title="Product variants" showBack /><ActivityIndicator style={{ marginTop: 32 }} color="#111827" /></View>;
  if (productQuery.isError || !product) return <View style={styles.page}><AppHeader title="Product variants" showBack /><View style={styles.errorState}><Text style={styles.body}>{productQuery.isError ? 'Could not load this product.' : 'Product not found.'}</Text><AppButton label="Try again" variant="secondary" onPress={() => { void productQuery.refetch(); }} /><AppButton label="Back to products" onPress={() => router.replace('/products')} /></View></View>;

  return (
    <View style={styles.page}>
      <AppHeader title="Product variants" showBack />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.intro}><Text style={styles.title}>{product?.name || 'Variants'}</Text><Text style={styles.sub}>Add separate SKUs for each option combination. Variant stock is counted once, under each option.</Text></View>
          <View style={styles.card}><Text style={styles.section}>Existing variants</Text>{variantsQuery.isLoading ? <ActivityIndicator color="#111827" /> : variantsQuery.isError ? <Pressable accessibilityRole="button" onPress={() => { void variantsQuery.refetch(); }} style={styles.retryButton}><Text style={styles.body}>Could not load variants. Tap to retry.</Text></Pressable> : variants.length === 0 ? <Text style={styles.body}>No variants yet. Add your first option below.</Text> : variants.map((variant) => <Pressable key={variant.id} accessibilityRole="button" accessibilityState={{ selected: selectedId === variant.id }} onPress={() => setSelectedId(variant.id)} style={[styles.variant, selectedId === variant.id && styles.variantSelected]}><View style={styles.variantCopy}><Text style={styles.variantTitle}>{Object.entries(variant.attributes).map(([key, value]) => `${key}: ${value}`).join(' · ')}</Text><Text style={styles.variantMeta}>SKU {variant.sku} · ₹{Number(variant.sellingPrice).toFixed(2)} · {variant.stock} {product.unit || ''}</Text><Text style={styles.variantMeta}>{variant.isActive ? 'Active' : 'Hidden'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`${variant.isActive ? 'Hide' : 'Activate'} variant ${variant.sku}`} disabled={toggleMutation.isPending} onPress={(event) => { event.stopPropagation(); toggleMutation.mutate(variant); }} style={styles.rowAction}><Text style={styles.rowActionText}>{variant.isActive ? 'Hide' : 'Activate'}</Text></Pressable></Pressable>)}</View>
          {selectedVariant && product?.trackInventory ? <View style={styles.card}><Text style={styles.section}>Adjust {selectedVariant.sku} stock</Text><View style={styles.typeRow}><Choice label="Stock in" selected={movementType === 'stock_in'} onPress={() => setMovementType('stock_in')} /><Choice label="Stock out" selected={movementType === 'stock_out'} onPress={() => setMovementType('stock_out')} /></View><Field label="Quantity" value={quantity} onChangeText={setQuantity} placeholder={product.unit === 'piece' ? 'Whole number' : '0.000'} keyboardType="decimal-pad" /><Field label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Count correction" /><AppButton label={stockMutation.isPending ? 'Saving…' : `Record movement · ${selectedVariant.stock} ${product.unit} available`} disabled={!Number(quantity) || Number(quantity) <= 0 || !reason.trim() || stockMutation.isPending} onPress={() => stockMutation.mutate()} /></View> : null}
          <View style={styles.card}><Text style={styles.section}>Add variant</Text><Field label="Variant SKU *" value={sku} onChangeText={(value) => setSku(value.toUpperCase())} placeholder="TEE-BLK-M" /><Field label="Options *" value={attributesText} onChangeText={setAttributesText} placeholder="Color=Black, Size=M" /><Text style={styles.helper}>Enter each option as Name=Value, separated by commas.</Text><View style={styles.row}><View style={styles.half}><Field label="MRP (₹)" value={mrp} onChangeText={setMrp} placeholder="Optional" keyboardType="decimal-pad" /></View><View style={styles.half}><Field label="Selling price (₹) *" value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" /></View></View>{product?.trackInventory ? <Field label="Opening stock" value={openingStock} onChangeText={setOpeningStock} placeholder="0" keyboardType="decimal-pad" /> : null}<AppButton label={addMutation.isPending ? 'Adding…' : 'Add variant'} disabled={!sku.trim() || Object.keys(attributes).length === 0 || !price || addMutation.isPending} onPress={() => addMutation.mutate()} /></View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.choice, selected && styles.choiceSelected]}><Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text></Pressable>; }
function Field({ label, value, onChangeText, placeholder, keyboardType = 'default' }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'decimal-pad' }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType={keyboardType} style={styles.input} /></View>; }

const styles = StyleSheet.create({
  retryButton: { minHeight: 48, justifyContent: 'center' },
  errorState: { flex: 1, justifyContent: 'center', gap: 12, padding: 24 },
  page: { flex: 1, backgroundColor: '#F7FEE7' }, flex: { flex: 1 }, content: { padding: 20, gap: 14 }, intro: { gap: 7 }, title: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23 }, sub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 12 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, helper: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 }, variant: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 14, padding: 12 }, variantSelected: { borderColor: '#65A30D', backgroundColor: '#F7FEE7' }, variantCopy: { flex: 1, gap: 3 }, variantTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, variantMeta: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 }, rowAction: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }, rowActionText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 }, typeRow: { flexDirection: 'row', gap: 8 }, choice: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12 }, choiceSelected: { backgroundColor: '#111827', borderColor: '#111827' }, choiceText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 }, choiceTextSelected: { color: '#FFFFFF' }, field: { gap: 6 }, label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, input: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#111827', paddingHorizontal: 13, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 }, row: { flexDirection: 'row', gap: 10 }, half: { flex: 1 },
});
