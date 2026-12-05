import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import Toast from 'react-native-toast-message';

import httpRequest from '@/services/api/httpRequest';
import { DS } from '@/shared/constants/theme';
import { extractErrorMessage } from '@/shared/utils/normalize';

interface MediaUploaderProps {
  value?: string;
  onChange: (url: string, meta?: { filename: string; mimeType: string; uploadId?: string; sizeBytes?: number }) => void;
  label?: string;
  helperText?: string;
}

export function MediaUploader({
  value,
  onChange,
  label = 'Upload Image or PDF Menu',
  helperText = 'Customers will see this Image or PDF directly when scanning your QR code.',
}: MediaUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');

  const isPdf = value ? /\.pdf($|\?)/i.test(value) : false;
  const isImage = value ? /\.(jpg|jpeg|png|webp|gif)($|\?)/i.test(value) || value.includes('/uploads/media-') : false;
  const hasFile = Boolean(value && (isPdf || isImage));

  // ── 1. Upload Picked File to Backend ──
  const uploadFile = async (base64: string, filename: string, mimeType: string) => {
    try {
      setUploading(true);
      setUploadProgressText('Uploading to server...');

      const response = await httpRequest<{
        success: boolean;
        id: string;
        url: string;
        filename: string;
        originalName: string;
        mimeType: string;
        sizeBytes: number;
      }>({
        method: 'POST',
        url: '/upload',
        data: {
          base64,
          filename,
          mimeType,
        },
      });

      if (response && response.url) {
        onChange(response.url, {
          filename: response.originalName || response.filename,
          mimeType: response.mimeType,
          uploadId: response.id,
          sizeBytes: response.sizeBytes,
        });
        Toast.show({
          type: 'success',
          text1: 'Upload Successful',
          text2: isPdf ? 'PDF document attached to QR' : 'Image attached to QR',
        });
      } else {
        throw new Error('Upload returned invalid response');
      }
    } catch (err) {
      Toast.show({
        type: 'error',
        text1: 'Upload Failed',
        text2: extractErrorMessage(err, 'Could not upload file to server.'),
      });
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  // ── 2. Handle Pick Image ──
  const handlePickImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Toast.show({
            type: 'error',
            text1: 'Permission Denied',
            text2: 'Permission to access gallery is required.',
          });
          return;
        }
      }

      setUploading(true);
      setUploadProgressText('Selecting image...');

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
        base64: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        setUploading(false);
        return;
      }

      const asset = result.assets[0];
      let base64 = asset.base64;

      if (!base64 && asset.uri) {
        base64 = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      if (!base64) {
        throw new Error('Could not read image data.');
      }

      const filename = asset.fileName || `menu_${Date.now()}.jpg`;
      const mimeType = asset.mimeType || 'image/jpeg';
      await uploadFile(base64, filename, mimeType);
    } catch (err) {
      setUploading(false);
      Toast.show({
        type: 'error',
        text1: 'Pick Image Error',
        text2: extractErrorMessage(err, 'Failed to pick image.'),
      });
    }
  };

  // ── 3. Handle Pick PDF Document ──
  const handlePickPdf = async () => {
    try {
      setUploading(true);
      setUploadProgressText('Opening document picker...');

      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        setUploading(false);
        return;
      }

      const asset = result.assets[0];
      setUploadProgressText('Reading PDF file...');

      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      if (!base64) {
        throw new Error('Could not read PDF data.');
      }

      const filename = asset.name || `document_${Date.now()}.pdf`;
      await uploadFile(base64, filename, 'application/pdf');
    } catch (err) {
      setUploading(false);
      Toast.show({
        type: 'error',
        text1: 'Pick PDF Error',
        text2: extractErrorMessage(err, 'Failed to pick PDF file.'),
      });
    }
  };

  // ── 4. Remove Uploaded Media ──
  const handleRemove = () => {
    onChange('');
    Toast.show({
      type: 'info',
      text1: 'Media Removed',
      text2: 'Uploaded file has been cleared.',
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {hasFile && (
          <View style={styles.badgeSuccess}>
            <Text style={styles.badgeSuccessText}>Attached</Text>
          </View>
        )}
      </View>

      {helperText ? <Text style={styles.helper}>{helperText}</Text> : null}

      {uploading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={DS.orange} />
          <Text style={styles.loadingText}>{uploadProgressText || 'Uploading...'}</Text>
        </View>
      ) : hasFile ? (
        /* Preview Card */
        <View style={styles.previewCard}>
          {isPdf ? (
            <View style={styles.pdfPreviewBox}>
              <View style={styles.pdfIconBadge}>
                <Text style={styles.pdfEmoji}>📄</Text>
              </View>
              <View style={styles.pdfMeta}>
                <Text numberOfLines={1} style={styles.pdfTitle}>
                  PDF Document Attached
                </Text>
                <Text numberOfLines={1} style={styles.pdfSub}>
                  {value}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.imagePreviewWrapper}>
              <Image source={{ uri: value }} style={styles.imagePreview} resizeMode="cover" />
              <View style={styles.imageOverlayBadge}>
                <Text style={styles.imageOverlayText}>✓ Menu / Offer Photo</Text>
              </View>
            </View>
          )}

          <View style={styles.previewActionRow}>
            {value ? (
              <Pressable
                onPress={() => Linking.openURL(value).catch(() => {})}
                style={({ pressed }) => [styles.actionLinkBtn, pressed && styles.pressed]}>
                <Text style={styles.actionLinkText}>View File ↗</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handlePickImage}
              style={({ pressed }) => [styles.actionSmallBtn, pressed && styles.pressed]}>
              <Text style={styles.actionSmallBtnText}>Change Photo</Text>
            </Pressable>

            <Pressable
              onPress={handlePickPdf}
              style={({ pressed }) => [styles.actionSmallBtn, pressed && styles.pressed]}>
              <Text style={styles.actionSmallBtnText}>Change PDF</Text>
            </Pressable>

            <Pressable
              onPress={handleRemove}
              style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
              <Text style={styles.removeBtnText}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        /* Two Upload Buttons: Image & PDF */
        <View style={styles.uploadRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Upload Menu or Offer Image"
            onPress={handlePickImage}
            style={({ pressed }) => [styles.uploadBtn, pressed && styles.pressed]}>
            <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
              <SymbolView
                name={({ ios: 'photo', android: 'photo_camera', web: 'photo_camera' } as any)}
                size={20}
                tintColor="#0284C7"
              />
            </View>
            <View style={styles.uploadBtnMeta}>
              <Text style={styles.uploadBtnTitle}>Upload Photo</Text>
              <Text style={styles.uploadBtnSub}>Menu / Banner Image</Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Upload PDF Document"
            onPress={handlePickPdf}
            style={({ pressed }) => [styles.uploadBtn, styles.uploadPdfBtn, pressed && styles.pressed]}>
            <View style={[styles.iconBox, { backgroundColor: '#FFF4EB' }]}>
              <SymbolView
                name={({ ios: 'doc.text.fill', android: 'description', web: 'description' } as any)}
                size={20}
                tintColor={DS.orange}
              />
            </View>
            <View style={styles.uploadBtnMeta}>
              <Text style={styles.uploadBtnTitle}>Upload PDF</Text>
              <Text style={styles.uploadBtnSub}>Menu Card / Catalog</Text>
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  label: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    color: '#162D4A',
  },
  badgeSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeSuccessText: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  helper: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    color: '#64748B',
    marginBottom: 8,
    lineHeight: 16,
  },
  uploadRow: {
    flexDirection: 'row',
    gap: 10,
  },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 12,
    gap: 10,
  },
  uploadPdfBtn: {
    borderColor: '#F38C38',
    backgroundColor: '#FFFAF5',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtnMeta: {
    flex: 1,
  },
  uploadBtnTitle: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#162D4A',
  },
  uploadBtnSub: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    padding: 16,
    gap: 10,
  },
  loadingText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    color: '#162D4A',
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    padding: 10,
    gap: 10,
  },
  imagePreviewWrapper: {
    position: 'relative',
    height: 140,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  imageOverlayBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(22, 45, 74, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  imageOverlayText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    fontWeight: '700',
  },
  pdfPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
    borderRadius: 6,
    padding: 10,
    gap: 10,
  },
  pdfIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfEmoji: {
    fontSize: 20,
  },
  pdfMeta: {
    flex: 1,
  },
  pdfTitle: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
    color: '#162D4A',
  },
  pdfSub: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  previewActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 4,
  },
  actionLinkBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#F0F9FF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  actionLinkText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    fontWeight: '600',
    color: '#0284C7',
  },
  actionSmallBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  actionSmallBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  removeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeBtnText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
    fontWeight: '600',
    color: '#EF4444',
  },
  pressed: {
    opacity: 0.75,
  },
});
