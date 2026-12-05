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
} from '@/services/api/coupons';
import { getQrList } from '@/services/api/qr';
import {
  createCoupon,
  createOffer,
  deleteOffer,
  getCoupons,
  getOffers,
  redeemCoupon,
  toggleOfferStatus,
} from '@/services/api/merchantModules';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { FormField } from '@/shared/components/form-field';
import { DS } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function OffersCouponsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'offers' | 'coupons'>('offers');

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

  const { data: offersData, isLoading: loadingOffers } = useQuery({
    queryKey: ['offers'],
    queryFn: getOffers,
  });

  const { data: couponsData, isLoading: loadingCoupons } = useQuery({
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
      Toast.show({ type: 'success', text1: 'Coupon Created' });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Error', text2: extractErrorMessage(e, 'Failed') }),
  });

  const redeemMut = useMutation({
    mutationFn: () => redeemCoupon(redeemCode.trim(), Number(billAmount || 0)),
    onSuccess: (res) => {
      setRedeemCode('');
      queryClient.invalidateQueries({ queryKey: ['coupons'] });
      Toast.show({
        type: 'success',
        text1: res.message,
        text2: `Discount: ₹${res.data.discountAmount} • Final Bill: ₹${res.data.finalAmount}`,
      });
    },
    onError: (e) => Toast.show({ type: 'error', text1: 'Redeem Failed', text2: extractErrorMessage(e, 'Invalid code') }),
  });

  const offers = offersData?.data || [];
  const coupons = couponsData?.data || [];

  return (
    <View style={styles.page}>
      <AppHeader title="Offers & Coupons" showBack />

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setTab('offers')}
          style={[styles.tabBtn, tab === 'offers' && styles.tabBtnActive]}>
          <Text style={[styles.tabText, tab === 'offers' && styles.tabTextActive]}>Shop Offers ({offers.length})</Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('coupons')}
          style={[styles.tabBtn, tab === 'coupons' && styles.tabBtnActive]}>
          <Text style={[styles.tabText, tab === 'coupons' && styles.tabTextActive]}>Coupons ({coupons.length})</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}>
        {tab === 'offers' ? (
          <>
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>Create New Offer</Text>
                <Pressable onPress={() => router.push('/offer-setup')}>
                  <Text style={{ color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }}>
                    Full Builder →
                  </Text>
                </Pressable>
              </View>
              <FormField label="Offer Title *" value={offerTitle} onChangeText={setOfferTitle} placeholder="e.g. Weekend 20% Off" />
              <FormField label="Discount (%)" value={offerDiscount} onChangeText={setOfferDiscount} placeholder="20" inputProps={{ keyboardType: 'numeric' }} />
              <FormField label="Terms / Description" value={offerDesc} onChangeText={setOfferDesc} placeholder="Valid on orders above ₹500" />
              <AppButton
                label={addOfferMut.isPending ? 'Saving...' : '+ Create Offer'}
                disabled={!offerTitle.trim() || addOfferMut.isPending}
                onPress={() => addOfferMut.mutate()}
              />
            </View>

            {loadingOffers ? (
              <ActivityIndicator size="large" color={DS.navy} />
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
                  <Text style={styles.listSub}>Discount: {item.discountValue}% {item.description ? `• ${item.description}` : ''}</Text>
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() =>
                        toggleOfferStatus(item.id, item.status === 'active' ? 'paused' : 'active').then(() =>
                          queryClient.invalidateQueries({ queryKey: ['offers'] }),
                        )
                      }
                      style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>{item.status === 'active' ? 'Pause' : 'Activate'}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        deleteOffer(item.id).then(() => queryClient.invalidateQueries({ queryKey: ['offers'] }))
                      }
                      style={[styles.smallBtn, styles.deleteBtn]}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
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
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Create Discount Coupon</Text>
              <FormField label="Coupon Code *" value={couponCode} onChangeText={setCouponCode} placeholder="e.g. WELCOME20" inputProps={{ autoCapitalize: 'characters' }} />
              <FormField label="Discount (%)" value={couponDiscount} onChangeText={setCouponDiscount} placeholder="20" inputProps={{ keyboardType: 'numeric' }} />
              <AppButton
                label={addCouponMut.isPending ? 'Creating...' : '+ Create Coupon'}
                disabled={!couponCode.trim() || addCouponMut.isPending}
                onPress={() => addCouponMut.mutate()}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Redeem & Discount Calculator</Text>
              <FormField label="Customer Coupon Code" value={redeemCode} onChangeText={setRedeemCode} placeholder="WELCOME20" inputProps={{ autoCapitalize: 'characters' }} />
              <FormField label="Order Amount (₹)" value={billAmount} onChangeText={setBillAmount} placeholder="1499" inputProps={{ keyboardType: 'numeric' }} />
              <AppButton
                label={redeemMut.isPending ? 'Redeeming...' : 'Redeem & Calculate Discount'}
                disabled={!redeemCode.trim() || redeemMut.isPending}
                onPress={() => redeemMut.mutate()}
              />
            </View>

            {loadingCoupons ? (
              <ActivityIndicator size="large" color={DS.navy} />
            ) : (
              coupons.map((c) => (
                <View key={c.id} style={styles.listCard}>
                  <View style={styles.listHeader}>
                    <Text style={styles.listTitle}>{c.code}</Text>
                    <Text style={styles.couponPct}>{c.discountValue}{c.discountType === 'percentage' ? '%' : '₹'} OFF</Text>
                  </View>
                  <Text style={styles.listSub}>Used: {c.usedCount} / {c.maxRedemptions}</Text>
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() =>
                        updateCouponStatus(c.id, c.isActive ? 'paused' : 'active').then(() =>
                          queryClient.invalidateQueries({ queryKey: ['coupons'] }),
                        )
                      }
                      style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>{c.isActive ? 'Pause' : 'Activate'}</Text>
                    </Pressable>
                    <Pressable onPress={() => setLinkCouponId(c.id)} style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>Link to QR</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      <Modal transparent visible={Boolean(linkCouponId)} animationType="slide" onRequestClose={() => setLinkCouponId(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.cardTitle}>Connect Coupon to Permanent QR</Text>
            {qrListQuery.isLoading ? <ActivityIndicator color={DS.navy} /> : (
              <ScrollView style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
                {(qrListQuery.data?.qrCodes || []).map((qr) => (
                  <Pressable
                    key={qr.id}
                    onPress={async () => {
                      await linkCouponToQr(linkCouponId!, qr.id);
                      setLinkCouponId(null);
                      Toast.show({ type: 'success', text1: 'Linked to QR', text2: qr.title });
                    }}
                    style={styles.qrPickRow}>
                    <Text style={styles.listTitle}>{qr.title}</Text>
                    <Text style={styles.listSub}>{qr.slug}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <AppButton label="Cancel" variant="secondary" onPress={() => setLinkCouponId(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  tabRow: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#DDE7ED' },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center' },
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
  smallBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: '#162D4A' },
  deleteBtn: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  deleteBtnText: { fontSize: 12, fontWeight: '600', color: '#DC2626' },
  emptyText: { textAlign: 'center', color: '#64748B', paddingVertical: 24, fontSize: 13 },
  couponHero: { backgroundColor: '#111827', borderRadius: 16, padding: 16, gap: 10 },
  couponHeroKicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  couponStatsRow: { flexDirection: 'row', gap: 8 },
  couponStatBox: { flex: 1, backgroundColor: '#1F2937', borderRadius: 10, padding: 10, alignItems: 'center' },
  couponStatVal: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  couponStatLbl: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  qrPickRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E5E7EB' },
});
