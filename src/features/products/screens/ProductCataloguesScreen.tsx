import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createCatalogue, createCatalogueQr, getCatalogues, getCatalogue, getManagedProduct, listManagedProducts, linkCatalogueQr, setCatalogueProducts, updateCatalogue } from '@/features/products/services/productManagementApi';
import type { ProductCatalogue, ProductCatalogueDetail } from '@/types/productManagement';
import { getQrList } from '@/features/qr/services/qrApi';
import type { QrItem } from '@/features/qr/types';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';

export default function ProductCataloguesScreen() {
  const { id: routeId } = useLocalSearchParams<{ id?: string }>();
  const id = typeof routeId === 'string' ? routeId : undefined;
  return id ? <CatalogueDetail id={id} /> : <CatalogueList />;
}

function CatalogueList() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const query = useQuery({ queryKey: ['product-catalogues'], queryFn: getCatalogues });
  const create = useMutation({ mutationFn: () => createCatalogue({ name: name.trim(), description: description.trim(), selection_mode: 'manual' }), onSuccess: async (result) => { await client.invalidateQueries({ queryKey: ['product-catalogues'] }); if (result.data?.id) router.push(`/products/catalogues/${result.data.id}`); } });
  const onError = (error: any) => { const body = error?.response?.data; Alert.alert(body?.data?.show_upgrade_modal ? 'Catalogue limit reached' : 'Could not create catalogue', body?.error || 'Try again.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]); };
  useEffect(() => { if (create.error) onError(create.error); }, [create.error]);
  const catalogues = query.data?.data || [];
  return (
    <View style={styles.page}>
      <AppHeader title="QR catalogues" showBack />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}><Text style={styles.eyebrow}>CUSTOMER CATALOGUES</Text><Text style={styles.title}>One permanent QR for your products</Text><Text style={styles.sub}>Publish a catalogue, then update products whenever you need. Updating product details does not use QR quota.</Text></View>
        <View style={styles.card}><Text style={styles.section}>Create catalogue</Text><Field label="Catalogue name *" value={name} onChangeText={setName} placeholder="e.g. Spring collection" /><Field label="Description" value={description} onChangeText={setDescription} placeholder="A short introduction for customers" /><AppButton label={create.isPending ? 'Creatingâ€¦' : 'Create draft catalogue'} disabled={!name.trim() || create.isPending} onPress={() => create.mutate()} />{create.isError ? <Text style={styles.errorText}>{(create.error as any)?.response?.data?.error || 'Could not create catalogue.'}</Text> : null}</View>
        <View style={styles.card}><View style={styles.sectionHeader}><Text style={styles.section}>Your catalogues</Text><Pressable accessibilityRole="button" onPress={() => void query.refetch()} style={styles.refresh}><Text style={styles.refreshText}>Refresh</Text></Pressable></View>{query.isLoading ? <ActivityIndicator color="#111827" /> : query.isError ? <Pressable accessibilityRole="button" onPress={() => void query.refetch()}><Text style={styles.errorText}>Could not load catalogues. Tap to retry.</Text></Pressable> : catalogues.length === 0 ? <Text style={styles.body}>No catalogues yet. Create one above and select products to start.</Text> : catalogues.map((item) => <CatalogueRow key={item.id} item={item} onPress={() => router.push(`/products/catalogues/${item.id}`)} />)}</View>
      </ScrollView>
    </View>
  );
}

function CatalogueRow({ item, onPress }: { item: ProductCatalogue; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.catalogueRow, pressed && styles.pressed]}><View style={styles.catalogueCopy}><Text style={styles.catalogueName}>{item.name}</Text><Text style={styles.body}>{item.productCount} products Â· {item.status}</Text>{item.permanentUrl ? <Text numberOfLines={1} style={styles.url}>{item.permanentUrl}</Text> : <Text style={styles.body}>QR not linked yet</Text>}</View><Text style={styles.arrow}>â€º</Text></Pressable>;
}

