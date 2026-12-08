import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { confirmProductImport, exportProductFile, previewProductImport } from '@/features/products/services/productManagementApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router } from '@/shared/utils/navigation';

const FILE_TYPES = [
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

function randomKey() { return `product-import-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`; }

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const hasB = index + 1 < bytes.length;
    const hasC = index + 2 < bytes.length;
    const b = hasB ? bytes[index + 1] : 0;
    const c = hasC ? bytes[index + 2] : 0;
    result += alphabet[a >> 2];
    result += alphabet[((a & 3) << 4) | (b >> 4)];
    result += hasB ? alphabet[((b & 15) << 2) | (c >> 6)] : '=';
    result += hasC ? alphabet[c & 63] : '=';
  }
  return result;
}

export default function ProductImportScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [fileName, setFileName] = useState('');
  const [job, setJob] = useState<null | { id: string; totalRows: number; validRows: number; invalidRows: number; rows: Array<{ rowNumber: number; errors: Array<{ field: string; message: string }>; product: Record<string, unknown> }>; truncated: boolean }>(null);
  const preview = useMutation({
    mutationFn: (payload: { base64: string; file_name: string }) => previewProductImport({ ...payload, idempotency_key: randomKey() }),
    onSuccess: (response) => setJob(response.data),
    onError: (error: any) => showError(error, 'Could not preview import'),
  });
  const confirm = useMutation({
    mutationFn: () => confirmProductImport(job!.id),
    onSuccess: async (response) => {
      setJob(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['managed-products'] }),
        queryClient.invalidateQueries({ queryKey: ['product-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['product-categories'] }),
        queryClient.invalidateQueries({ queryKey: ['inventory'] }),
      ]);
      Alert.alert('Import complete', `${response.data?.imported ?? 0} product(s) imported. ${response.data?.skipped ?? 0} row(s) skipped.`);
    },
    onError: (error: any) => showError(error, 'Import did not complete'),
  });

  function showError(error: any, title: string) {
    const body = error?.response?.data;
    Alert.alert(body?.data?.show_upgrade_modal ? 'Upgrade required' : title, body?.error || 'Check the file and try again.', body?.data?.show_upgrade_modal ? [{ text: 'Later', style: 'cancel' }, { text: 'View plans', onPress: () => router.push('/plans') }] : [{ text: 'OK' }]);
  }

  const chooseFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const extension = asset.name.split('.').pop()?.toLowerCase();
      if (!['csv', 'xlsx'].includes(extension || '')) {
        Alert.alert('Unsupported file', 'Choose a CSV or XLSX file.');
        return;
      }
      setFileName(asset.name);
      setJob(null);
      const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      preview.mutate({ base64, file_name: asset.name });
    } catch {
      Alert.alert('Could not open file', 'Choose the file again from your device.');
    }
  };

  const exportFile = async (format: 'csv' | 'xlsx') => {
    try {
      const data = await exportProductFile(format);
      const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
      if (!directory) throw new Error('File storage is not available on this device.');
      const uri = `${directory}scanoffer-products-${Date.now()}.${format}`;
      await FileSystem.writeAsStringAsync(uri, arrayBufferToBase64(data), { encoding: FileSystem.EncodingType.Base64 });
      const available = await Sharing.isAvailableAsync();
      if (available) await Sharing.shareAsync(uri, { dialogTitle: 'Export ScanOffer products', mimeType: format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      else await Share.share({ message: `Product export saved at ${uri}` });
    } catch (error: any) {
      showError(error, 'Could not export products');
    }
  };

  const content = job?.rows || [];
  return (
    <View style={styles.page}>
      <AppHeader title="Import and export" showBack />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.hero}><Text style={styles.eyebrow}>BULK CATALOGUE TOOLS</Text><Text style={styles.title}>Import carefully. Keep a preview.</Text><Text style={styles.sub}>Upload a CSV or Excel sheet, review every row, then confirm. Existing products are never overwritten.</Text></View>
        <View style={styles.card}><Text style={styles.section}>Import products</Text><Text style={styles.body}>Required headers: name, SKU, selling price. Optional: barcode, description, brand, MRP, cost price, category, stock, unit, low stock threshold, status.</Text><Text style={styles.helper}>Files up to 5 MB and 2,000 product rows. Cost price stays private to your business.</Text><AppButton label={preview.isPending ? 'Reading fileâ€¦' : 'Choose CSV / Excel file'} disabled={preview.isPending || confirm.isPending} onPress={() => void chooseFile()} />{fileName ? <Text style={styles.filename}>Selected: {fileName}</Text> : null}{preview.isPending ? <View style={styles.loading}><ActivityIndicator color="#111827" /><Text style={styles.body}>Checking rows and plan limitsâ€¦</Text></View> : null}
          {job ? <View style={styles.preview}><Text style={styles.previewTitle}>Preview Â· {job.totalRows} rows</Text><View style={styles.countRow}><Text style={styles.goodCount}>{job.validRows} valid</Text><Text style={styles.badCount}>{job.invalidRows} with issues</Text></View>{job.rows.map((row) => <View key={row.rowNumber} style={styles.row}><View style={styles.rowHead}><Text style={styles.rowName}>Row {row.rowNumber}: {String(row.product.name || 'Untitled product')}</Text><Text style={row.errors.length ? styles.badCount : styles.goodCount}>{row.errors.length ? 'Needs review' : 'Ready'}</Text></View>{row.errors.map((error, index) => <Text key={`${error.field}-${index}`} style={styles.rowError}>{error.field ? `${error.field}: ` : ''}{error.message}</Text>)}</View>)}{job.truncated ? <Text style={styles.helper}>Showing the first 100 rows. All rows are included when you confirm.</Text> : null}{job.invalidRows > 0 ? <Text style={styles.helper}>Rows with issues will be skipped. The valid rows shown above will be imported.</Text> : null}<AppButton label={confirm.isPending ? 'Importingâ€¦' : `Confirm import Â· ${job.validRows} products`} disabled={!job.validRows || confirm.isPending} onPress={() => confirm.mutate()} />{confirm.isError ? <Text style={styles.errorText}>{(confirm.error as any)?.response?.data?.error || 'Could not import products.'}</Text> : null}</View> : null}
        </View>
        <View style={styles.card}><Text style={styles.section}>Export current catalogue</Text><Text style={styles.body}>Exports are available on supported plans. The file includes your current product records and private cost prices, so share it only with people you trust.</Text><View style={styles.exportActions}><AppButton label="Export CSV" variant="secondary" onPress={() => void exportFile('csv')} containerStyle={styles.exportButton} /><AppButton label="Export Excel" variant="secondary" onPress={() => void exportFile('xlsx')} containerStyle={styles.exportButton} /></View></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F7FEE7' }, content: { padding: 20, gap: 14 }, hero: { backgroundColor: '#111827', borderRadius: 22, padding: 20, gap: 7 }, eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 }, title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23, lineHeight: 30 }, sub: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 16, gap: 12 }, section: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, body: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, helper: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 17 }, filename: { color: '#365314', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 }, loading: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, preview: { borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 13, gap: 10 }, previewTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 }, countRow: { flexDirection: 'row', gap: 12 }, goodCount: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, badCount: { color: '#B91C1C', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, row: { borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingVertical: 9, gap: 5 }, rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, rowName: { flex: 1, color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, rowError: { color: '#991B1B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 15 }, errorText: { color: '#991B1B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, exportActions: { flexDirection: 'row', gap: 8 }, exportButton: { flex: 1, minHeight: 48, borderRadius: 14 },
});
