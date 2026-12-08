import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as QRCodeEncoder from 'qrcode';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import {
  getQrDesign,
  getQrDownloadMetadata,
  updateQrDesign,
} from '@/features/qr/services/qrApi';
import type { QrDesignPermissions } from '@/types/qr';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MediaUploader } from '@/shared/components/media-uploader';
import { ENV } from '@/shared/constants/env';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';
import {
  calculateContrastRatio,
  calculatePrintDimensions,
  isValidHexColor,
} from '@/shared/utils/qrValidation';

type StudioTab = 'colors' | 'patterns' | 'logo' | 'frames' | 'export';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);

const FG_SWATCHES = ['#111827', '#065F46', '#1D4ED8', '#7C3AED', '#DC2626'];
const BG_SWATCHES = ['#FFFFFF', '#F7FEE7', '#EFF6FF', '#FEF2F2'];
const SIZES = [512, 1024, 2048, 4096];

export default function QrCustomizationStudioScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ qrId?: string; title?: string }>();
  const qrId = params.qrId || '';
  const qrExportRef = useRef<any>(null);

  const [loading, setLoading] = useState(Boolean(qrId));
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>('colors');

  const [qrTitle, setQrTitle] = useState(params.title || 'My Shop Offer QR');
  const [qrSlug, setQrSlug] = useState('');
  const [serverPermanentUrl, setServerPermanentUrl] = useState('');
  const [permissions, setPermissions] = useState<QrDesignPermissions>({
    custom_logo: false,
    custom_patterns: false,
    premium_frames: false,
    svg_export: false,
    pdf_export: false,
    max_export_size: 1024,
  });

  // Design state
  const [fgColor, setFgColor] = useState('#111827');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [pattern, setPattern] = useState<'square' | 'rounded' | 'dots'>('square');
  const [ecl, setEcl] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [logoUrl, setLogoUrl] = useState('');
  const [frameText, setFrameText] = useState('Scan For Offers');
  const [exportSize, setExportSize] = useState(1024);
  const [exportFormat, setExportFormat] = useState<'png' | 'svg' | 'pdf'>('png');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pngExportRequest, setPngExportRequest] = useState<{ fileName: string } | null>(null);

  useEffect(() => {
    if (!qrId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    getQrDesign(qrId)
      .then((res) => {
        if (cancelled) return;
        if (!res.qr) throw new Error('QR details were not returned by the server.');
        if (res.qr) {
          setQrTitle(res.qr.title);
          setQrSlug(res.qr.slug);
          setServerPermanentUrl(res.qr.permanent_url || '');
        }
        if (res.design) {
          setFgColor(res.design.foregroundColor || '#111827');
          setBgColor(res.design.backgroundColor || '#FFFFFF');
          setLogoUrl(res.design.logoUrl || '');
          setFrameText(res.design.frameText || 'Scan For Offers');
          setExportSize(res.design.size || 1024);
        }
        if (res.permissions) {
          setPermissions(res.permissions);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(extractErrorMessage(err, 'Could not load this QR design. Please try again.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [qrId, loadAttempt]);

  useEffect(() => {
    if (!pngExportRequest) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const qr = qrExportRef.current;
      if (typeof qr?.toDataURL !== 'function') {
        Toast.show({ type: 'error', text1: 'Export Failed', text2: 'QR image could not be prepared.' });
        setPngExportRequest(null);
        setExporting(false);
        return;
      }
      qr.toDataURL(async (base64: string) => {
        if (cancelled) return;
        try {
          if (!base64) throw new Error('The QR image renderer returned an empty image.');
          if (Platform.OS === 'web') {
            if (typeof document === 'undefined') throw new Error('Browser downloads are unavailable right now.');
            const link = document.createElement('a');
            link.href = `data:image/png;base64,${base64}`;
            link.download = pngExportRequest.fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();
          } else {
            const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
            if (!directory) throw new Error('A local export folder is unavailable.');
            const fileUri = `${directory}${pngExportRequest.fileName}`;
            await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: FileSystem.EncodingType.Base64 });
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(fileUri, { mimeType: 'image/png', dialogTitle: 'Export QR as PNG', UTI: 'public.png' });
            } else {
              throw new Error('File sharing is unavailable on this device.');
            }
          }
          Toast.show({ type: 'success', text1: 'PNG Exported', text2: `${exportSize} × ${exportSize} pixels` });
        } catch (error) {
          Toast.show({ type: 'error', text1: 'Export Failed', text2: extractErrorMessage(error, 'Could not save the PNG file.') });
        } finally {
          setPngExportRequest(null);
          setExporting(false);
        }
      }, { width: exportSize, height: exportSize });
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pngExportRequest, exportSize]);

  const permanentUrl = serverPermanentUrl || (qrSlug ? `${ENV.PUBLIC_QR_BASE_URL}/${qrSlug}` : '');
  const contrastRatio = calculateContrastRatio(
    isValidHexColor(fgColor) ? fgColor : '#111827',
    isValidHexColor(bgColor) ? bgColor : '#FFFFFF'
  );
  const printCalc = calculatePrintDimensions(exportSize);

  const handleReset = () => {
    setFgColor('#111827');
    setBgColor('#FFFFFF');
    setPattern('square');
    setEcl('M');
    setFrameText('Scan For Offers');
    setExportSize(1024);
    setExportFormat('png');
    Toast.show({ type: 'info', text1: 'Design Reset', text2: 'Default contrast & frame restored.' });
  };

  const handleSave = async () => {
    if (!isValidHexColor(fgColor) || !isValidHexColor(bgColor)) {
      Toast.show({ type: 'error', text1: 'Invalid Color', text2: 'Enter colors in #RRGGBB format.' });
      return;
    }

    if (contrastRatio < 3.0) {
      Toast.show({
        type: 'error',
        text1: 'Low QR Contrast',
        text2: 'Use dark modules on a light background for reliable scanning.',
      });
      return;
    }

    if (!qrId) {
      Toast.show({ type: 'success', text1: 'Design Applied' });
      router.back();
      return;
    }

    setSaving(true);
    try {
      await updateQrDesign(qrId, {
        foregroundColor: fgColor,
        backgroundColor: bgColor,
        logoUrl: permissions.custom_logo ? logoUrl : '',
        frameText: frameText.trim() || 'Scan For Offers',
        size: exportSize,
      });
      Toast.show({
        type: 'success',
        text1: 'QR Design Saved',
        text2: 'Permanent QR URL remains unchanged.',
      });
      router.back();
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Save Failed',
        text2: extractErrorMessage(err, 'Could not update QR design.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!qrId || !permanentUrl) {
      Toast.show({ type: 'error', text1: 'QR Required', text2: 'Save this QR before exporting it.' });
      return;
    }
    if (!isValidHexColor(fgColor) || !isValidHexColor(bgColor)) {
      Toast.show({ type: 'error', text1: 'Invalid Color', text2: 'Enter colors in #RRGGBB format before exporting.' });
      return;
    }
    const selectedFormat = exportFormat;
    let pngExportQueued = false;
    setExporting(true);
    try {
      const metadata = await getQrDownloadMetadata(qrId, selectedFormat, exportSize);
      const fileName = metadata.data.file_name;
      if (selectedFormat === 'png') {
        if (typeof qrExportRef.current?.toDataURL !== 'function') {
          throw new Error('The QR image is still loading. Try again in a moment.');
        }
        pngExportQueued = true;
        setPngExportRequest({ fileName });
        return;
      }

      const exportUrl = metadata.data.permanent_url || permanentUrl;
      const svg = await QRCodeEncoder.toString(exportUrl, {
        type: 'svg',
        width: exportSize,
        margin: 4,
        color: { dark: fgColor, light: bgColor },
        errorCorrectionLevel: ecl,
      });

      if (selectedFormat === 'svg') {
        if (Platform.OS === 'web') {
          if (typeof document === 'undefined') throw new Error('Browser downloads are unavailable right now.');
          const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
          const objectUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        } else {
          const directory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
          if (!directory) throw new Error('A local export folder is unavailable.');
          const fileUri = `${directory}${fileName}`;
          await FileSystem.writeAsStringAsync(fileUri, svg, { encoding: FileSystem.EncodingType.UTF8 });
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(fileUri, { mimeType: 'image/svg+xml', dialogTitle: 'Export QR as SVG', UTI: 'public.svg-image' });
          } else {
            throw new Error('File sharing is unavailable on this device.');
          }
        }
        Toast.show({ type: 'success', text1: 'SVG Exported', text2: `${exportSize} × ${exportSize} pixels` });
        return;
      }

      const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{margin:18mm}body{font-family:Arial,sans-serif;color:#111827;text-align:center;padding:24px}.sheet{max-width:620px;margin:0 auto;border:2px solid #111827;border-radius:18px;padding:28px}.qr{width:min(72vw,420px);height:auto;margin:18px auto}.title{font-size:24px;font-weight:700}.caption{font-size:14px;color:#475569;margin-top:14px}</style></head><body><main class="sheet"><div class="title">${escapeHtml(qrTitle)}</div><div class="qr">${svg}</div><div class="caption">${escapeHtml(frameText || 'Scan For Offers')}</div><div class="caption">${escapeHtml(exportUrl)}</div><div class="caption">ScanOffer · Permanent QR</div></main></body></html>`;
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        Toast.show({ type: 'success', text1: 'Print Dialog Opened', text2: 'Choose “Save as PDF” to download the PDF.' });
      } else {
        const result = await Print.printToFileAsync({ html, margins: { top: 24, right: 24, bottom: 24, left: 24 } });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', dialogTitle: 'Export QR as PDF', UTI: 'com.adobe.pdf' });
          Toast.show({ type: 'success', text1: 'PDF Exported', text2: 'The print-ready PDF is ready to share.' });
        } else {
          throw new Error('File sharing is unavailable on this device.');
        }
      }
    } catch (error: any) {
      if (error?.response?.status === 403 && error?.response?.data?.code === 'PREMIUM_DESIGN_LOCKED') {
        setShowUpgradeModal(true);
      } else {
        Toast.show({ type: 'error', text1: 'Export Failed', text2: extractErrorMessage(error, 'Could not export this QR.') });
      }
    } finally {
      if (!pngExportQueued) setExporting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Loading QR Design Studio...</Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.page, styles.centered]}>
        <AppHeader title="QR Design Studio" showBack />
        <View style={[styles.lockedBox, { margin: 20, alignSelf: 'stretch' }]}>
          <Text style={styles.lockedTitle}>Could Not Load QR Design</Text>
          <Text style={styles.lockedSub}>{loadError}</Text>
          <AppButton label="Retry" onPress={() => setLoadAttempt((attempt) => attempt + 1)} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <AppHeader title="QR Design Studio" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <View style={styles.previewCard}>
          <Text style={styles.previewEyebrow}>LIVE DESIGN PREVIEW</Text>
          <Text style={styles.previewTitle}>{qrTitle}</Text>

          <View style={[styles.qrFrame, { backgroundColor: isValidHexColor(bgColor) ? bgColor : '#FFFFFF' }]}>
            {permanentUrl ? (
              <QRCode
                value={permanentUrl}
                size={180}
                color={isValidHexColor(fgColor) ? fgColor : '#111827'}
                backgroundColor={isValidHexColor(bgColor) ? bgColor : '#FFFFFF'}
                logo={logoUrl && permissions.custom_logo ? { uri: logoUrl } : undefined}
                logoSize={36}
                quietZone={14}
                ecl={ecl}
                getRef={(instance) => { qrExportRef.current = instance; }}
              />
            ) : (
              <View style={styles.qrPlaceholder}>
                <Text style={styles.qrPlaceholderText}>A published QR URL appears here.</Text>
              </View>
            )}
            <View style={styles.framePill}>
              <Text style={styles.framePillText}>{frameText.trim() || 'Scan For Offers'}</Text>
            </View>
          </View>

          <View style={styles.resRow}>
            <Text style={styles.resLabel}>Export Resolution: {exportSize} × {exportSize} px</Text>
            <Text style={[styles.contrastBadge, contrastRatio < 3.0 && styles.contrastWarn]}>
              Contrast {contrastRatio}:1
            </Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {([
            { id: 'colors', label: 'Colors' },
            { id: 'patterns', label: 'Patterns' },
            { id: 'logo', label: 'Logo' },
            { id: 'frames', label: 'Frames' },
            { id: 'export', label: 'Export' },
          ] as const).map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={[styles.tabChip, active && styles.tabChipActive]}>
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {activeTab === 'colors' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Foreground Color</Text>
            <View style={styles.swatchRow}>
              {FG_SWATCHES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setFgColor(c)}
                  style={[styles.swatch, { backgroundColor: c }, fgColor === c && styles.swatchActive]}
                />
              ))}
            </View>
            <TextInput
              value={fgColor}
              onChangeText={setFgColor}
              placeholder="#111827"
              maxLength={7}
              style={styles.input}
            />

            <Text style={styles.cardTitle}>Background Color</Text>
            <View style={styles.swatchRow}>
              {BG_SWATCHES.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setBgColor(c)}
                  style={[
                    styles.swatch,
                    styles.lightSwatch,
                    { backgroundColor: c },
                    bgColor === c && styles.swatchActive,
                  ]}
                />
              ))}
            </View>
            <Text style={styles.hint}>
              Use dark QR modules and a light background for better scan reliability.
            </Text>
          </View>
        ) : null}

        {activeTab === 'patterns' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>QR Module Pattern</Text>
            <View style={styles.optionRow}>
              {([
                { id: 'square', label: 'Square', pro: false },
                { id: 'rounded', label: 'Rounded', pro: true },
                { id: 'dots', label: 'Dots', pro: true },
              ] as const).map((p) => {
                const locked = p.pro && !permissions.custom_patterns;
                const active = pattern === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      if (locked) {
                        setShowUpgradeModal(true);
                        return;
                      }
                      setPattern(p.id);
                    }}
                    style={[styles.optionBtn, active && styles.optionBtnActive]}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {p.label} {locked ? '🔒' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.cardTitle}>Error Correction Level</Text>
            <View style={styles.optionRow}>
              {(['L', 'M', 'Q', 'H'] as const).map((level) => {
                const active = ecl === level;
                return (
                  <Pressable
                    key={level}
                    onPress={() => setEcl(level)}
                    style={[styles.optionBtn, active && styles.optionBtnActive]}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>{level}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {activeTab === 'logo' ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Business Logo</Text>
              {!permissions.custom_logo ? <Text style={styles.proTag}>PRO</Text> : null}
            </View>
            {permissions.custom_logo ? (
              <MediaUploader
                value={logoUrl}
                onChange={(url) => {
                  setLogoUrl(url);
                  setEcl('H');
                }}
                label="Upload Center Logo"
                helperText="Error correction automatically upgrades to Level H when using a logo."
              />
            ) : (
              <Pressable onPress={() => setShowUpgradeModal(true)} style={styles.lockedBox}>
                <Text style={styles.lockedTitle}>Custom Logo Locked on Free Plan</Text>
                <Text style={styles.lockedSub}>Upgrade to Starter or Business to add your shop logo inside the QR.</Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {activeTab === 'frames' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Frame Call-to-Action Text</Text>
            <TextInput
              value={frameText}
              onChangeText={setFrameText}
              placeholder="Scan For Offers"
              maxLength={40}
              style={styles.input}
            />
            <View style={styles.optionRow}>
              {['Scan For Offers', 'Scan Menu', 'Chat On WhatsApp'].map((preset) => (
                <Pressable key={preset} onPress={() => setFrameText(preset)} style={styles.presetChip}>
                  <Text style={styles.presetText}>{preset}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {activeTab === 'export' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Export Resolution</Text>
            <View style={styles.optionRow}>
              {SIZES.map((s) => {
                const locked = s > (permissions.max_export_size || 1024);
                const active = exportSize === s;
                return (
                  <Pressable
                    key={s}
                    onPress={() => {
                      if (locked) {
                        setShowUpgradeModal(true);
                        return;
                      }
                      setExportSize(s);
                    }}
                    style={[styles.optionBtn, active && styles.optionBtnActive]}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {s}px {locked ? '🔒' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calcGrid}>
              <View style={styles.calcBox}>
                <Text style={styles.calcVal}>{printCalc.megapixels} MP</Text>
                <Text style={styles.calcLabel}>Megapixels</Text>
              </View>
              <View style={styles.calcBox}>
                <Text style={styles.calcVal}>{printCalc.cmAt300Dpi} cm</Text>
                <Text style={styles.calcLabel}>300 DPI Print</Text>
              </View>
              <View style={styles.calcBox}>
                <Text style={styles.calcVal}>{printCalc.cmAt150Dpi} cm</Text>
                <Text style={styles.calcLabel}>150 DPI Print</Text>
              </View>
            </View>

            <Text style={styles.cardTitle}>Export Format</Text>
            <View style={styles.optionRow}>
              {([
                { id: 'png', label: 'PNG', locked: false },
                { id: 'svg', label: 'SVG', locked: !permissions.svg_export },
                { id: 'pdf', label: 'PDF', locked: !permissions.pdf_export },
              ] as const).map((fmt) => {
                const active = exportFormat === fmt.id;
                return (
                  <Pressable
                    key={fmt.id}
                    onPress={() => {
                      if (fmt.locked) {
                        setShowUpgradeModal(true);
                        return;
                      }
                      setExportFormat(fmt.id);
                    }}
                    style={[styles.optionBtn, active && styles.optionBtnActive]}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {fmt.label} {fmt.locked ? '🔒' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <AppButton
              disabled={exporting || !permanentUrl}
              label={exporting ? 'Preparing Export...' : `Export ${exportFormat.toUpperCase()}`}
              trailing={exporting ? undefined : '↓'}
              onPress={() => { void handleExport(); }}
            />
            <Text style={styles.hint}>
              {permanentUrl
                ? 'Exports use this QR’s permanent URL and keep its existing destination.'
                : 'Save this QR first to enable exports.'}
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <Pressable onPress={handleReset} style={styles.resetBtn}>
            <Text style={styles.resetText}>Reset Design</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <AppButton
              disabled={saving}
              label={saving ? 'Saving...' : 'Save Design & Continue'}
              trailing="→"
              onPress={() => { void handleSave(); }}
            />
          </View>
        </View>
      </ScrollView>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName="Free"
        qrUsed={1}
        qrLimit={1}
        message="Upgrade your subscription plan to unlock custom logos, patterns, SVG/PDF exports, and 4096px print resolution."
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  content: { padding: 18, gap: 14 },
  previewCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  previewEyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, letterSpacing: 0.5 },
  previewTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18 },
  qrFrame: {
    padding: 16,
    borderRadius: 18,
    alignItems: 'center',
    gap: 10,
  },
  qrPlaceholder: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    padding: 20,
  },
  qrPlaceholderText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
    textAlign: 'center',
  },
  framePill: {
    backgroundColor: '#111827',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  framePillText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  resRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  resLabel: { color: '#CBD5E1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  contrastBadge: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  contrastWarn: { color: '#F87171' },
  tabRow: { gap: 8 },
  tabChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  tabChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  tabText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  tabTextActive: { color: '#BEF264' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  swatchRow: { flexDirection: 'row', gap: 12 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  lightSwatch: { borderColor: '#CBD5E1' },
  swatchActive: { borderColor: '#10B981', transform: [{ scale: 1.08 }] },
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
  hint: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: {
    flex: 1,
    minWidth: 74,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  optionBtnActive: { backgroundColor: '#111827', borderColor: '#111827' },
  optionText: { color: '#334155', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  optionTextActive: { color: '#BEF264' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  proTag: {
    backgroundColor: '#BEF264',
    color: '#111827',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lockedBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 16,
    gap: 4,
  },
  lockedTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  lockedSub: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  presetText: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  calcGrid: { flexDirection: 'row', gap: 8 },
  calcBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  calcVal: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  calcLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resetBtn: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
});