function CatalogueDetail({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [showPrices, setShowPrices] = useState(true);
  const [showOutOfStock, setShowOutOfStock] = useState(false);
  const [enableEnquiry, setEnableEnquiry] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const catalogueQuery = useQuery({ queryKey: ['product-catalogue', id], queryFn: () => getCatalogue(id) });
  const catalogue = catalogueQuery.data?.data;
  const productsQuery = useQuery({ queryKey: ['catalogue-products', page], queryFn: () => listManagedProducts({ status: 'published', page, limit: 100 }) });
  const qrQuery = useQuery({ queryKey: ['active-dynamic-qrs'], queryFn: () => getQrList({ status: 'active' }) });
  const products = productsQuery.data?.data || [];
  const allProducts = productsQuery.data?.pagination?.total || products.length;
  const activeQrs = (qrQuery.data?.qrCodes || []).filter((qr: QrItem) => qr.isDynamic && qr.status === 'active' && !qr.isArchived);
  const settings = catalogue?.settings || {};

  useEffect(() => {
    if (!catalogue) return;
    setSelectedIds(catalogue.productIds || []);
    setShowPrices(settings.show_prices !== false);
    setShowOutOfStock(settings.show_out_of_stock === true);
    setEnableEnquiry(settings.enable_whatsapp_enquiry !== false);
    setWhatsapp(String(settings.whatsapp_number || ''));
  }, [catalogue?.id]);

  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: ['product-catalogue', id] }),
    client.invalidateQueries({ queryKey: ['product-catalogues'] }),
  ]);
  const saveSelection = useMutation({ mutationFn: () => setCatalogueProducts(id, selectedIds, catalogue?.version || 1), onSuccess: refresh, onError: (error: any) => Alert.alert('Could not save products', error?.response?.data?.error || 'Refresh and try again.') });
  const saveSettings = useMutation({
    mutationFn: () => updateCatalogue(id, { expected_version: catalogue?.version, settings: { ...settings, show_prices: showPrices, show_out_of_stock: showOutOfStock, enable_whatsapp_enquiry: enableEnquiry, whatsapp_number: whatsapp.trim() } }),
    onSuccess: refresh,
    onError: (error: any) => Alert.alert('Could not save catalogue settings', error?.response?.data?.error || 'Refresh and try again.'),
  });
  const createQr = useMutation({
    mutationFn: () => createCatalogueQr(id),
    onSuccess: async (result) => { await refresh(); Alert.alert('Permanent catalogue QR created', result.data?.permanent_url || 'The catalogue QR is ready.'); },
    onError: (error: any) => { const body = error?.response?.data; Alert.alert(body?.data?.show_upgrade_modal ? 'QR limit reached' : 'Could not create QR', body?.error || 'Save at least one published product first.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]); },
  });
  const linkQr = useMutation({
    mutationFn: ({ qrId, version }: { qrId: string; version: number }) => linkCatalogueQr(id, qrId, version),
    onSuccess: async (result) => { await refresh(); Alert.alert('Permanent QR connected', `${result.data?.permanent_url || 'Your existing QR now opens this catalogue.'}\n\nThe QR address stayed the same.`); },
    onError: (error: any) => Alert.alert('Could not link QR', error?.response?.data?.error || 'Refresh your QR list and try again.'),
  });

  if (catalogueQuery.isLoading) return <View style={styles.page}><AppHeader title="Catalogue" showBack /><ActivityIndicator style={{ marginTop: 32 }} color="#111827" /></View>;
  if (!catalogue) return <View style={styles.page}><AppHeader title="Catalogue" showBack /><Pressable onPress={() => void catalogueQuery.refetch()} style={styles.notice}><Text style={styles.errorText}>Could not load catalogue. Tap to retry.</Text></Pressable></View>;

  const toggleProduct = (productId: string) => setSelectedIds((current) => current.includes(productId) ? current.filter((item) => item !== productId) : [...current, productId]);
  return (
    <View style={styles.page}>
      <AppHeader title={catalogue.name} showBack />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}><Text style={styles.eyebrow}>{catalogue.status.toUpperCase()}</Text><Text style={styles.title}>{catalogue.name}</Text><Text style={styles.sub}>{catalogue.productCount} published products Â· catalogue version {catalogue.version}</Text>{catalogue.permanentUrl ? <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(catalogue.permanentUrl!)}><Text style={styles.urlLight}>{catalogue.permanentUrl}  Â·  Preview</Text></Pressable> : <Text style={styles.sub}>Save your products, then create a new QR or connect an active dynamic QR.</Text>}</View>
        <View style={styles.card}><View style={styles.sectionHeader}><Text style={styles.section}>Choose published products</Text><Text style={styles.body}>{selectedIds.length} selected</Text></View>{productsQuery.isLoading ? <ActivityIndicator color="#111827" /> : productsQuery.isError ? <Pressable onPress={() => void productsQuery.refetch()}><Text style={styles.errorText}>Could not load products. Tap to retry.</Text></Pressable> : products.length === 0 ? <Text style={styles.body}>Publish products before adding them to a catalogue.</Text> : products.map((product) => <Pressable key={product.id} accessibilityRole="checkbox" accessibilityState={{ checked: selectedIds.includes(product.id) }} onPress={() => toggleProduct(product.id)} style={styles.selectionRow}><View style={[styles.checkbox, selectedIds.includes(product.id) && styles.checkboxSelected]}>{selectedIds.includes(product.id) ? <Text style={styles.check}>âœ“</Text> : null}</View><View style={styles.productCopy}><Text style={styles.productName}>{product.name}</Text><Text style={styles.body}>{product.sku} Â· â‚¹{Number(product.sellingPrice).toFixed(2)}</Text></View><Text style={styles.body}>{product.stock ?? 'â€”'} {product.unit}</Text></Pressable>)}{allProducts > page * 100 ? <Pressable accessibilityRole="button" onPress={() => setPage((current) => current + 1)} style={styles.loadMore}><Text style={styles.loadMoreText}>Load next 100 products</Text></Pressable> : null}<AppButton label={saveSelection.isPending ? 'Savingâ€¦' : 'Save selected products'} disabled={saveSelection.isPending} onPress={() => saveSelection.mutate()} />{saveSelection.isError ? <Text style={styles.errorText}>{(saveSelection.error as any)?.response?.data?.error || 'Could not save products.'}</Text> : null}</View>
        <View style={styles.card}><Text style={styles.section}>Customer page settings</Text><Toggle label="Show selling prices" active={showPrices} onPress={() => setShowPrices((current) => !current)} /><Toggle label="Show out-of-stock products" active={showOutOfStock} onPress={() => setShowOutOfStock((current) => !current)} /><Toggle label="Allow WhatsApp enquiries" active={enableEnquiry} onPress={() => setEnableEnquiry((current) => !current)} />{enableEnquiry ? <Field label="Business WhatsApp number" value={whatsapp} onChangeText={setWhatsapp} placeholder="Country code and phone number" keyboardType="phone-pad" /> : null}<AppButton label={saveSettings.isPending ? 'Savingâ€¦' : 'Save page settings'} variant="secondary" disabled={saveSettings.isPending} onPress={() => saveSettings.mutate()} /></View>
        {!catalogue.permanentUrl ? <View style={styles.card}><Text style={styles.section}>Connect a permanent QR</Text><AppButton label={createQr.isPending ? 'Creatingâ€¦' : 'Create a new catalogue QR'} disabled={!selectedIds.length || createQr.isPending || saveSelection.isPending} onPress={() => createQr.mutate()} />{activeQrs.length ? <><Text style={styles.body}>Or link an existing active dynamic QR. The printed URL will remain unchanged.</Text>{activeQrs.map((qr) => <Pressable key={qr.id} accessibilityRole="button" onPress={() => linkQr.mutate({ qrId: qr.id, version: qr.contentVersion || 1 })} disabled={linkQr.isPending || !selectedIds.length} style={styles.qrRow}><View style={styles.productCopy}><Text style={styles.productName}>{qr.title}</Text><Text style={styles.body}>{qr.permanent_url || qr.slug}</Text></View><Text style={styles.linkText}>Link</Text></Pressable>)}</> : <Text style={styles.body}>This catalogue already has a permanent QR address. Updates keep that address.</Text>}</View> : null}
      </ScrollView>
    </View>
  );
}

