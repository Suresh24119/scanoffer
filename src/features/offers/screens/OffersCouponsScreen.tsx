import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  getCouponDashboard,
  linkCouponToQr,
  updateCouponStatus,
} from '@/features/offers/services/couponsApi';
import { getQrList } from '@/features/qr/services/qrApi';
import {
  createCoupon,
  createOffer,
  deleteOffer,
  getCoupons,
  getOffers,
  redeemCoupon,
  toggleOfferStatus,
} from '@/features/offers/services/merchantModulesApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { FormField } from '@/shared/components/form-field';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

const isValidPercent = (raw: string) => {
  const value = Number(raw);
  return raw.trim().length > 0 && Number.isFinite(value) && value >= 1 && value <= 100;
};
const isValidCouponCode = (raw: string) => /^[A-Z0-9_-]{3,32}$/.test(raw.trim().toUpperCase());
const isValidPurchaseAmount = (raw: string) => Number.isFinite(Number(raw)) && Number(raw) > 0;

const formatOfferDiscount = (type: string, value: number) => {
  if (type === 'percentage') return `${value}% off`;
  if (type === 'flat' || type === 'fixed') return `â‚¹${value} off`;
  if (type === 'bogo') return 'Buy 1 Get 1';
  return 'Custom offer';
};

type OffersCouponsViewProps = {
  initialTab?: 'offers' | 'coupons';
  standalone?: boolean;
};

export default function OffersCouponsScreen() {
  return <OffersCouponsView />;
}

export function CouponManagementScreen() {
  return <OffersCouponsView initialTab="coupons" standalone />;
}

