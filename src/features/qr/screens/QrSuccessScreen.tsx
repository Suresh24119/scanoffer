import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import QRCode from 'react-native-qrcode-svg';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { PrintDecalModal } from '@/features/qr/components/PrintDecalModal';
import { useQrDetail } from '@/features/qr/hooks/useQr';
import { checkQrEligibility } from '@/features/plans/services/subscriptionApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { ENV } from '@/shared/constants/env';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function QrSuccessScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const params = useLocalSearchParams<{ id?: string; title?: string }>();
  const qrId = params.id || '';

  const qrSvgRef = useRef<any>(null);
  const [copied, setCopied] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [createAnotherError, setCreateAnotherError] = useState('');
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);

  const { data, isLoading, refetch } = useQrDetail(qrId);
  const qr = data?.qr;
  const sub = data?.subscription;

  const permanentUrl = qr ? qr.permanent_url || `${ENV.PUBLIC_QR_BASE_URL}/${qr.slug}` : '';

  const handleCopy = async () => {
    if (!permanentUrl) return;
    await Clipboard.setStringAsync(permanentUrl);
    setCopied(true);
    Toast.show({ type: 'success', text1: 'Permanent Link Copied', text2: permanentUrl });
    setTimeout(() => setCopied(false), 2200);
  };

  const handleDownloadPng = () => {
    if (!qr) return;
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      try {
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          const link = document.createElement('a');
          link.href = `data:image/png;base64,${base64}`;
          link.download = `ScanOffer-${qr.slug}.png`;
          link.click();
          Toast.show({ type: 'success', text1: 'QR PNG Downloaded' });
          return;
        }
        const filename = `ScanOffer_${qr.slug.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Save ${qr.title} QR Code`,
          });
        }
      } catch {
        Toast.show({ type: 'error', text1: 'Download Failed' });
      }
    });
  };

  const handleShare = () => {
    if (!qr) return;
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      try {
        if (Platform.OS === 'web') {
          await handleCopy();
          return;
        }
        const filename = `ScanOffer_${qr.slug.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Share ${qr.title} QR`,
          });
        }
      } catch {
        Toast.show({ type: 'error', text1: 'Share Failed' });
      }
    });
  };

  const handleTestScan = async () => {
    if (!permanentUrl) return;
    try {
      await Linking.openURL(permanentUrl);
    } catch {
      Toast.show({ type: 'info', text1: 'Permanent URL Ready', text2: permanentUrl });
    }
  };

  const handleCreateAnother = async () => {
    if (checkingEligibility) return;
    setCheckingEligibility(true);
    setCreateAnotherError('');
    try {
      const res = await checkQrEligibility();
      const eligibility = res.data;
      if (!eligibility) {
        setCreateAnotherError('Could not check QR availability. Please try again.');
        return;
      }
      if (!eligibility.allowed) {
        setLimitData(eligibility);
        setShowUpgradeModal(true);
        return;
      }
      router.replace('/create-qr');
    } catch (error) {
      if ((error as any)?.response?.status === 401) return;
      setCreateAnotherError(extractErrorMessage(error, 'Could not check QR availability. Please try again.'));
    } finally {
      setCheckingEligibility(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color="#111827" />
        <Text style={styles.loadingText}>Validating your permanent QR...</Text>
      </View>
    );
  }

  if (!qr) {
    return (
      <View style={[styles.page, styles.centered]}>
        <Text style={styles.errorText}>Could not load generated QR code.</Text>
        <AppButton label="Retry" onPress={() => { void refetch(); }} />
      </View>
    );
  }

  const qrUsed = sub?.qr_used ?? 1;
  const qrLimit = sub?.qr_limit ?? 1;
  const usagePct = qrLimit > 0 ? Math.min(100, Math.round((qrUsed / qrLimit) * 100)) : 100;

  return (
    <View style={styles.page}>
      <AppHeader title="QR Ready" showBack />

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        <Animated.View
          entering={reduceMotion ? undefined : ZoomIn.duration(280)}
          style={styles.heroCard}>
          <View style={styles.checkCircle}>
            <Text style={styles.checkMark}>✓</Text>
          </View>
          <Text style={styles.heroTitle}>QR Created Successfully!</Text>
          <Text style={styles.heroSub}>Your permanent Dynamic QR Code is ready to use.</Text>
        </Animated.View>

        <Animated.View
          entering={reduceMotion ? undefined : FadeInDown.delay(80).duration(260)}
          style={styles.qrCard}>
          <View style={styles.qrHeaderRow}>
            <Text style={styles.qrEyebrow}>YOUR PERMANENT QR</Text>
            <View style={styles.activePill}>
              <Text style={styles.activePillText}>Active</Text>
            </View>
          </View>

          <View style={[styles.qrFrame, { backgroundColor: qr.backgroundColor || '#FFFFFF' }]}>
            <QRCode
              value={permanentUrl}
              size={200}
              color={qr.foregroundColor || '#111827'}
              backgroundColor={qr.backgroundColor || '#FFFFFF'}
              quietZone={16}
              ecl="M"
              getRef={(c: any) => {
                qrSvgRef.current = c;
              }}
            />
            <View style={styles.frameBanner}>
              <Text style={styles.frameBannerText}>{qr.frameText || 'SCAN FOR OFFERS'}</Text>
            </View>
          </View>

          <Text style={styles.qrTitle}>{qr.title}</Text>
          <Text style={styles.qrSubMeta}>
            {qr.isDynamic ? 'Dynamic QR' : 'Static QR'} · {qr.contentType} · ID: {qr.slug}
          </Text>

          <Pressable onPress={() => { void handleCopy(); }} style={styles.linkBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.linkLabel}>Permanent QR Link</Text>
              <Text numberOfLines={1} style={styles.linkUrl}>{permanentUrl}</Text>
            </View>
            <Text style={styles.copyBtnText}>{copied ? 'Copied ✓' : 'Copy'}</Text>
          </Pressable>
          <Text style={styles.linkHint}>This URL remains unchanged when content is updated.</Text>

          <View style={styles.actionsGrid}>
            <Pressable onPress={handleDownloadPng} style={styles.actionTile}>
              <Text style={styles.actionTileText}>Download</Text>
            </Pressable>
            <Pressable onPress={handleShare} style={styles.actionTile}>
              <Text style={styles.actionTileText}>Share</Text>
            </Pressable>
            <Pressable onPress={() => setShowPrintModal(true)} style={styles.actionTile}>
              <Text style={styles.actionTileText}>Print</Text>
            </Pressable>
            <Pressable onPress={() => { void handleTestScan(); }} style={styles.actionTile}>
              <Text style={styles.actionTileText}>Test Scan</Text>
            </Pressable>
          </View>
        </Animated.View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>QR Code Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>QR Name</Text>
            <Text style={styles.infoVal}>{qr.title}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Content Type</Text>
            <Text style={styles.infoVal}>{qr.contentType}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Current Content</Text>
            <Text numberOfLines={1} style={[styles.infoVal, { maxWidth: '60%' }]}>
              {qr.description || qr.destination || 'Active'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoKey}>Generation Status</Text>
            <Text style={[styles.infoVal, { color: '#16A34A' }]}>Ready</Text>
          </View>
        </View>

        {sub ? (
          <View style={styles.usageCard}>
            <View style={styles.usageTop}>
              <Text style={styles.usagePlan}>{sub.plan_name} Subscription</Text>
              <Text style={styles.usageCount}>
                {qrUsed} / {qrLimit} QR Codes
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${usagePct}%` }]} />
            </View>
          </View>
        ) : null}

        <AppButton
          label="View QR Details"
          trailing="→"
          onPress={() => router.replace({ pathname: '/qr-details', params: { id: qr.id, title: qr.title } })}
        />

        <View style={styles.bottomRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: checkingEligibility, busy: checkingEligibility }}
            disabled={checkingEligibility}
            onPress={() => { void handleCreateAnother(); }}
            style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>{checkingEligibility ? 'Checking…' : '+ Create Another QR'}</Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/home')} style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>Back to Dashboard</Text>
          </Pressable>
        </View>
        {createAnotherError ? <Text accessibilityRole="alert" style={styles.errorText}>{createAnotherError}</Text> : null}
      </ScrollView>

      <PrintDecalModal
        visible={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title={qr.title}
        businessName={qr.title}
        fullUrl={permanentUrl}
        shortUrl={permanentUrl.replace(/^https?:\/\//i, '')}
      />

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || sub?.plan_name || 'Free'}
        qrUsed={limitData?.qr_used ?? qrUsed}
        qrLimit={limitData?.qr_limit ?? qrLimit}
        message={limitData?.message}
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
  centered: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  loadingText: { color: '#475569', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  errorText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14 },
  content: { padding: 18, gap: 14 },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  checkCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#BEF264',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { color: '#111827', fontSize: 28, fontWeight: '800' },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 21, textAlign: 'center' },
  heroSub: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center' },
  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  qrHeaderRow: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qrEyebrow: { color: '#64748B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  activePill: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  activePillText: { color: '#16A34A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  qrFrame: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  frameBanner: { backgroundColor: '#111827', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  frameBannerText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  qrTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, textAlign: 'center' },
  qrSubMeta: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  linkBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10 },
  linkUrl: { color: '#0F172A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  copyBtnText: { color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  linkHint: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  actionsGrid: { width: '100%', flexDirection: 'row', gap: 8, marginTop: 4 },
  actionTile: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTileText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
  },
  infoTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoKey: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  infoVal: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  usageCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  usageTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  usagePlan: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  usageCount: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  progressTrack: { height: 6, borderRadius: 999, backgroundColor: '#1F2937', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#BEF264', borderRadius: 999 },
  bottomRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
});