function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) { return <Pressable accessibilityRole="switch" accessibilityState={{ checked: active }} onPress={onPress} style={styles.toggle}><Text style={styles.toggleLabel}>{label}</Text><View style={[styles.toggleTrack, active && styles.toggleTrackOn]}><View style={[styles.toggleDot, active && styles.toggleDotOn]} /></View></Pressable>; }
function Field({ label, value, onChangeText, placeholder, keyboardType = 'default' }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'phone-pad' }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType={keyboardType} style={styles.input} /></View>; }

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' }, content: { padding: 20, gap: 14 }, hero: { backgroundColor: '#111827', padding: 20, borderRadius: 22, gap: 7 }, eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 }, title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 }, sub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, urlLight: { color: '#BEF264', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, marginTop: 4 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 12 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, field: { gap: 6 }, label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, input: { minHeight: 50, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, color: '#111827', paddingHorizontal: 13, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 16 }, errorText: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, catalogueRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingVertical: 11 }, catalogueCopy: { flex: 1, gap: 4 }, catalogueName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 }, url: { color: '#365314', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 }, arrow: { color: '#4B5563', fontSize: 22 }, refresh: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }, refreshText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, pressed: { opacity: 0.72 }, selectionRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingVertical: 7 }, checkbox: { width: 24, height: 24, borderWidth: 1.5, borderColor: '#9CA3AF', borderRadius: 7, alignItems: 'center', justifyContent: 'center' }, checkboxSelected: { backgroundColor: '#111827', borderColor: '#111827' }, check: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 }, productCopy: { flex: 1, gap: 3 }, productName: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 }, loadMore: { minHeight: 48, justifyContent: 'center', alignItems: 'center' }, loadMoreText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, toggleLabel: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, flex: 1 }, toggleTrack: { width: 48, height: 27, borderRadius: 99, backgroundColor: '#D1D5DB', padding: 3, justifyContent: 'center' }, toggleTrackOn: { backgroundColor: '#65A30D' }, toggleDot: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#FFFFFF' }, toggleDotOn: { alignSelf: 'flex-end' }, linkText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, qrRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingVertical: 7 }, notice: { margin: 20, padding: 18, backgroundColor: '#FFFFFF', borderRadius: 16 },
});