function OffersCouponsView({ initialTab = 'offers', standalone = false }: OffersCouponsViewProps) {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'offers' | 'coupons'>(initialTab);

  // Offer form
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDiscount, setOfferDiscount] = useState('20');
  const [offerDesc, setOfferDesc] = useState('');

  // Coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState('20');
  const [redeemCode, setRedeemCode] = useState('');
  const [billAmount, setBillAmount] = useState('1499');
  const [linkCouponId, setLinkCouponId] = useState<string | null>(null);

  const couponDashQuery = useQuery({
    queryKey: ['coupons', 'dashboard'],
    queryFn: getCouponDashboard,
    enabled: tab === 'coupons',
  });

  const qrListQuery = useQuery({
    queryKey: ['qr', 'list', 'for-coupons'],
    queryFn: () => getQrList({ limit: 30 }),
    enabled: Boolean(linkCouponId),
  });
  const eligibleQrCodes = (qrListQuery.data?.qrCodes || []).filter(
    (qr) => qr.isDynamic && qr.status === 'active' && !qr.isArchived,
  );

  const {
    data: offersData,
    isLoading: loadingOffers,
    isError: offersLoadError,
    refetch: refetchOffers,
  } = useQuery({
    queryKey: ['offers'],
    queryFn: getOffers,
  });

  const {
    data: couponsData,
    isLoading: loadingCoupons,
    isError: couponsLoadError,
    refetch: refetchCoupons,
  } = useQuery({
    queryKey: ['coupons'],
    queryFn: getCoupons,
  });

  const addOfferMut = useMutation({
    mutationFn: () =>
      createOffer({
        title: offerTitle.trim(),
        discountType: 'percentage',
        discountValue: Number(offerDiscount || 0),
        description: offerDesc.trim(),
      }),
    onSuccess: () => {
      setOfferTitle('');
      setOfferDesc('');
      queryClient.invalidateQueries({ queryKey: ['offers'] });
      Toast.show({ type: 'success', text1: 'Offer Created' });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Error', text2: extractErrorMessage(e, 'Failed') }),
  });

  const addCouponMut = useMutation({
    mutationFn: () =>
      createCoupon({
        code: couponCode.trim().toUpperCase(),
        discountType: 'percentage',
        discountValue: Number(couponDiscount || 10),
        maxRedemptions: 100,
      }),
    onSuccess: () => {
      setCouponCode('');
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      queryClient.invalidateQueries({ queryKey: ['coupons', 'dashboard'] });
      Toast.show({ type: 'success', text1: 'Coupon Created' });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Error', text2: extractErrorMessage(e, 'Failed') }),
  });

  const offerStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'paused' }) => toggleOfferStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['offers'] }),
    onError: (e) => Toast.show({ type: 'error', text1: 'Could Not Update Offer', text2: extractErrorMessage(e, 'Please try again.') }),
  });

  const deleteOfferMut = useMutation({
    mutationFn: deleteOffer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] });
      Toast.show({ type: 'success', text1: 'Offer Deleted' });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Could Not Delete Offer', text2: extractErrorMessage(e, 'Please try again.') }),
  });

  const couponStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'paused' }) => updateCouponStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      queryClient.invalidateQueries({ queryKey: ['coupons', 'dashboard'] });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Could Not Update Coupon', text2: extractErrorMessage(e, 'Please try again.') }),
  });

  const linkCouponMut = useMutation({
    mutationFn: ({ couponId, qrId }: { couponId: string; qrId: string }) => linkCouponToQr(couponId, qrId),
    onSuccess: (_res, { qrId }) => {
      const qr = eligibleQrCodes.find((item) => item.id === qrId);
      setLinkCouponId(null);
      Toast.show({ type: 'success', text1: 'Linked to QR', text2: qr?.title || 'Coupon connected successfully.' });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Could Not Link Coupon', text2: extractErrorMessage(e, 'Please try again.') }),
  });

  const redeemMut = useMutation({
    mutationFn: () => redeemCoupon(redeemCode.trim(), Number(billAmount || 0)),
    onSuccess: (res) => {
      setRedeemCode('');
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      queryClient.invalidateQueries({ queryKey: ['coupons', 'dashboard'] });
      Toast.show({
        type: 'success',
        text1: res.message,
        text2: `Discount: â‚¹${res.data.discountAmount} â€¢ Final Bill: â‚¹${res.data.finalAmount}`,
      });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Redeem Failed', text2: extractErrorMessage(e, 'Invalid code') }),
  });

  const offers = offersData?.data || [];
  const coupons = couponsData?.data || [];

  return (
    <View style={styles.page}>
      <AppHeader title={standalone ? 'Coupons' : 'Offers & Coupons'} showBack />

      {!standalone ? (
        <View style={styles.tabRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: tab === 'offers' }}
            onPress={() => setTab('offers')}
            style={[styles.tabBtn, tab === 'offers' && styles.tabBtnActive]}>
            <Text style={[styles.tabText, tab === 'offers' && styles.tabTextActive]}>Shop Offers ({offers.length})</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: tab === 'coupons' }}
            onPress={() => setTab('coupons')}
            style={[styles.tabBtn, tab === 'coupons' && styles.tabBtnActive]}>
            <Text style={[styles.tabText, tab === 'coupons' && styles.tabTextActive]}>Coupons ({coupons.length})</Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {tab === 'offers' ? (
          <>
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>Create New Offer</Text>
                <Pressable onPress={() => router.push('/offer-setup')}>
                  <Text style={{ color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }}>
                    Full Builder â†’
                  </Text>
                </Pressable>
              </View>
              <FormField label="Offer Title *" value={offerTitle} onChangeText={setOfferTitle} placeholder="e.g. Weekend 20% Off" />
              <FormField label="Discount (%)" value={offerDiscount} onChangeText={setOfferDiscount} placeholder="20" inputProps={{ keyboardType: 'numeric' }} />
              {!isValidPercent(offerDiscount) ? <Text style={styles.validationHint}>Enter a discount from 1 to 100.</Text> : null}
              <FormField label="Terms / Description" value={offerDesc} onChangeText={setOfferDesc} placeholder="Valid on orders above â‚¹500" />
              <AppButton
                label={addOfferMut.isPending ? 'Saving...' : '+ Create Offer'}
                disabled={!offerTitle.trim() || !isValidPercent(offerDiscount) || addOfferMut.isPending}
                onPress={() => addOfferMut.mutate()}
              />
            </View>

            {loadingOffers ? (
              <ActivityIndicator size="large" color={DS.navy} />
            ) : offersLoadError ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>Could not load offers. Check your connection and retry.</Text>
                <AppButton label="Retry" variant="secondary" onPress={() => { void refetchOffers(); }} />
              </View>
            ) : offers.length === 0 ? (
              <Text style={styles.emptyText}>No offers yet. Create your first offer above.</Text>
            ) : (
              offers.map((item) => (
                <View key={item.id} style={styles.listCard}>
                  <View style={styles.listHeader}>
                    <Text style={styles.listTitle}>{item.title}</Text>
                    <View style={[styles.badge, item.status === 'active' ? styles.badgeActive : styles.badgePaused]}>
                      <Text style={styles.badgeText}>{item.status.toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={styles.listSub}>Discount: {formatOfferDiscount(item.discountType, item.discountValue)} {item.description ? `â€¢ ${item.description}` : ''}</Text>
                  <View style={styles.actionRow}>
                    <Pressable
                      disabled={offerStatusMut.isPending}
                      onPress={() => offerStatusMut.mutate({ id: item.id, status: item.status === 'active' ? 'paused' : 'active' })}
                      style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>{offerStatusMut.isPending ? 'Updating...' : item.status === 'active' ? 'Pause' : 'Activate'}</Text>
                    </Pressable>
                    <Pressable
                      disabled={deleteOfferMut.isPending}
                      onPress={() => deleteOfferMut.mutate(item.id)}
                      style={[styles.smallBtn, styles.deleteBtn]}>
                      <Text style={styles.deleteBtnText}>{deleteOfferMut.isPending ? 'Deleting...' : 'Delete'}</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </>
        ) : (
          <>
            <View style={styles.couponHero}>
              <Text style={styles.couponHeroKicker}>COUPON PERFORMANCE</Text>
              <View style={styles.couponStatsRow}>
                <View style={styles.couponStatBox}><Text style={styles.couponStatVal}>{couponDashQuery.data?.data?.active ?? coupons.length}</Text><Text style={styles.couponStatLbl}>Active</Text></View>
                <View style={styles.couponStatBox}><Text style={styles.couponStatVal}>{couponDashQuery.data?.data?.claimed ?? 0}</Text><Text style={styles.couponStatLbl}>Claimed</Text></View>
                <View style={styles.couponStatBox}><Text style={styles.couponStatVal}>{couponDashQuery.data?.data?.redeemed ?? 0}</Text><Text style={styles.couponStatLbl}>Redeemed</Text></View>
              </View>
              {couponDashQuery.isError ? (
                <AppButton label="Retry stats" variant="secondary" onPress={() => { void couponDashQuery.refetch(); }} />
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Create Discount Coupon</Text>
              <FormField label="Coupon Code *" value={couponCode} onChangeText={setCouponCode} placeholder="e.g. WELCOME20" inputProps={{ autoCapitalize: 'characters' }} />
              <FormField label="Discount (%)" value={couponDiscount} onChangeText={setCouponDiscount} placeholder="20" inputProps={{ keyboardType: 'numeric' }} />
              {!isValidPercent(couponDiscount) ? <Text style={styles.validationHint}>Enter a discount from 1 to 100.</Text> : null}
              {couponCode.trim() && !isValidCouponCode(couponCode) ? (
                <Text style={styles.validationHint}>Use 3â€“32 letters, numbers, hyphens, or underscores.</Text>
              ) : null}
              <AppButton
                label={addCouponMut.isPending ? 'Creating...' : '+ Create Coupon'}
                disabled={!isValidCouponCode(couponCode) || !isValidPercent(couponDiscount) || addCouponMut.isPending}
                onPress={() => addCouponMut.mutate()}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Redeem & Discount Calculator</Text>
              <FormField label="Customer Coupon Code" value={redeemCode} onChangeText={setRedeemCode} placeholder="WELCOME20" inputProps={{ autoCapitalize: 'characters' }} />
              <FormField label="Order Amount (â‚¹)" value={billAmount} onChangeText={setBillAmount} placeholder="1499" inputProps={{ keyboardType: 'numeric' }} />
              {!isValidPurchaseAmount(billAmount) ? <Text style={styles.validationHint}>Enter an order amount greater than â‚¹0.</Text> : null}
              <AppButton
                label={redeemMut.isPending ? 'Redeeming...' : 'Redeem & Calculate Discount'}
                disabled={!redeemCode.trim() || !isValidPurchaseAmount(billAmount) || redeemMut.isPending}
                onPress={() => redeemMut.mutate()}
              />
            </View>

            {loadingCoupons ? (
              <ActivityIndicator size="large" color={DS.navy} />
            ) : couponsLoadError ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>Could not load coupons. Check your connection and retry.</Text>
                <AppButton label="Retry" variant="secondary" onPress={() => { void refetchCoupons(); }} />
              </View>
            ) : (
              coupons.length === 0 ? <Text style={styles.emptyText}>No coupons yet. Create one above.</Text> : (
                coupons.map((c) => (
                  <View key={c.id} style={styles.listCard}>
                    <View style={styles.listHeader}>
                      <Text style={styles.listTitle}>{c.code}</Text>
                      <Text style={styles.couponPct}>{c.discountValue}{c.discountType === 'percentage' ? '%' : 'â‚¹'} OFF</Text>
                    </View>
                    <Text style={styles.listSub}>Used: {c.usedCount} / {c.maxRedemptions}</Text>
                    <View style={styles.actionRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${c.isActive ? 'Pause' : 'Activate'} coupon ${c.code}`}
                        disabled={couponStatusMut.isPending}
                        onPress={() => couponStatusMut.mutate({ id: c.id, status: c.isActive ? 'paused' : 'active' })}
                        style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>{couponStatusMut.isPending ? 'Updating...' : c.isActive ? 'Pause' : 'Activate'}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Link coupon ${c.code} to a QR code`} onPress={() => setLinkCouponId(c.id)} style={styles.smallBtn}>
                        <Text style={styles.smallBtnText}>Link to QR</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              )
            )}
          </>
        )}
      </ScrollView>

      <Modal transparent visible={Boolean(linkCouponId)} animationType="slide" onRequestClose={() => setLinkCouponId(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.cardTitle}>Connect Coupon to Permanent QR</Text>
            {qrListQuery.isLoading ? <ActivityIndicator color={DS.navy} /> : qrListQuery.isError ? (
              <>
                <Text style={styles.emptyText}>Could not load QR codes. Check your connection and retry.</Text>
                <AppButton label="Retry" variant="secondary" disabled={qrListQuery.isFetching} onPress={() => { void qrListQuery.refetch(); }} />
              </>
            ) : eligibleQrCodes.length === 0 ? (
              <Text style={styles.emptyText}>No active dynamic QR codes are available. Create or activate one first.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
                {eligibleQrCodes.map((qr) => (
                  <Pressable
                    key={qr.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Link QR code ${qr.title}`}
                    disabled={linkCouponMut.isPending}
                    onPress={() => { if (linkCouponId) linkCouponMut.mutate({ couponId: linkCouponId, qrId: qr.id }); }}
                    style={styles.qrPickRow}>
                    <Text style={styles.listTitle}>{linkCouponMut.isPending && linkCouponMut.variables?.qrId === qr.id ? 'Linking...' : qr.title}</Text>
                    <Text style={styles.listSub}>{qr.slug}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <AppButton label="Cancel" variant="secondary" disabled={linkCouponMut.isPending} onPress={() => setLinkCouponId(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  tabRow: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#DDE7ED' },
  tabBtn: { flex: 1, minHeight: 48, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  tabBtnActive: { backgroundColor: '#162D4A' },
  tabText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, color: '#475569' },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  content: { padding: 16, gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#DDE7ED', padding: 16, gap: 12 },
  cardTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700', color: '#162D4A' },
  listCard: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#DDE7ED', padding: 14, gap: 6 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listTitle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, color: '#162D4A' },
  listSub: { fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12.5, color: '#64748B' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  badgeActive: { backgroundColor: '#ECFDF5' },
  badgePaused: { backgroundColor: '#FFFBEB' },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#162D4A' },
  couponPct: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, color: '#E87722' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  smallBtn: { minHeight: 48, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: '#162D4A' },
  deleteBtn: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  deleteBtnText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  emptyText: { textAlign: 'center', color: '#64748B', paddingVertical: 24, fontSize: 13 },
  validationHint: { color: '#B45309', fontSize: 12, marginTop: -6 },
  couponHero: { backgroundColor: '#111827', borderRadius: 16, padding: 16, gap: 10 },
  couponHeroKicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  couponStatsRow: { flexDirection: 'row', gap: 8 },
  couponStatBox: { flex: 1, backgroundColor: '#1F2937', borderRadius: 10, padding: 10, alignItems: 'center' },
  couponStatVal: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  couponStatLbl: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  qrPickRow: { minHeight: 52, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E5E7EB' },
});
