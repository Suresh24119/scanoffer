import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { archiveProductCategory, createProductCategory, getProductCategories, updateProductCategory } from '@/features/products/services/productManagementApi';
import type { ProductCategory } from '@/types/productManagement';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

export default function ProductCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const query = useQuery({ queryKey: ['product-categories'], queryFn: getProductCategories });
  const categories = query.data?.data || [];
  const roots = categories.filter((item) => !item.parentId && item.isActive && !item.isArchived);
  const active = categories.filter((item) => item.isActive && !item.isArchived);
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['product-categories'] });
    void client.invalidateQueries({ queryKey: ['product-dashboard'] });
  };
  const createMutation = useMutation({
    mutationFn: () => editingId ? updateProductCategory(editingId, { name: name.trim(), description: description.trim(), parent_id: parentId }) : createProductCategory({ name: name.trim(), description: description.trim(), parent_id: parentId }),
    onSuccess: () => { setName(''); setDescription(''); setParentId(null); setEditingId(null); refresh(); },
    onError: (error: any) => {
      const body = error?.response?.data;
      Alert.alert(body?.data?.show_upgrade_modal ? 'Category limit reached' : 'Could not add category', body?.error || 'Check the category name and try again.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]);
    },
  });
  const archiveMutation = useMutation({
    mutationFn: (item: ProductCategory) => archiveProductCategory(item.id),
    onSuccess: refresh,
    onError: (error: any) => Alert.alert('Category was not archived', error?.response?.data?.error || 'Move its products and subcategories first.'),
  });

  const confirmArchive = (item: ProductCategory) => Alert.alert('Archive category?', item.productCount ? `Move ${item.productCount} product(s) to another category first.` : `${item.name} will no longer be offered for new products.`, [
    { text: 'Cancel', style: 'cancel' },
    ...(!item.productCount ? [{ text: 'Archive', style: 'destructive' as const, onPress: () => archiveMutation.mutate(item) }] : []),
  ]);

  return (
    <View style={styles.page}>
      <AppHeader title="Categories" showBack />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.intro}><Text style={styles.title}>Organize your products</Text><Text style={styles.sub}>Use parent categories and subcategories to make customer catalogues easier to browse.</Text></View>
        <View style={styles.card}><Text style={styles.section}>{editingId ? 'Edit category' : 'Add category'}</Text><Field label="Category name *" value={name} onChangeText={setName} placeholder="e.g. Drinks" /><Field label="Description" value={description} onChangeText={setDescription} placeholder="Optional" /><Text style={styles.label}>Parent category</Text><View style={styles.chips}><Chip label="Top level" selected={!parentId} onPress={() => setParentId(null)} />{roots.filter((item) => item.id !== editingId).map((item) => <Chip key={item.id} label={item.name} selected={parentId === item.id} onPress={() => setParentId(item.id)} />)}</View><AppButton label={createMutation.isPending ? 'Savingâ€¦' : editingId ? 'Save category' : parentId ? 'Add subcategory' : 'Add category'} disabled={!name.trim() || createMutation.isPending} onPress={() => createMutation.mutate()} />{editingId ? <Pressable accessibilityRole="button" onPress={() => { setEditingId(null); setName(''); setDescription(''); setParentId(null); }} style={styles.cancelEdit}><Text style={styles.cancelText}>Cancel edit</Text></Pressable> : null}</View>
        <View style={styles.card}><View style={styles.heading}><Text style={styles.section}>Active categories</Text><Pressable accessibilityRole="button" onPress={() => void query.refetch()} style={styles.refresh}><Text style={styles.refreshText}>Refresh</Text></Pressable></View>{query.isLoading ? <ActivityIndicator color="#111827" /> : query.isError ? <Pressable accessibilityRole="button" onPress={() => void query.refetch()}><Text style={styles.error}>Could not load categories. Tap to retry.</Text></Pressable> : active.length === 0 ? <Text style={styles.body}>No categories yet.</Text> : active.map((item) => <CategoryRow key={item.id} item={item} onEdit={() => { setEditingId(item.id); setName(item.name); setDescription(item.description || ''); setParentId(item.parentId); }} onArchive={() => confirmArchive(item)} />)}</View>
      </ScrollView>
    </View>
  );
}

function CategoryRow({ item, onEdit, onArchive }: { item: ProductCategory; onEdit: () => void; onArchive: () => void }) { return <View style={styles.categoryRow}><Pressable accessibilityRole="button" onPress={onEdit} style={styles.categoryInfo}><Text style={styles.categoryName}>{item.parentId ? `â†³ ${item.name}` : item.name}</Text><Text style={styles.body}>{item.productCount} products{item.parentId ? ' Â· subcategory' : ' Â· parent category'}</Text><Text style={styles.editHint}>Edit category</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`Archive ${item.name}`} onPress={onArchive} style={styles.rowAction}><Text style={styles.rowActionText}>Archive</Text></Pressable></View>; }
function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipActive]}><Text style={[styles.chipText, selected && styles.chipTextActive]}>{label}</Text></Pressable>; }
function Field({ label, value, onChangeText, placeholder }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} style={styles.input} /></View>; }

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F7FEE7' }, content: { padding: 20, gap: 14 }, intro: { gap: 6 }, title: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23 }, sub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 13 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, field: { gap: 6 }, label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, input: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 13, backgroundColor: '#FFFFFF', color: '#111827', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 99, borderWidth: 1, borderColor: '#D1D5DB' }, chipActive: { backgroundColor: '#111827', borderColor: '#111827' }, chipText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, chipTextActive: { color: '#FFFFFF' }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, refresh: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }, refreshText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, cancelEdit: { minHeight: 48, alignItems: 'center', justifyContent: 'center' }, cancelText: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#E5E7EB' }, categoryInfo: { flex: 1, gap: 3, paddingVertical: 4 }, categoryName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 }, editHint: { color: '#365314', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 17 }, rowAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10 }, rowActionText: { color: '#B91C1C', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, error: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', paddingVertical: 10 },
});
