import { useRef } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import QRCode from 'react-native-qrcode-svg';
import Toast from 'react-native-toast-message';

import { AppButton } from '@/shared/components/app-button';
import { DS } from '@/shared/constants/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  businessName: string;
  fullUrl: string;
  shortUrl: string;
};

export function PrintDecalModal({
  visible,
  onClose,
  title,
  businessName,
  fullUrl,
  shortUrl,
}: Props) {
  const qrSvgRef = useRef<any>(null);

  const handlePrint = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      qrSvgRef.current?.toDataURL((data: string) => {
        const printWin = window.open('', '_blank');
        if (!printWin) {
          window.print();
          return;
        }

        const safeTitle = (title || 'Store Offer').replace(/</g, '&lt;');
        const safeStore = (businessName || 'Our Store').replace(/</g, '&lt;');
        const safeUrl = (shortUrl || fullUrl).replace(/</g, '&lt;');

        printWin.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <title>Print QR Decal - ${safeStore}</title>
            <style>
              @media print {
                body { margin: 0; padding: 20px; }
                .no-print { display: none !important; }
              }
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                background: #f8fafc;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                margin: 0;
                padding: 20px;
                box-sizing: border-box;
              }
              .decal-sheet {
                background: #ffffff;
                border: 4px solid #162D4A;
                border-radius: 20px;
                width: 100%;
                max-width: 420px;
                padding: 32px 24px;
                text-align: center;
                box-shadow: 0 4px 16px rgba(0,0,0,0.08);
              }
              .store-name {
                font-size: 24px;
                font-weight: 800;
                color: #162D4A;
                margin-bottom: 6px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
              }
              .offer-headline {
                display: inline-block;
                background: #FFF4EB;
                color: #E87722;
                border: 2px solid #F38C38;
                font-size: 13px;
                font-weight: 800;
                padding: 6px 14px;
                border-radius: 8px;
                margin-bottom: 20px;
                letter-spacing: 0.5px;
              }
              .qr-box {
                background: #ffffff;
                display: inline-block;
                padding: 12px;
                border-radius: 12px;
                margin-bottom: 16px;
              }
              .qr-box img {
                display: block;
                width: 240px;
                height: 240px;
              }
              .scan-instruction {
                font-size: 16px;
                font-weight: 700;
                color: #162D4A;
                margin-bottom: 4px;
              }
              .url-sub {
                font-size: 12px;
                color: #64748B;
                margin-bottom: 16px;
              }
              .brand-footer {
                font-size: 11px;
                color: #94A3B8;
                border-top: 1px dashed #DDE7ED;
                padding-top: 12px;
              }
            </style>
          </head>
          <body>
            <div class="decal-sheet">
              <div class="store-name">${safeStore}</div>
              <div class="offer-headline">★ SCAN FOR TODAY'S OFFERS ★</div>
              <div class="qr-box">
                <img src="data:image/png;base64,${data}" alt="QR Code" />
              </div>
              <div class="scan-instruction">Scan with any Camera App</div>
              <div class="url-sub">${safeUrl}</div>
              <div class="brand-footer">
                Powered by <strong>ScanOffer Dynamic QR</strong> • Print Once, Update Anytime
              </div>
            </div>
            <script>
              window.onload = function() {
                window.focus();
                window.print();
              };
            </script>
          </body>
          </html>
        `);
        printWin.document.close();
      });
      return;
    }

    // On Native mobile: save the image file and share image file
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      try {
        const filename = `ScanOffer_PrintDecal_${(businessName || title || 'qr').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;

        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Print QR Decal - ${businessName || title}`,
            UTI: 'public.png',
          });
        }
      } catch (err) {
        Toast.show({
          type: 'error',
          text1: 'Print Action',
          text2: 'Could not open print share.',
        });
      }
    });
  };

  const handleDownload = () => {
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${base64}`;
        link.download = `ScanOffer-QR-${(businessName || title || 'code').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        link.click();

        Toast.show({
          type: 'success',
          text1: 'QR Code Downloaded',
          text2: 'High-res PNG image saved to your downloads.',
        });
        return;
      }

      try {
        const filename = `ScanOffer_${(businessName || title || 'qr').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;

        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });

        Toast.show({
          type: 'success',
          text1: 'QR Image Saved',
          text2: `Saved PNG image to ${filename}`,
        });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Save QR Code Image`,
            UTI: 'public.png',
          });
        }
      } catch (err) {
        Toast.show({
          type: 'error',
          text1: 'Download Failed',
          text2: 'Could not save QR image file.',
        });
      }
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Printable Window Decal</Text>
              <Text style={styles.modalSubtitle}>Ready for storefront, counter, or table stand</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              onPress={onClose}
              style={styles.closeBtn}>
              <SymbolView
                name={({ ios: 'xmark', android: 'close', web: 'close' } as any)}
                size={18}
                tintColor="#64748B"
              />
            </Pressable>
          </View>

          {/* Printable Decal Sheet Visual Preview */}
          <View style={styles.decalPreview}>
            <Text style={styles.decalStoreName}>{businessName || 'STORE OFFER'}</Text>
            <View style={styles.decalBadge}>
              <Text style={styles.decalBadgeText}>★ SCAN FOR TODAY&apos;S OFFERS ★</Text>
            </View>

            <View style={styles.qrFrame}>
              <QRCode
                value={fullUrl}
                size={180}
                color={DS.navy}
                backgroundColor="#FFFFFF"
                getRef={(c) => {
                  qrSvgRef.current = c;
                }}
              />
            </View>

            <Text style={styles.decalInstruction}>Scan with any phone camera</Text>
            <Text style={styles.decalUrl}>{shortUrl}</Text>
            <Text style={styles.decalPowered}>Powered by ScanOffer Dynamic QR</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <View style={styles.btnWrap}>
              <AppButton
                label="🖨 Print Decal"
                onPress={handlePrint}
              />
            </View>
            <View style={styles.btnWrap}>
              <AppButton
                variant="secondary"
                label="⬇ Download PNG"
                onPress={handleDownload}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    width: '100%',
    maxWidth: 420,
    padding: 16,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  modalSubtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  decalPreview: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: DS.navy,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  decalStoreName: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  decalBadge: {
    backgroundColor: '#FFF4EB',
    borderWidth: 1,
    borderColor: '#F38C38',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  decalBadgeText: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
    fontWeight: '700',
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    marginVertical: 4,
  },
  decalInstruction: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
  },
  decalUrl: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  decalPowered: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 9.5,
    borderTopWidth: 1,
    borderTopColor: '#EDF2F7',
    paddingTop: 6,
    width: '100%',
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnWrap: {
    flex: 1,
  },
});
