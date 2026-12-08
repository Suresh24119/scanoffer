import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { useCreateQr } from '@/features/qr/hooks/useQr';
import { QrFileItem } from '@/features/qr/types';
import {
  attachQrFile,
  deleteQrFile,
  getQrContent,
  getQrFiles,
  reorderQrFiles,
  replaceQrFile,
  updateQrContent,
} from '@/features/qr/services/qrApi';
import { getStorageLimits, uploadBase64Media } from '@/features/qr/services/uploadApi';
import type { StorageLimitsResponse } from '@/types/upload';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(1)} MB`;
}

async function readAssetAsBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

export default function PdfImageSetupScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ qrId?: string; mode?: 'pdf' | 'gallery' }>();
  const existingQrId = params.qrId || '';

  const [mode, setMode] = useState<'pdf' | 'gallery'>(params.mode === 'gallery' ? 'gallery' : 'pdf');
  const [loadingInit, setLoadingInit] = useState(Boolean(existingQrId));
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('Explore our latest products and offers.');
  const [showDownloadBtn, setShowDownloadBtn] = useState(true);
  const [themeColor, setThemeColor] = useState('#111827');
  const [files, setFiles] = useState<QrFileItem[]>([]);
  const [storage, setStorage] = useState<StorageLimitsResponse | null>(null);
  const [storageError, setStorageError] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const createQrMutation = useCreateQr();

  const refreshLimits = () => {
    getStorageLimits()
      .then((res) => {
        setStorage(res);
        setStorageError('');
      })
      .catch((err) => setStorageError(extractErrorMessage(err, 'Storage limits could not be loaded.')));
  };

  useEffect(() => {
    refreshLimits();
    if (!existingQrId) return;
    let cancelled = false;
    setLoadingInit(true);
    setLoadError('');
    getQrFiles(existingQrId)
      .then((res) => {
        if (cancelled) return;
        if (!res.qr) throw new Error('QR details were not returned by the server.');
        if (res.qr) {
          setTitle(res.qr.title || '');
          setDescription(res.qr.description || '');
          setMode(res.qr.contentType === 'gallery' ? 'gallery' : 'pdf');
          if (res.qr.backgroundColor) setThemeColor(res.qr.backgroundColor);
        }
        setFiles(res.files || []);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(extractErrorMessage(err, 'Could not load these files. Please try again.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [existingQrId, loadAttempt]);

  const handleUploadAsset = async (
    uri: string,
    filename: string,
    mimeType: string,
    replaceTarget?: QrFileItem
  ) => {
    setUploading(true);
    try {
      const base64 = await readAssetAsBase64(uri);
      const uploaded = await uploadBase64Media({ base64, filename, mimeType });

      if (existingQrId) {
        if (replaceTarget && !replaceTarget.id.startsWith('temp_')) {
          await replaceQrFile(existingQrId, replaceTarget.id, {
            uploadId: uploaded.id,
            title: replaceTarget.title,
            fileUrl: uploaded.url,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
          });
          setFiles((prev) =>
            prev.map((f) =>
              f.id === replaceTarget.id
                ? { ...f, uploadId: uploaded.id, fileUrl: uploaded.url, mimeType: uploaded.mimeType, sizeBytes: uploaded.sizeBytes }
                : f
            )
          );
          Toast.show({ type: 'success', text1: 'File Replaced', text2: 'Permanent QR updated without reprinting.' });
        } else {
          const attached = await attachQrFile(existingQrId, {
            uploadId: uploaded.id,
            title: filename.replace(/\.[^/.]+$/, ''),
            fileUrl: uploaded.url,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
          });
          setFiles((prev) => [...prev, attached.data]);
          Toast.show({ type: 'success', text1: 'File Attached', text2: filename });
        }
      } else if (replaceTarget) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === replaceTarget.id
              ? { ...f, uploadId: uploaded.id, fileUrl: uploaded.url, mimeType: uploaded.mimeType, sizeBytes: uploaded.sizeBytes }
              : f
          )
        );
      } else {
        setFiles((prev) => [
          ...prev,
          {
            id: `temp_${Date.now()}`,
            uploadId: uploaded.id,
            title: filename.replace(/\.[^/.]+$/, ''),
            fileUrl: uploaded.url,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
            sortOrder: prev.length + 1,
          },
        ]);
        Toast.show({ type: 'success', text1: 'Uploaded', text2: filename });
      }

      refreshLimits();
    } catch (err: any) {
      const code = err?.response?.data?.code;
      if (code === 'STORAGE_LIMIT_REACHED' || code === 'FILE_LIMIT_REACHED') {
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({ type: 'error', text1: 'Upload Failed', text2: extractErrorMessage(err, 'Please try again.') });
    } finally {
      setUploading(false);
    }
  };

  const handlePickPdf = async (replaceTarget?: QrFileItem) => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    await handleUploadAsset(asset.uri, asset.name || 'document.pdf', asset.mimeType || 'application/pdf', replaceTarget);
  };

  const handlePickImage = async (fromCamera = false, replaceTarget?: QrFileItem) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    const name = asset.fileName || `image-${Date.now()}.jpg`;
    await handleUploadAsset(asset.uri, name, asset.mimeType || 'image/jpeg', replaceTarget);
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reindexed = next.map((f, idx) => ({ ...f, sortOrder: idx + 1 }));
    if (existingQrId) {
      try {
        await reorderQrFiles(
          existingQrId,
          reindexed.map((f) => ({ id: f.id, sort_order: f.sortOrder }))
        );
      } catch (err) {
        Toast.show({ type: 'error', text1: 'Could Not Reorder Files', text2: extractErrorMessage(err, 'Please try again.') });
        return;
      }
    }
    setFiles(reindexed);
  };

  const handleRemove = async (file: QrFileItem) => {
    if (existingQrId && !file.id.startsWith('temp_')) {
      try {
        await deleteQrFile(existingQrId, file.id);
      } catch (err) {
        Toast.show({ type: 'error', text1: 'Could Not Remove File', text2: extractErrorMessage(err, 'The file was not removed.') });
        return;
      }
    }
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
  };

  const handleSave = async () => {
    const cleanTitle = title.trim() || (mode === 'pdf' ? 'Product Catalogue' : 'Our Collection');
    if (files.length === 0) {
      Toast.show({ type: 'error', text1: 'Upload Required', text2: 'Please upload at least one PDF or image.' });
      return;
    }

    setSaving(true);
    try {
      if (existingQrId) {
        const latest = await getQrContent(existingQrId);
        await updateQrContent({
          id: existingQrId,
          title: cleanTitle,
          contentType: mode,
          expected_version: latest.data.content_version,
          destination: files[0].fileUrl,
          description: description.trim(),
          content: {
            title: cleanTitle,
            description: description.trim(),
            show_download_button: showDownloadBtn,
            files: files.map((file, index) => ({
              file_id: file.uploadId || '',
              title: file.title,
              file_url: file.fileUrl,
              mime_type: file.mimeType,
              size_bytes: file.sizeBytes,
              sort_order: index + 1,
            })),
          },
        });
        Toast.show({ type: 'success', text1: 'Permanent QR Updated', text2: 'Files updated without changing QR.' });
        router.back();
        return;
      }

      const res = await createQrMutation.mutateAsync({
        title: cleanTitle,
        contentType: mode,
        destination: files[0].fileUrl,
        description: description.trim(),
        isDynamic: true,
        design: {
          foreground_color: '#111827',
          background_color: '#FFFFFF',
          frame_text: mode === 'pdf' ? 'Scan for Catalogue' : 'View Gallery',
        },
        content: {
          title: cleanTitle,
          description: description.trim(),
          show_download_button: showDownloadBtn,
          files: files.map((f, i) => ({
            file_id: f.uploadId,
            title: f.title,
            file_url: f.fileUrl,
            mime_type: f.mimeType,
            size_bytes: f.sizeBytes,
            sort_order: i + 1,
          })),
        },
      });

      if (res.success && res.qr?.id) {
        router.replace({ pathname: '/qr-success', params: { id: res.qr.id, title: res.qr.title } });
      }
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({ type: 'error', text1: 'Save Failed', text2: extractErrorMessage(err, 'Please try again.') });
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading files...</Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.page, styles.centered]}>
        <AppHeader title="PDF & Image Setup" showBack />
        <View style={[styles.card, { margin: 20, alignSelf: 'stretch' }]}>
          <Text style={styles.cardTitle}>Could Not Load QR Files</Text>
          <Text style={styles.storageText}>{loadError}</Text>
          <AppButton label="Retry" onPress={() => setLoadAttempt((attempt) => attempt + 1)} />
        </View>
      </View>
    );
  }

  const usedBytes = storage?.storage_used_bytes || 0;
  const limitBytes = storage?.storage_limit_bytes || 25 * 1024 * 1024;
  const usagePct = Math.min(100, Math.round((usedBytes / limitBytes) * 100));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <AppHeader title="PDF & Image Setup" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Share documents instantly.</Text>
          <Text style={styles.heroSub}>One QR Code. Always updated files.</Text>
          {storage ? (
            <View style={styles.storageBox}>
              <View style={styles.rowBetween}>
                <Text style={styles.storageText}>
                  {storage.plan_name} Storage: {formatBytes(usedBytes)} / {formatBytes(limitBytes)}
                </Text>
                <Text style={styles.storageText}>{files.length}/{storage.files_per_qr} files</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${usagePct}%` }]} />
              </View>
            </View>
          ) : storageError ? (
            <View style={styles.storageBox}>
              <Text style={styles.storageText}>Storage limits unavailable: {storageError}</Text>
              <AppButton label="Retry storage limits" variant="secondary" onPress={refreshLimits} />
            </View>
          ) : (
            <ActivityIndicator size="small" color="#BEF264" />
          )}
        </View>

        <View style={styles.modeSwitch}>
          {([
            { id: 'pdf', label: 'PDF Document' },
            { id: 'gallery', label: 'Image Gallery' },
          ] as const).map((tab) => {
            const active = mode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setMode(tab.id)}
                style={[styles.modeBtn, active && styles.modeBtnActive]}>
                <Text style={[styles.modeText, active && styles.modeTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Content Information</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Document / Gallery Title *</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={mode === 'pdf' ? 'e.g. Product Catalogue 2026' : 'e.g. Our Latest Collection'}
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={2}
              placeholder="Explore our latest products and offers."
              placeholderTextColor="#94A3B8"
              style={[styles.input, styles.textArea]}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{mode === 'pdf' ? 'Upload PDF Documents' : 'Upload Images'}</Text>
          <Text style={styles.hintText}>
          {storage
            ? mode === 'pdf'
              ? `PDF files Â· Maximum ${storage.max_pdf_mb} MB per file`
              : `JPG, PNG, WEBP Â· Maximum ${storage.max_image_mb} MB per image`
            : 'Upload limits will appear when storage information loads.'}
          </Text>

          <View style={styles.uploadBtnRow}>
            {mode === 'pdf' ? (
              <Pressable disabled={uploading} onPress={() => { void handlePickPdf(); }} style={styles.uploadBtn}>
                <Text style={styles.uploadBtnText}>{uploading ? 'Uploading...' : '+ Select PDF Document'}</Text>
              </Pressable>
            ) : (
              <>
                <Pressable disabled={uploading} onPress={() => { void handlePickImage(false); }} style={styles.uploadBtn}>
                  <Text style={styles.uploadBtnText}>{uploading ? 'Uploading...' : '+ Gallery Image'}</Text>
                </Pressable>
                <Pressable disabled={uploading} onPress={() => { void handlePickImage(true); }} style={styles.uploadBtnAlt}>
                  <Text style={styles.uploadBtnAltText}>Camera</Text>
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Uploaded Files</Text>
            <Text style={styles.countText}>
              {files.length} file{files.length === 1 ? '' : 's'} Â· {formatBytes(files.reduce((s, f) => s + (f.sizeBytes || 0), 0))}
            </Text>
          </View>

          {files.length === 0 ? (
            <Text style={styles.emptyFiles}>No files uploaded yet.</Text>
          ) : (
            files.map((item, idx) => {
              const isPdf = item.mimeType?.includes('pdf') || item.fileUrl?.endsWith('.pdf');
              return (
                <View key={item.id} style={styles.fileCard}>
                  <View style={styles.fileTop}>
                    {!isPdf && item.fileUrl ? (
                      <Image source={{ uri: item.fileUrl }} style={styles.thumb} />
                    ) : (
                      <View style={styles.pdfBadge}>
                        <Text style={styles.pdfBadgeText}>PDF</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.fileTitle}>{item.title}</Text>
                      <Text style={styles.fileMeta}>{formatBytes(item.sizeBytes || 0)}</Text>
                    </View>
                  </View>

                  <View style={styles.fileActions}>
                    <Pressable onPress={() => { void handleMove(idx, -1); }} style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>â†‘</Text>
                    </Pressable>
                    <Pressable onPress={() => { void handleMove(idx, 1); }} style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>â†“</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        if (isPdf) void handlePickPdf(item);
                        else void handlePickImage(false, item);
                      }}
                      style={styles.replaceBtn}>
                      <Text style={styles.replaceBtnText}>Replace</Text>
                    </Pressable>
                    <Pressable onPress={() => { void handleRemove(item); }} style={styles.removeBtn}>
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Customer Page Settings</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.label}>Show download button to customers</Text>
            <Switch value={showDownloadBtn} onValueChange={setShowDownloadBtn} trackColor={{ true: '#10B981' }} />
          </View>
        </View>

        <Pressable onPress={() => setShowPreview(true)} style={styles.previewBtn}>
          <Text style={styles.previewBtnText}>Preview Customer Page</Text>
        </Pressable>

        <AppButton
          disabled={saving || uploading}
          label={saving ? 'Saving...' : existingQrId ? 'Update Permanent QR' : 'Create Permanent QR'}
          trailing="â†’"
          onPress={() => { void handleSave(); }}
        />
      </ScrollView>

      <Modal visible={showPreview} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.previewPhone, { backgroundColor: themeColor }]}>
            <Text style={styles.previewTitle}>{title.trim() || (mode === 'pdf' ? 'Product Catalogue' : 'Our Collection')}</Text>
            <Text style={styles.previewDesc}>{description}</Text>
            <View style={{ gap: 8 }}>
              {files.map((f) => (
                <View key={f.id} style={styles.previewFileRow}>
                  <Text numberOfLines={1} style={styles.previewFileName}>{f.title}</Text>
                  {showDownloadBtn ? <Text style={styles.previewDl}>View Â· Download</Text> : <Text style={styles.previewDl}>View</Text>}
                </View>
              ))}
            </View>
            <AppButton label="Close Preview" onPress={() => setShowPreview(false)} />
          </View>
        </View>
      </Modal>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={storage?.plan_name || 'Free'}
        qrUsed={1}
        qrLimit={1}
        message="Upgrade your subscription plan to unlock more cloud storage and files per QR."
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  content: { padding: 18, gap: 14 },
  heroCard: { backgroundColor: '#111827', borderRadius: 18, padding: 18, gap: 6 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20 },
  heroSub: { color: '#BEF264', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  storageBox: { marginTop: 6, gap: 6 },
  storageText: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  progressTrack: { height: 6, borderRadius: 999, backgroundColor: '#1E293B', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#BEF264', borderRadius: 999 },
  modeSwitch: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 4, gap: 4 },
  modeBtn: { flex: 1, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  modeBtnActive: { backgroundColor: '#111827' },
  modeText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  modeTextActive: { color: '#BEF264' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  hintText: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, marginTop: -6 },
  inputGroup: { gap: 6 },
  label: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    color: '#111827',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  textArea: { minHeight: 72, paddingVertical: 10, textAlignVertical: 'top' },
  uploadBtnRow: { flexDirection: 'row', gap: 8 },
  uploadBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtnText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  uploadBtnAlt: {
    paddingHorizontal: 16,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#111827',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtnAltText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  countText: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  emptyFiles: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  fileCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  fileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#E2E8F0' },
  pdfBadge: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBadgeText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  fileTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  fileMeta: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  fileActions: { flexDirection: 'row', gap: 8 },
  smallBtn: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { color: '#0F172A', fontWeight: '700' },
  replaceBtn: { paddingHorizontal: 12, minHeight: 48, borderRadius: 8, backgroundColor: '#ECFDF5', justifyContent: 'center' },
  replaceBtnText: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  removeBtn: { paddingHorizontal: 12, minHeight: 48, borderRadius: 8, backgroundColor: '#FEE2E2', justifyContent: 'center' },
  removeBtnText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  previewBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#111827',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'center', padding: 20 },
  previewPhone: { borderRadius: 24, padding: 20, gap: 14 },
  previewTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, textAlign: 'center' },
  previewDesc: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  previewFileRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  previewFileName: { flex: 1, color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  previewDl: { color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
});
