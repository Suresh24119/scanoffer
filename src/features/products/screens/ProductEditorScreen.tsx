import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getProductCategories, getManagedProduct, getProductDashboard, saveManagedProduct } from '@/features/products/services/productManagementApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { FormField } from '@/shared/components/form-field';
import { MediaUploader } from '@/shared/components/media-uploader';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

const emptyForm = { name: '', sku: '', barcode: '', description: '', brand: '', mrp: '', sellingPrice: '', costPrice: '', stock: '', threshold: '0', unit: 'piece', categoryId: '', images: [{ url: '', uploadId: '' }], imagesChanged: false, trackInventory: true, status: 'draft' as 'draft' | 'published' };

export default function ProductEditorScreen() {
  const { id: routeId } = useLocalSearchParams<{ id?: string }>();
  const productId = typeof routeId === 'string' ? routeId : undefined;
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const categories = useQuery({ queryKey: ['product-categories'], queryFn: getProductCategories });
  const dashboard = useQuery({ queryKey: ['product-dashboard'], queryFn: getProductDashboard });
  const product = useQuery({ queryKey: ['managed-product', productId], queryFn: () => getManagedProduct(productId!), enabled: Boolean(productId) });
  const categoryOptions = categories.data?.data || [];
  const imageLimit = Math.max(1, dashboard.data?.data?.limits?.images_per_product || 1);

  useEffect(() => {
    const item = product.data?.data;
    if (!item) return;
    setForm({
      name: item.name || '', sku: item.sku || '', barcode: item.barcode || '', description: item.description || '', brand: item.brand || '',
      mrp: item.mrp == null ? '' : String(item.mrp), sellingPrice: item.sellingPrice == null ? '' : String(item.sellingPrice), costPrice: item.costPrice == null ? '' : String(item.costPrice),
      stock: item.stock == null ? '0' : String(item.stock), threshold: String(item.lowStockThreshold ?? 0), unit: item.unit || 'piece', categoryId: item.categoryId || '',
      images: item.images?.length ? item.images.map((image) => ({ url: image.imageUrl, uploadId: image.uploadId })) : [{ url: item.imageUrl || '', uploadId: '' }], imagesChanged: false, trackInventory: item.trackInventory, status: item.status === 'published' ? 'published' : 'draft',
    });
  }, [product.data?.data]);

  const mutation = useMutation({
    mutationFn: () => saveManagedProduct({
      name: form.name.trim(), sku: form.sku.trim(), barcode: form.barcode.trim(), description: form.description.trim(), brand: form.brand.trim(),
      category_id: form.categoryId || undefined, mrp: form.mrp.trim() || undefined, selling_price: form.sellingPrice.trim(), cost_price: form.costPrice.trim() || undefined,
      opening_stock: form.trackInventory ? form.stock.trim() || '0' : 0, low_stock_threshold: form.threshold.trim() || '0', unit: form.unit.trim() || 'piece',
      track_inventory: form.trackInventory, status: form.status, image_file_ids: productId && !form.imagesChanged ? undefined : form.images.map((image) => image.uploadId).filter(Boolean),
      expected_version: product.data?.data.version, idempotency_key: productId ? undefined : `product-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    }, productId),
    onSuccess: async (response) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['managed-products'] }),
        queryClient.invalidateQueries({ queryKey: ['product-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['managed-product', productId] }),
      ]);
      if (!productId && response.data?.id) router.replace(`/products/${response.data.id}`);
      else router.back();
    },
    onError: (error: any) => {
      const body = error?.response?.data;
      if (body?.data?.show_upgrade_modal) Alert.alert('Plan limit reached', body.error || 'Upgrade your plan to continue.', [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }]);
      else Alert.alert('Could not save product', body?.error || 'Check your details and try again.');
    },
  });

  const canSave = useMemo(() => form.name.trim().length > 0 && form.sku.trim().length > 0 && form.sellingPrice.trim().length > 0 && !mutation.isPending, [form.name, form.sku, form.sellingPrice, mutation.isPending]);
  const set = (key: keyof typeof emptyForm, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  if (productId && product.isLoading) return <View style={styles.page}><AppHeader title="Edit product" showBack /><ActivityIndicator style={{ marginTop: 36 }} color="#111827" /></View>;
  if (productId && product.isError) return <View style={styles.page}><AppHeader title="Edit product" showBack /><Pressable onPress={() => void product.refetch()} style={styles.retry}><Text style={styles.retryText}>Could not load product. Tap to retry.</Text></Pressable></View>;

  return (
    <View style={styles.page}>
      <AppHeader title={productId ? 'Edit product' : 'Add product'} showBack />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.intro}><Text style={styles.title}>{productId ? 'Update product details' : 'Create a product listing'}</Text><Text style={styles.subtitle}>You can keep it as a draft and publish it later to your customer catalogue.</Text></View>
          <View style={styles.card}>
            <Text style={styles.section}>Product details</Text>
            <FormField label="Product name *" value={form.name} onChangeText={(value) => set('name', value)} placeholder="e.g. House blend coffee" />
            <View style={styles.row}><View style={styles.half}><FormField label="SKU *" value={form.sku} onChangeText={(value) => set('sku', value.toUpperCase())} placeholder="COF-001" inputProps={{ autoCapitalize: 'characters', maxLength: 100 }} /></View><View style={styles.half}><FormField label="Barcode" value={form.barcode} onChangeText={(value) => set('barcode', value)} placeholder="Optional" inputProps={{ keyboardType: 'number-pad' }} /></View></View>
            <View style={styles.row}><View style={styles.half}><FormField label="Brand" value={form.brand} onChangeText={(value) => set('brand', value)} placeholder="Optional" /></View><View style={styles.half}><FormField label="Unit" value={form.unit} onChangeText={(value) => set('unit', value.toLowerCase())} placeholder="piece, kg, litre" /></View></View>
            <FormField label="Description" value={form.description} onChangeText={(value) => set('description', value)} placeholder="Product details customers should know" />
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Category</Text>
            {categories.isLoading ? <ActivityIndicator color="#111827" /> : categories.isError ? <Pressable accessibilityRole="button" onPress={() => { void categories.refetch(); }} style={styles.retry}><Text style={styles.retryText}>Could not load categories. Tap to retry.</Text></Pressable> : categoryOptions.length === 0 ? <Text style={styles.helper}>No categories yet. Add one in Manage store → Categories.</Text> : <View style={styles.categoryWrap}>{categoryOptions.filter((item) => !item.isArchived && item.isActive).map((item) => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: form.categoryId === item.id }} onPress={() => set('categoryId', item.id)} style={[styles.categoryChip, form.categoryId === item.id && styles.categoryChipActive]}><Text style={[styles.categoryText, form.categoryId === item.id && styles.categoryTextActive]}>{item.parentId ? `↳ ${item.name}` : item.name}</Text></Pressable>)}</View>}
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Pricing</Text>
            <View style={styles.row}><View style={styles.half}><FormField label="MRP (₹)" value={form.mrp} onChangeText={(value) => set('mrp', value)} placeholder="0.00" inputProps={{ keyboardType: 'decimal-pad' }} /></View><View style={styles.half}><FormField label="Selling price (₹) *" value={form.sellingPrice} onChangeText={(value) => set('sellingPrice', value)} placeholder="0.00" inputProps={{ keyboardType: 'decimal-pad' }} /></View></View>
            <FormField label="Cost price (private) (₹)" value={form.costPrice} onChangeText={(value) => set('costPrice', value)} placeholder="Only you can see this" inputProps={{ keyboardType: 'decimal-pad' }} />
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Inventory</Text>
            <SwitchRow title="Track stock for this product" active={form.trackInventory} onPress={() => setForm((current) => ({ ...current, trackInventory: !current.trackInventory, stock: current.trackInventory ? '0' : current.stock }))} />
            {form.trackInventory ? <View style={styles.row}><View style={styles.half}><FormField label={productId ? 'Current stock' : 'Opening stock'} value={form.stock} onChangeText={(value) => set('stock', value)} placeholder="0" inputProps={{ keyboardType: 'decimal-pad' }} /></View><View style={styles.half}><FormField label="Low stock alert at" value={form.threshold} onChangeText={(value) => set('threshold', value)} placeholder="0" inputProps={{ keyboardType: 'decimal-pad' }} /></View></View> : <Text style={styles.helper}>No stock quantity will be stored while tracking is off.</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Product photo</Text>
            {form.images.map((image, index) => <View key={`product-image-${index}`} style={styles.imageSlot}><MediaUploader value={image.url} onChange={(url, meta) => setForm((current) => ({ ...current, imagesChanged: true, images: current.images.map((existing, imageIndex) => imageIndex === index ? { url, uploadId: meta?.uploadId || '' } : existing) }))} label={index === 0 ? 'Main product photo' : `Product photo ${index + 1}`} helperText="Choose a clear photo. It must finish uploading before saving." />{form.images.length > 1 ? <Pressable accessibilityRole="button" onPress={() => setForm((current) => ({ ...current, imagesChanged: true, images: current.images.filter((_item, imageIndex) => imageIndex !== index) }))} style={styles.removeImage}><Text style={styles.removeImageText}>Remove photo</Text></Pressable> : null}</View>)}
            {form.images.length < imageLimit ? <Pressable accessibilityRole="button" onPress={() => setForm((current) => ({ ...current, images: [...current.images, { url: '', uploadId: '' }] }))} style={styles.addImage}><Text style={styles.addImageText}>+ Add another photo · {form.images.length}/{imageLimit}</Text></Pressable> : <Text style={styles.helper}>{form.images.length}/{imageLimit} photos allowed on your plan.</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Customer visibility</Text>
            <SwitchRow title={form.status === 'published' ? 'Published to customer catalogue' : 'Keep as draft'} active={form.status === 'published'} onPress={() => set('status', form.status === 'published' ? 'draft' : 'published')} />
            <Text style={styles.helper}>{form.status === 'published' ? 'Customers can see this product on published catalogues.' : 'Draft products stay private and cannot appear on public QR pages.'}</Text>
          </View>
          <AppButton label={mutation.isPending ? 'Saving…' : productId ? 'Save changes' : 'Create product'} disabled={!canSave} onPress={() => mutation.mutate()} containerStyle={styles.submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function SwitchRow({ title, active, onPress }: { title: string; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: active }} onPress={onPress} style={styles.switchRow}><Text style={styles.switchTitle}>{title}</Text><View style={[styles.switch, active && styles.switchOn]}><View style={[styles.switchDot, active && styles.switchDotOn]} /></View></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' }, flex: { flex: 1 }, content: { padding: 20, gap: 14 }, intro: { gap: 6, paddingVertical: 2 }, title: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 24, lineHeight: 31 }, subtitle: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 14 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, row: { flexDirection: 'row', gap: 10 }, half: { flex: 1, minWidth: 0 }, categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, categoryChip: { minHeight: 48, borderRadius: 999, borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center', paddingHorizontal: 13, backgroundColor: '#FFFFFF' }, categoryChipActive: { backgroundColor: '#111827', borderColor: '#111827' }, categoryText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, categoryTextActive: { color: '#FFFFFF' }, helper: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, imageSlot: { gap: 7 }, removeImage: { minHeight: 48, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 8 }, removeImageText: { color: '#B91C1C', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, addImage: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' }, addImageText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, switchRow: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, switchTitle: { flex: 1, color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 }, switch: { width: 48, height: 28, borderRadius: 99, backgroundColor: '#D1D5DB', padding: 3, justifyContent: 'center' }, switchOn: { backgroundColor: '#65A30D' }, switchDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', alignSelf: 'flex-start' }, switchDotOn: { alignSelf: 'flex-end' }, submit: { minHeight: 52, borderRadius: 15, backgroundColor: '#111827' }, retry: { margin: 24, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, minHeight: 52, justifyContent: 'center' }, retryText: { color: '#991B1B', textAlign: 'center', fontFamily: 'PlusJakartaSans_600SemiBold' },
});
