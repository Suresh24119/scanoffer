import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import AnimatedScanLine from '@/features/scanner/components/AnimatedScanLine';
import {
  clearScanHistory,
  deleteScanHistoryItem,
  getScanHistory,
  redeemCouponCode,
  resolveScannedQr,
  saveScanHistory,
  verifyCouponCode,
} from '@/features/scanner/services/scannerApi';
import { redeemLoyaltyRewardClaim, verifyLoyaltyRewardClaim } from '@/features/loyalty/services/loyaltyApi';
import type {
  CouponVerificationData,
  ResolvedScanData,
  ScanHistoryItem,
} from '@/types/scanner';
import type { LoyaltyRewardClaimVerificationData } from '@/types/loyalty';
import { AppButton } from '@/shared/components/app-button';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SCAN_BOX_SIZE = Math.min(SCREEN_WIDTH * 0.72, 260);
type ScannedLoyaltyReward = LoyaltyRewardClaimVerificationData & { claimToken: string };

function isSafeHttpUrl(value: string) {
  return /^https?:\/\//i.test(value.trim());
}

export default function ScanQrScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();

  const scanLock = useRef(false);
  const [torch, setTorch] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [scanningGallery, setScanningGallery] = useState(false);
  const [resolving, setResolving] = useState(false);

  const [scannedData, setScannedData] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedScanData | null>(null);
  const [couponInfo, setCouponInfo] = useState<CouponVerificationData | null>(null);
  const [loyaltyRewardInfo, setLoyaltyRewardInfo] = useState<ScannedLoyaltyReward | null>(null);
  const [offlineMode, setOfflineMode] = useState(false);

  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [orderAmount, setOrderAmount] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redemptionReceipt, setRedemptionReceipt] = useState<{ code: string; discount: number; finalAmount: number } | null>(null);

  const [showHistory, setShowHistory] = useState(false);
  const [historyItems, setHistoryItems] = useState<ScanHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (!isFocused) {
      setTorch(false);
    }
  }, [isFocused]);

  const processDecodedValue = async (rawValue: string, source: 'camera' | 'gallery') => {
    const cleanValue = rawValue.trim();
    setScannedData(cleanValue);
    setTorch(false);
    setResolving(true);
    setOfflineMode(false);
    setResolved(null);
    setCouponInfo(null);
    setLoyaltyRewardInfo(null);
    setRedemptionReceipt(null);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    try {
      const res = await resolveScannedQr(cleanValue, source);
      const data = res.data;
      setResolved(data);

      if (data.qr_type === 'coupon' && data.coupon_token) {
        try {
          const verifyRes = await verifyCouponCode(data.coupon_token, Boolean(data.coupon_claim));
          setCouponInfo(verifyRes.data);
        } catch {
          // Leave couponInfo null if verification failed or unauthorized
        }
      }
      if (data.qr_type === 'loyalty_reward' && data.reward_token) {
        try {
          const verification = await verifyLoyaltyRewardClaim(data.reward_token);
          setLoyaltyRewardInfo({ ...verification.data, claimToken: data.reward_token });
        } catch {
          // Keep the token private and withhold redemption controls when verification fails.
        }
      }

      const isPrivateClaim = Boolean(data.coupon_claim || data.reward_claim);
      void saveScanHistory({
        qr_type: data.qr_type,
        public_id: data.public_id || (isPrivateClaim ? '' : data.coupon_token || ''),
        label: data.title || (isPrivateClaim ? 'Private single-use claim' : cleanValue.slice(0, 80)),
        source,
        result_status: data.status || 'resolved',
      }).catch(() => {});
    } catch {
      setOfflineMode(true);
      setResolved({
        qr_type: isSafeHttpUrl(cleanValue) ? 'external_url' : 'text',
        destination: cleanValue,
        is_safe_url: isSafeHttpUrl(cleanValue),
        is_owned_by_current_business: false,
        permissions: { can_manage: false, can_edit: false, can_preview: false },
      });
    } finally {
      setResolving(false);
    }
  };

  const handleBarcodeScanned = (result: { type: string; data: string }) => {
    if (scanLock.current || !result?.data) return;
    scanLock.current = true;
    void processDecodedValue(result.data, 'camera');
  };

  const handlePickFromGallery = async () => {
    try {
      setScanningGallery(true);
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;
      const imageUri = res.assets[0].uri;
      const codes = await scanFromURLAsync(imageUri, ['qr']);
      if (codes?.length && codes[0]?.data) {
        scanLock.current = true;
        await processDecodedValue(codes[0].data, 'gallery');
      } else {
        Toast.show({ type: 'error', text1: 'No QR Found', text2: 'Could not detect a QR code in that image.' });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Gallery Scan Failed', text2: 'Please choose another clear QR image.' });
    } finally {
      setScanningGallery(false);
    }
  };

  const handleScanAgain = () => {
    setScannedData(null);
    setResolved(null);
    setCouponInfo(null);
    setLoyaltyRewardInfo(null);
    setRedemptionReceipt(null);
    setOfflineMode(false);
    scanLock.current = false;
  };

  const handleCopy = async () => {
    if (!scannedData) return;
    try {
      await Clipboard.setStringAsync(scannedData);
      Toast.show({ type: 'success', text1: 'Copied', text2: 'QR content copied to clipboard.' });
    } catch {
      Toast.show({ type: 'error', text1: 'Copy Failed', text2: 'Could not copy QR content to the clipboard.' });
    }
  };

  const handleShare = async () => {
    if (!scannedData) return;
    try {
      await Share.share({ message: scannedData });
    } catch {
      Toast.show({ type: 'error', text1: 'Share Failed', text2: 'Could not share this QR content.' });
    }
  };

  const handleRedeemConfirm = async () => {
    if (!couponInfo && !loyaltyRewardInfo) return;
    const amount = Number(orderAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Amount', text2: 'Enter an order amount greater than zero.' });
      return;
    }
    setRedeeming(true);
    try {
      if (loyaltyRewardInfo) {
        const idempotencyKey = `loyalty-reward-${loyaltyRewardInfo.claimId}`;
        const res = await redeemLoyaltyRewardClaim(loyaltyRewardInfo.claimToken, amount, idempotencyKey);
        setRedemptionReceipt({
          code: loyaltyRewardInfo.rewardName,
          discount: res.data.discount_amount ?? 0,
          finalAmount: res.data.final_order_amount ?? amount,
        });
        setLoyaltyRewardInfo((previous) => (previous ? { ...previous, status: 'redeemed', canRedeem: false } : previous));
      } else if (couponInfo) {
        const idempotencyKey = `${couponInfo.code}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const res = await redeemCouponCode(couponInfo.claim_token || couponInfo.code, amount, idempotencyKey, Boolean(couponInfo.claim_token));
        setRedemptionReceipt({
          code: res.data.code,
          discount: res.data.discount_amount,
          finalAmount: res.data.final_amount,
        });
        setCouponInfo((prev) => (prev ? { ...prev, status: 'already_redeemed', can_redeem: false } : prev));
      }
      setShowRedeemModal(false);
      setOrderAmount('');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Redemption Failed',
        text2: err?.response?.data?.error || (loyaltyRewardInfo ? 'Could not redeem loyalty reward.' : 'Could not redeem coupon.'),
      });
    } finally {
      setRedeeming(false);
    }
  };

  const openHistoryModal = async () => {
    setShowHistory(true);
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const res = await getScanHistory();
      setHistoryItems(res.data.items || []);
    } catch (error) {
      setHistoryItems([]);
      setHistoryError(extractErrorMessage(error, 'Could not load scan history.'));
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearScanHistory();
      setHistoryItems([]);
      setHistoryError('');
      Toast.show({ type: 'success', text1: 'History Cleared' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Could Not Clear History', text2: extractErrorMessage(error, 'Please try again.') });
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    try {
      await deleteScanHistoryItem(id);
      setHistoryItems((previous) => previous.filter((item) => item.id !== id));
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Could Not Remove Scan', text2: extractErrorMessage(error, 'Please try again.') });
    }
  };

  if (scannedData !== null) {
    return (
      <View style={[styles.resultPage, { paddingTop: Math.max(20, insets.top + 12), paddingBottom: Math.max(24, insets.bottom + 16) }]}>
        <View style={styles.resultHeader}>
          <Text style={styles.resultKicker}>QR SCAN RESULT</Text>
          <Pressable accessibilityRole="button" onPress={handleScanAgain} style={styles.headerPill}>
            <Text style={styles.headerPillText}>Scan Again</Text>
          </Pressable>
        </View>

        {resolving ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color="#111827" />
            <Text style={styles.cardSub}>Resolving QR content…</Text>
          </View>
        ) : (
          <View style={styles.resultCard}>
            <Text style={styles.badge}>
              {resolved?.qr_type === 'scanoffer_dynamic'
                ? 'SCANOFFER DYNAMIC QR'
                : resolved?.qr_type === 'coupon'
                ? 'COUPON VERIFICATION'
                : resolved?.qr_type === 'loyalty_reward'
                ? 'LOYALTY REWARD'
                : resolved?.qr_type === 'external_url'
                ? 'EXTERNAL WEBSITE'
                : 'DECODED TEXT'}
            </Text>
            {offlineMode ? <Text style={styles.offlineNote}>Offline decode only. Connect to internet to verify coupons or ScanOffer details.</Text> : null}

            <Text style={styles.cardTitle}>{loyaltyRewardInfo?.rewardName || resolved?.title || couponInfo?.title || 'Scanned QR Content'}</Text>
            <Text selectable={!resolved?.coupon_claim && !resolved?.reward_claim} style={styles.rawValue}>
              {resolved?.coupon_claim || resolved?.reward_claim ? 'Private single-use redemption QR' : scannedData}
            </Text>

            {resolved?.qr_type === 'scanoffer_dynamic' && resolved.public_id ? (
              <View style={styles.actionStack}>
                {resolved.is_owned_by_current_business && resolved.qr_id ? (
                  <AppButton label="View QR Details" onPress={() => router.push({ pathname: '/qr/[id]', params: { id: resolved.qr_id! } })} />
                ) : null}
                <AppButton
                  label="Preview Public Landing Page"
                  variant={resolved.is_owned_by_current_business ? 'secondary' : 'primary'}
                  onPress={() => router.push({ pathname: '/PublicLandingPreview' as any, params: { publicId: resolved.public_id! } })}
                />
              </View>
            ) : null}

            {resolved?.qr_type === 'coupon' && couponInfo ? (
              <View style={styles.couponBox}>
                <Text style={styles.couponStatus}>
                  Status: {couponInfo.status.toUpperCase()} · {couponInfo.discount_value}
                  {couponInfo.discount_type === 'percentage' ? '% OFF' : ' FLAT OFF'}
                </Text>
                <Text style={styles.cardSub}>Used {couponInfo.used_count} / {couponInfo.usage_limit}</Text>
                {redemptionReceipt ? (
                  <View style={styles.receiptBox}>
                    <Text style={styles.receiptTitle}>✓ Coupon Redeemed ({redemptionReceipt.code})</Text>
                    <Text style={styles.cardSub}>Discount: ₹{redemptionReceipt.discount} · Final: ₹{redemptionReceipt.finalAmount}</Text>
                  </View>
                ) : couponInfo.can_redeem ? (
                  <AppButton label="Redeem Coupon" onPress={() => setShowRedeemModal(true)} />
                ) : (
                  <Text style={styles.errorText}>This coupon cannot be redeemed ({couponInfo.status}).</Text>
                )}
              </View>
            ) : null}

            {resolved?.qr_type === 'loyalty_reward' && loyaltyRewardInfo ? (
              <View style={styles.couponBox}>
                <Text style={styles.couponStatus}>
                  Status: {loyaltyRewardInfo.status.toUpperCase()} · {loyaltyRewardInfo.requiredPoints.toLocaleString('en-IN')} points
                </Text>
                <Text style={styles.cardSub}>Member {loyaltyRewardInfo.membershipNumber} · Balance {loyaltyRewardInfo.availablePoints.toLocaleString('en-IN')} pts</Text>
                <Text style={styles.cardSub}>
                  {loyaltyRewardInfo.rewardType === 'percentage_discount'
                    ? `${loyaltyRewardInfo.rewardValue}% discount`
                    : `₹${loyaltyRewardInfo.rewardValue.toLocaleString('en-IN')} discount`}
                  {loyaltyRewardInfo.minimumPurchase > 0 ? ` · Minimum purchase ₹${loyaltyRewardInfo.minimumPurchase.toLocaleString('en-IN')}` : ''}
                </Text>
                {redemptionReceipt ? (
                  <View style={styles.receiptBox}>
                    <Text style={styles.receiptTitle}>✓ Reward Redeemed ({redemptionReceipt.code})</Text>
                    <Text style={styles.cardSub}>Discount: ₹{redemptionReceipt.discount} · Final: ₹{redemptionReceipt.finalAmount}</Text>
                  </View>
                ) : loyaltyRewardInfo.canRedeem ? (
                  <AppButton label="Redeem Loyalty Reward" onPress={() => setShowRedeemModal(true)} />
                ) : (
                  <Text style={styles.errorText}>This reward cannot be redeemed ({loyaltyRewardInfo.status}).</Text>
                )}
              </View>
            ) : null}

            {resolved?.qr_type === 'external_url' && isSafeHttpUrl(scannedData) ? (
              <AppButton label="Open Website in Browser" onPress={() => { void Linking.openURL(scannedData); }} />
            ) : resolved?.qr_type === 'external_url' && !isSafeHttpUrl(scannedData) ? (
              <Text style={styles.errorText}>Blocked unsafe URL scheme. Only http/https links can be opened.</Text>
            ) : null}

            <View style={styles.rowActions}>
              {!resolved?.coupon_claim && !resolved?.reward_claim ? (
                <>
                  <Pressable accessibilityRole="button" onPress={() => { void handleCopy(); }} style={styles.outlineBtn}><Text style={styles.outlineBtnText}>Copy</Text></Pressable>
                  <Pressable accessibilityRole="button" onPress={() => { void handleShare(); }} style={styles.outlineBtn}><Text style={styles.outlineBtnText}>Share</Text></Pressable>
                </>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => { void openHistoryModal(); }} style={styles.outlineBtn}><Text style={styles.outlineBtnText}>History</Text></Pressable>
            </View>
          </View>
        )}

        <Modal transparent visible={showRedeemModal} animationType="slide" onRequestClose={() => setShowRedeemModal(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <Text style={styles.cardTitle}>{loyaltyRewardInfo ? 'Confirm loyalty reward' : 'Confirm Coupon Redemption'}</Text>
              <Text style={styles.cardSub}>
                {loyaltyRewardInfo
                  ? `${loyaltyRewardInfo.rewardName} costs ${loyaltyRewardInfo.requiredPoints.toLocaleString('en-IN')} points. Points are deducted once.`
                  : `Coupon ${couponInfo?.code} will be marked as used in an atomic transaction.`}
              </Text>
              <TextInput
                value={orderAmount}
                onChangeText={setOrderAmount}
                keyboardType="numeric"
                placeholder="Order Amount (₹)"
                style={styles.input}
              />
              <AppButton disabled={redeeming} label={redeeming ? 'Redeeming…' : 'Confirm Redemption'} onPress={() => { void handleRedeemConfirm(); }} />
              <Pressable onPress={() => setShowRedeemModal(false)} style={styles.cancelLink}><Text style={styles.outlineBtnText}>Cancel</Text></Pressable>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isFocused && permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing={facing}
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={handleBarcodeScanned}
        />
      ) : null}

      <View style={[styles.topBar, { paddingTop: Math.max(16, insets.top + 8) }]}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.topChip}><Text style={styles.topChipText}>Close</Text></Pressable>
        <Text style={styles.topTitle}>QR Scanner</Text>
        <Pressable accessibilityRole="button" onPress={() => { void openHistoryModal(); }} style={styles.topChip}><Text style={styles.topChipText}>History</Text></Pressable>
      </View>

      {!permission ? (
        <View style={styles.centerDark}><ActivityIndicator color="#BEF264" /></View>
      ) : !permission.granted ? (
        <View style={styles.centerDark}>
          <Text style={styles.permTitle}>Camera Permission Needed</Text>
          <Text style={styles.permSub}>Allow camera access to scan QR codes and verify coupons, or pick an image from your gallery.</Text>
          <AppButton
            label={permission.canAskAgain ? 'Allow Camera' : 'Open Settings'}
            onPress={() => {
              if (permission.canAskAgain) void requestPermission();
              else void Linking.openSettings();
            }}
          />
          <Pressable accessibilityRole="button" disabled={scanningGallery} onPress={() => { void handlePickFromGallery(); }} style={styles.galleryFallback}>
            <Text style={styles.galleryFallbackText}>{scanningGallery ? 'Scanning image…' : 'Scan from Gallery'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View pointerEvents="none" style={styles.overlay}>
            <View style={styles.scanFrame}>
              <AnimatedScanLine frameHeight={SCAN_BOX_SIZE} active={isFocused && scannedData === null} />
            </View>
            <Text style={styles.overlayHint}>Align QR code inside the frame</Text>
          </View>

          <View style={[styles.bottomControls, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            <Pressable accessibilityRole="button" onPress={() => setTorch((v) => !v)} style={[styles.controlBtn, torch && styles.controlBtnActive]}>
              <Text style={[styles.controlText, torch && styles.controlTextActive]}>{torch ? 'Flash On' : 'Flash Off'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={scanningGallery} onPress={() => { void handlePickFromGallery(); }} style={styles.controlBtn}>
              <Text style={styles.controlText}>{scanningGallery ? 'Scanning…' : 'Gallery'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={styles.controlBtn}>
              <Text style={styles.controlText}>Flip</Text>
            </Pressable>
          </View>
        </>
      )}

      <Modal transparent visible={showHistory} animationType="slide" onRequestClose={() => setShowHistory(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { maxHeight: '75%' }]}>
            <View style={styles.resultHeader}>
              <Text style={styles.cardTitle}>Scan History</Text>
              {historyItems.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear all scan history" onPress={() => { void handleClearHistory(); }} style={styles.historyAction}>
                  <Text style={styles.errorText}>Clear All</Text>
                </Pressable>
              ) : null}
            </View>
            {loadingHistory ? (
              <ActivityIndicator color="#111827" />
            ) : historyError ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.errorText}>{historyError}</Text>
                <Pressable accessibilityRole="button" onPress={() => { void openHistoryModal(); }} style={styles.historyAction}>
                  <Text style={styles.historyTitle}>Try again</Text>
                </Pressable>
              </View>
            ) : historyItems.length === 0 ? (
              <Text style={styles.cardSub}>No scans recorded yet.</Text>
            ) : (
              <FlatList
                data={historyItems}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyTitle}>{item.label || item.publicId || item.qrType}</Text>
                      <Text style={styles.cardSub}>{item.qrType} · {item.source} · {new Date(item.scannedAt).toLocaleString()}</Text>
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.label || item.qrType} from scan history`} onPress={() => { void handleDeleteHistoryItem(item.id); }} style={styles.historyAction}>
                      <Text style={styles.errorText}>Remove</Text>
                    </Pressable>
                  </View>
                )}
              />
            )}
            <AppButton label="Close" onPress={() => setShowHistory(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, zIndex: 10 },
  topTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17 },
  topChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: 'rgba(17,24,39,0.72)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  topChipText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  centerDark: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  permTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 20, textAlign: 'center' },
  permSub: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  galleryFallback: { minHeight: 48, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1, borderColor: '#BEF264', alignItems: 'center', justifyContent: 'center' },
  galleryFallbackText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  scanFrame: { width: SCAN_BOX_SIZE, height: SCAN_BOX_SIZE, borderWidth: 3, borderColor: '#BEF264', borderRadius: 24, overflow: 'hidden', backgroundColor: 'rgba(17,24,39,0.18)' },
  overlayHint: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, backgroundColor: 'rgba(17,24,39,0.7)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99 },
  bottomControls: { flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  controlBtn: { flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: 'rgba(17,24,39,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  controlBtnActive: { backgroundColor: '#BEF264', borderColor: '#BEF264' },
  controlText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  controlTextActive: { color: '#111827' },
  resultPage: { flex: 1, backgroundColor: '#F7FEE7', paddingHorizontal: 20, gap: 14 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resultKicker: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 12, letterSpacing: 0.8 },
  headerPill: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  headerPillText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  centerCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 24, alignItems: 'center', gap: 12 },
  resultCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  badge: { alignSelf: 'flex-start', backgroundColor: '#ECFCCB', color: '#365314', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  offlineNote: { color: '#B45309', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  cardSub: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  rawValue: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, color: '#111827', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  actionStack: { gap: 10 },
  couponBox: { backgroundColor: '#F7FEE7', borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: '#BEF264' },
  couponStatus: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  receiptBox: { backgroundColor: '#DCFCE7', borderRadius: 10, padding: 10, gap: 4 },
  receiptTitle: { color: '#166534', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  rowActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  outlineBtn: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  outlineBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  errorText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', paddingHorizontal: 14, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  cancelLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  historyTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  historyAction: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 8 },
});
