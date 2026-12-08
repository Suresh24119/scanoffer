import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';

import { claimCustomerCoupon, getCustomerRewards, issueCustomerCouponToken, issueCustomerRewardToken } from '@/features/customer/services/customerRewardsApi';
import type { CustomerCoupon, CustomerReward } from '@/types/customerRewards';
import { AppHeader } from '@/shared/components/app-header';
import { useLocalSearchParams } from '@/shared/utils/navigation';

export default function CustomerRewardsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const linkedToken = Array.isArray(params.token) ? params.token[0] : params.token || '';
  const [accessToken, setAccessToken] = useState(linkedToken);
  const [tokenInput, setTokenInput] = useState('');
  const [claimingCouponId, setClaimingCouponId] = useState<string | null>(null);
  const [issuingClaimId, setIssuingClaimId] = useState<string | null>(null);
  const [claimTokens, setClaimTokens] = useState<Record<string, string>>({});
  const [issuingRewardId, setIssuingRewardId] = useState<string | null>(null);
  const [rewardTokens, setRewardTokens] = useState<Record<string, { format: string; expiresAt: string }>>({});
  const issuingRewardRef = useRef(false);

  useEffect(() => {
    if (linkedToken) setAccessToken(linkedToken);
  }, [linkedToken]);

  const walletQuery = useQuery({
    queryKey: ['customer-rewards-wallet', accessToken],
    queryFn: () => getCustomerRewards(accessToken),
    enabled: Boolean(accessToken),
    retry: 1,
    staleTime: 0,
    gcTime: 0,
  });

  const wallet = walletQuery.data?.data;
  const lookupByToken = () => {
    const value = tokenInput.trim();
    if (!value) return;
    const queryToken = value.match(/[?&]token=([^&#]+)/)?.[1];
    let token = queryToken || value;
    try {
      token = decodeURIComponent(token);
    } catch {
      // Keep the entered value so the API can return the same safe unavailable state.
    }
    setAccessToken(token);
  };
  const errorStatus = (walletQuery.error as { response?: { status?: number } } | null)?.response?.status;
  const saveCoupon = async (coupon: CustomerCoupon) => {
    setClaimingCouponId(coupon.id);
    try {
      await claimCustomerCoupon(accessToken, coupon.id);
      await walletQuery.refetch();
    } catch (error: any) {
      Alert.alert('Coupon not saved', error?.response?.data?.error || 'Please try again.');
    } finally {
      setClaimingCouponId(null);
    }
  };
  const showCouponQr = async (claimId: string) => {
    setIssuingClaimId(claimId);
    try {
      const response = await issueCustomerCouponToken(accessToken, claimId);
      setClaimTokens((previous) => ({ ...previous, [claimId]: response.data.format }));
    } catch (error: any) {
      Alert.alert('Coupon QR unavailable', error?.response?.data?.error || 'Please try again.');
    } finally {
      setIssuingClaimId(null);
    }
  };

  const showRewardQr = async (reward: CustomerReward) => {
    if (issuingRewardRef.current) return;
    issuingRewardRef.current = true;
    setIssuingRewardId(reward.id);
    try {
      const response = await issueCustomerRewardToken(accessToken, reward.id);
      setRewardTokens((previous) => ({
        ...previous,
        [reward.id]: { format: response.data.format, expiresAt: response.data.expiresAt },
      }));
    } catch (error: any) {
      Alert.alert('Reward QR unavailable', error?.response?.data?.error || 'Please try again.');
    } finally {
      issuingRewardRef.current = false;
      setIssuingRewardId(null);
    }
  };

  return (
    <View style={styles.page}>
      <AppHeader title="Your rewards" rightAction={null} />
      {!accessToken ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(24, insets.bottom + 20) }]}>
          <View style={styles.introCard}>
            <Text style={styles.eyebrow}>SCANOFFER LOYALTY</Text>
            <Text accessibilityRole="header" style={styles.title}>Your points and rewards, together.</Text>
            <Text style={styles.body}>Open the private rewards link shared by the shop, or paste the link or access code below.</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Open your rewards card</Text>
            <TextInput
              accessibilityLabel="Rewards link or access code"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setTokenInput}
              onSubmitEditing={lookupByToken}
              placeholder="Paste link or access code"
              returnKeyType="go"
              style={styles.input}
              value={tokenInput}
            />
            <Pressable accessibilityRole="button" onPress={lookupByToken} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
              <Text style={styles.primaryButtonText}>View rewards</Text>
            </Pressable>
          </View>
          <Text style={styles.privacyNote}>Your private link gives access to this loyalty card. Keep it for yourself.</Text>
        </ScrollView>
      ) : walletQuery.isLoading ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.loadingCard}><ActivityIndicator size="large" color="#365314" /><Text style={styles.body}>Loading your rewardsâ€¦</Text></View>
          <View style={styles.skeletonCard}><View style={styles.skeletonLine} /><View style={[styles.skeletonLine, styles.skeletonShort]} /><View style={styles.skeletonBlock} /></View>
        </ScrollView>
      ) : walletQuery.isError || !wallet ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.stateCard}>
            <Text style={styles.stateIcon}>!</Text>
            <Text accessibilityRole="header" style={styles.sectionTitle}>This rewards link is unavailable</Text>
            <Text style={styles.body}>
              {errorStatus === 404
                ? 'It may have expired or the shop may have replaced it. Ask the shop to share a fresh link.'
                : 'Check your internet connection and try again. Your rewards link is kept private.'}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => void walletQuery.refetch()} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
              <Text style={styles.secondaryButtonText}>Try again</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(28, insets.bottom + 22) }]}
          refreshControl={<RefreshControl refreshing={walletQuery.isRefetching} onRefresh={() => void walletQuery.refetch()} tintColor="#365314" />}>
          <View style={styles.walletHero}>
            <Text style={styles.eyebrow}>YOUR LOYALTY CARD</Text>
            <Text accessibilityRole="header" style={styles.title}>{wallet.businessName}</Text>
            <Text style={styles.heroSub}>{wallet.programName} Â· {wallet.membership.membershipLevel.toUpperCase()} MEMBER</Text>
            <Text style={styles.pointsValue}>{wallet.membership.availablePoints.toLocaleString('en-IN')}</Text>
            <Text style={styles.pointsLabel}>POINTS AVAILABLE</Text>
            <View style={styles.cardFooter}>
              <View><Text style={styles.cardFooterLabel}>MEMBER NUMBER</Text><Text selectable style={styles.cardFooterValue}>{wallet.membership.membershipNumber}</Text></View>
              <View style={styles.footerRight}><Text style={styles.cardFooterLabel}>LIFETIME EARNED</Text><Text style={styles.cardFooterValue}>{wallet.membership.lifetimeEarnedPoints.toLocaleString('en-IN')}</Text></View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Rewards you can use</Text>
            <Text style={styles.sectionCount}>{wallet.rewards.length}</Text>
          </View>
          {wallet.rewards.length === 0 ? (
            <View style={styles.card}><Text style={styles.body}>This shop has no active rewards right now. Check again later.</Text></View>
          ) : wallet.rewards.map((reward) => (
            <RewardCardWithClaim
              key={reward.id}
              reward={reward}
              balance={wallet.membership.availablePoints}
              qr={rewardTokens[reward.id]}
              isIssuing={issuingRewardId === reward.id}
              onIssue={() => void showRewardQr(reward)}
            />
          ))}
          <Text style={styles.privacyNote}>The shop scans your reward QR to apply it. Points are deducted only after the shop accepts the QR. It expires in 5 minutes.</Text>

          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Coupons for you</Text>
            <Text style={styles.sectionCount}>{wallet.availableCoupons.length}</Text>
          </View>
          {wallet.availableCoupons.length === 0 ? (
            <View style={styles.card}><Text style={styles.body}>There are no new coupons to save right now.</Text></View>
          ) : wallet.availableCoupons.map((coupon) => (
            <View key={coupon.id} style={styles.couponCard}>
              <View style={styles.couponTopRow}>
                <View style={styles.couponCopy}>
                  <Text style={styles.rewardName}>{coupon.name}</Text>
                  <Text style={styles.couponDiscount}>{formatCouponDiscount(coupon)}</Text>
                </View>
                <View style={styles.couponTicket}><Text style={styles.couponTicketMark}>%</Text></View>
              </View>
              {coupon.description ? <Text style={styles.body}>{coupon.description}</Text> : null}
              <Text style={styles.couponTerms}>
                {coupon.minimumPurchase > 0 ? `Minimum purchase â‚¹${coupon.minimumPurchase.toLocaleString('en-IN')}` : 'No minimum purchase'}
                {coupon.maximumDiscount > 0 ? ` Â· Max discount â‚¹${coupon.maximumDiscount.toLocaleString('en-IN')}` : ''}
                {coupon.expiresAt ? ` Â· Expires ${formatDate(coupon.expiresAt)}` : ''}
              </Text>
              {coupon.terms ? <Text style={styles.couponTerms}>{coupon.terms}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={claimingCouponId === coupon.id}
                onPress={() => void saveCoupon(coupon)}
                style={({ pressed }) => [styles.saveCouponButton, pressed && styles.pressed, claimingCouponId === coupon.id && styles.disabledButton]}>
                <Text style={styles.saveCouponText}>{claimingCouponId === coupon.id ? 'Savingâ€¦' : 'Save coupon'}</Text>
              </Pressable>
            </View>
          ))}

          {wallet.savedCoupons.length > 0 ? (
            <>
              <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.sectionTitle}>Your saved coupons</Text></View>
              {wallet.savedCoupons.map((coupon) => {
                const claimToken = claimTokens[coupon.claimId];
                const isClaimed = coupon.claimStatus === 'claimed';
                return (
                  <View key={coupon.claimId} style={styles.savedCouponCard}>
                    <View style={styles.couponTopRow}>
                      <View style={styles.couponCopy}>
                        <Text style={styles.rewardName}>{coupon.name}</Text>
                        <Text style={styles.couponDiscount}>{formatCouponDiscount(coupon)}</Text>
                      </View>
                      <View style={[styles.statusPill, !isClaimed && styles.statusPillMuted]}>
                        <Text style={[styles.statusPillText, !isClaimed && styles.statusPillTextMuted]}>{isClaimed ? 'SAVED' : coupon.claimStatus.toUpperCase()}</Text>
                      </View>
                    </View>
                    {coupon.description ? <Text style={styles.body}>{coupon.description}</Text> : null}
                    <Text style={styles.couponTerms}>
                      {coupon.minimumPurchase > 0 ? `Minimum purchase â‚¹${coupon.minimumPurchase.toLocaleString('en-IN')}` : 'No minimum purchase'}
                      {coupon.maximumDiscount > 0 ? ` Â· Max discount â‚¹${coupon.maximumDiscount.toLocaleString('en-IN')}` : ''}
                      {coupon.expiresAt ? ` Â· Expires ${formatDate(coupon.expiresAt)}` : ''}
                    </Text>
                    {coupon.terms ? <Text style={styles.couponTerms}>{coupon.terms}</Text> : null}
                    {isClaimed ? (
                      claimToken ? (
                        <View style={styles.qrClaimPanel}>
                          <QRCode value={claimToken} size={184} backgroundColor="#FFFFFF" color="#111827" />
                          <Text style={styles.qrClaimTitle}>Show this QR at checkout</Text>
                          <Text style={styles.qrClaimBody}>Only the latest QR works. Creating another replaces the previous one.</Text>
                          <Pressable accessibilityRole="button" disabled={issuingClaimId === coupon.claimId} onPress={() => void showCouponQr(coupon.claimId)} style={styles.refreshQrButton}>
                            <Text style={styles.refreshQrText}>{issuingClaimId === coupon.claimId ? 'Creatingâ€¦' : 'Create a fresh QR'}</Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable accessibilityRole="button" disabled={issuingClaimId === coupon.claimId} onPress={() => void showCouponQr(coupon.claimId)} style={({ pressed }) => [styles.saveCouponButton, pressed && styles.pressed]}>
                          <Text style={styles.saveCouponText}>{issuingClaimId === coupon.claimId ? 'Creating QRâ€¦' : 'Show redeem QR'}</Text>
                        </Pressable>
                      )
                    ) : null}
                  </View>
                );
              })}
            </>
          ) : null}
          <Text style={styles.privacyNote}>Coupon QR is single-use. Refresh it only when you need a new code; the previous code stops working.</Text>

          <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.sectionTitle}>Recent points activity</Text></View>
          {wallet.transactions.length === 0 ? (
            <View style={styles.card}><Text style={styles.body}>Your points activity will appear here.</Text></View>
          ) : wallet.transactions.slice(0, 8).map((item) => (
            <View key={item.id} style={styles.activityCard}>
              <View style={styles.activityCopy}>
                <Text style={styles.activityTitle}>{formatTransaction(item.transactionType)}</Text>
                <Text style={styles.activityDate}>{formatDate(item.createdAt)}</Text>
              </View>
              <Text style={[styles.activityPoints, item.pointsChange < 0 && styles.negativePoints]}>{item.pointsChange > 0 ? '+' : ''}{item.pointsChange} pts</Text>
            </View>
          ))}

          {wallet.redemptions.length > 0 ? (
            <>
              <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.sectionTitle}>Rewards used</Text></View>
              {wallet.redemptions.slice(0, 6).map((item) => (
                <View key={item.id} style={styles.activityCard}>
                  <View style={styles.activityCopy}>
                    <Text style={styles.activityTitle}>{item.rewardName}</Text>
                    <Text style={styles.activityDate}>{formatDate(item.createdAt)}</Text>
                  </View>
                  <Text style={styles.activityPoints}>âˆ’{item.pointsUsed} pts</Text>
                </View>
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function RewardCardWithClaim({
  reward,
  balance,
  qr,
  isIssuing,
  onIssue,
}: {
  reward: CustomerReward;
  balance: number;
  qr?: { format: string; expiresAt: string };
  isIssuing: boolean;
  onIssue: () => void;
}) {
  const canAfford = balance >= reward.requiredPoints;
  const value = reward.rewardType === 'percentage_discount'
    ? `${reward.rewardValue}% off`
    : `\u20B9${Number(reward.rewardValue).toLocaleString('en-IN')} off`;

  return (
    <View style={styles.rewardCard}>
      <View style={styles.rewardRow}>
        <View style={styles.rewardIcon}><Text style={styles.rewardIconText}>{'\u2605'}</Text></View>
        <View style={styles.rewardCopy}>
          <Text style={styles.rewardName}>{reward.name}</Text>
          <Text style={styles.body}>{value}{reward.minimumPurchase > 0 ? ` · Min. \u20B9${reward.minimumPurchase.toLocaleString('en-IN')}` : ''}</Text>
        </View>
        <View style={styles.pointsPill}><Text style={styles.pointsPillText}>{reward.requiredPoints.toLocaleString('en-IN')} pts</Text></View>
      </View>
      {!canAfford ? (
        <Text style={styles.pointsGap}>{(reward.requiredPoints - balance).toLocaleString('en-IN')} more points needed</Text>
      ) : qr ? (
        <View style={styles.rewardQrPanel}>
          <QRCode value={qr.format} size={176} backgroundColor="#FFFFFF" color="#111827" />
          <Text style={styles.qrClaimTitle}>Show this at checkout</Text>
          <Text style={styles.qrClaimBody}>Expires {formatDate(qr.expiresAt)}. Create a fresh QR if this one expires.</Text>
          <Pressable accessibilityRole="button" disabled={isIssuing} onPress={onIssue} style={styles.refreshQrButton}>
            <Text style={styles.refreshQrText}>{isIssuing ? 'Creating…' : 'Create a fresh QR'}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" disabled={isIssuing} onPress={onIssue} style={({ pressed }) => [styles.saveCouponButton, pressed && styles.pressed, isIssuing && styles.disabledButton]}>
          <Text style={styles.saveCouponText}>{isIssuing ? 'Creating reward QR…' : 'Redeem with points'}</Text>
        </Pressable>
      )}
    </View>
  );
}

function formatTransaction(type: string) {
  const labels: Record<string, string> = {
    welcome_bonus: 'Welcome bonus',
    earn: 'Points earned',
    redeem: 'Reward redeemed',
    reversal: 'Points reversed',
    adjustment: 'Points adjusted',
  };
  return labels[type] || 'Points activity';
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatCouponDiscount(coupon: CustomerCoupon) {
  return coupon.discountType === 'percentage'
    ? `${coupon.discountValue}% OFF`
    : `â‚¹${Number(coupon.discountValue).toLocaleString('en-IN')} OFF`;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F9FC' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, gap: 12 },
  introCard: { gap: 10, padding: 22, borderRadius: 22, backgroundColor: '#111827' },
  eyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1.2 },
  title: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 24, lineHeight: 32 },
  body: { color: '#596579', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 20 },
  card: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  sectionTitle: { flex: 1, color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  input: { minHeight: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF', color: '#111827', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#111827', paddingHorizontal: 16 },
  primaryButtonText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  secondaryButton: { minHeight: 48, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF' },
  secondaryButtonText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  privacyNote: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11, lineHeight: 17, textAlign: 'center', paddingHorizontal: 10 },
  loadingCard: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  skeletonCard: { gap: 12, padding: 18, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  skeletonLine: { height: 14, width: '65%', borderRadius: 7, backgroundColor: '#E9EEF4' },
  skeletonShort: { width: '38%' },
  skeletonBlock: { height: 56, borderRadius: 12, backgroundColor: '#F1F5F9' },
  stateCard: { alignItems: 'center', gap: 12, padding: 22, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  stateIcon: { width: 44, height: 44, lineHeight: 44, overflow: 'hidden', borderRadius: 22, backgroundColor: '#FEF3C7', color: '#92400E', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 22, textAlign: 'center' },
  walletHero: { gap: 8, padding: 22, borderRadius: 22, backgroundColor: '#111827' },
  heroSub: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  pointsValue: { marginTop: 12, color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 44, lineHeight: 52 },
  pointsLabel: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1.3 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#374151' },
  footerRight: { alignItems: 'flex-end' },
  cardFooterLabel: { color: '#9CA3AF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 9, letterSpacing: 0.8 },
  cardFooterValue: { marginTop: 4, color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  sectionCount: { minWidth: 28, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99, backgroundColor: '#EAF7EE', color: '#166534', textAlign: 'center', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  rewardCard: { gap: 12, padding: 14, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rewardIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#ECFCCB' },
  rewardIconText: { color: '#365314', fontSize: 20 },
  rewardCopy: { flex: 1, gap: 4 },
  rewardName: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  couponCard: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9E4C3' },
  savedCouponCard: { gap: 10, padding: 16, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  couponTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  couponCopy: { flex: 1, gap: 4 },
  couponDiscount: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 13 },
  couponTicket: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#ECFCCB' },
  couponTicketMark: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 19 },
  couponTerms: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10, lineHeight: 16 },
  saveCouponButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#111827', paddingHorizontal: 14 },
  saveCouponText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  disabledButton: { opacity: 0.65 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: '#ECFCCB' },
  statusPillMuted: { backgroundColor: '#F1F5F9' },
  statusPillText: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 9, letterSpacing: 0.8 },
  statusPillTextMuted: { color: '#64748B' },
  qrClaimPanel: { alignItems: 'center', gap: 10, padding: 16, borderRadius: 16, backgroundColor: '#F8FAFC' },
  rewardQrPanel: { alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: '#F8FAFC' },
  qrClaimTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  qrClaimBody: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10, lineHeight: 15, textAlign: 'center' },
  refreshQrButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  refreshQrText: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  pointsPill: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 99, backgroundColor: '#F1F5F9' },
  pointsPillText: { color: '#334155', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  pointsGap: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  activityCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7EF' },
  activityCopy: { flex: 1, gap: 4 },
  activityTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  activityDate: { color: '#718096', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  activityPoints: { color: '#166534', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 12 },
  negativePoints: { color: '#B91C1C' },
  pressed: { opacity: 0.75 },
});
