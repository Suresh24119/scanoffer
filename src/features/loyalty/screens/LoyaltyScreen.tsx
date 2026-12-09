import { useState } from 'react';
import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  createLoyaltyReward,
  earnLoyaltyPoints,
  enrollLoyaltyMember,
  getLoyaltyDashboard,
  getMemberPointTransactions,
  listLoyaltyMembers,
  listLoyaltyRewards,
  issueLoyaltyRewardAccess,
  redeemLoyaltyReward,
  upsertLoyaltyProgram,
} from '@/features/loyalty/services/loyaltyApi';
import type {
  LoyaltyMember,
  LoyaltyReward,
  LoyaltyTransactionItem,
} from '@/types/loyalty';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';

const TIER_MULTIPLIERS: Record<string, number> = {
  bronze: 1,
  silver: 1.25,
  gold: 1.5,
  platinum: 2,
};

export default function LoyaltyScreen() {
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'overview' | 'members' | 'rewards' | 'calculator'>('overview');
  const [modal, setModal] = useState<'enroll' | 'earn' | 'reward' | 'program' | null>(null);
  const [cardMember, setCardMember] = useState<LoyaltyMember | null>(null);
  const [rewardsLink, setRewardsLink] = useState('');
  const [sharingMemberId, setSharingMemberId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<LoyaltyMember | null>(null);
  const [redeemTarget, setRedeemTarget] = useState<LoyaltyReward | null>(null);
  const [historyMember, setHistoryMember] = useState<LoyaltyMember | null>(null);
  const [historyItems, setHistoryItems] = useState<LoyaltyTransactionItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const programValuesInitialized = useRef(false);

  const openMemberHistory = async (member: LoyaltyMember) => {
    setHistoryMember(member);
    setLoadingHistory(true);
    setHistoryError('');
    try {
      const res = await getMemberPointTransactions(member.id);
      setHistoryItems(res.data || []);
    } catch {
      setHistoryItems([]);
      setHistoryError('Could not load points history. Please try again.');
    } finally {
      setLoadingHistory(false);
    }
  };

  const createRewardsLink = async (member: LoyaltyMember) => {
    setSharingMemberId(member.id);
    setRewardsLink('');
    try {
      const response = await issueLoyaltyRewardAccess(member.id);
      const link = Linking.createURL('customer-rewards', {
        queryParams: { token: response.data.access_token },
      });
      setRewardsLink(link);
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Link could not be created',
        text2: error?.response?.data?.error || 'Please try again.',
      });
    } finally {
      setSharingMemberId(null);
    }
  };

  const shareRewardsLink = async () => {
    if (!rewardsLink) return;
    try {
      await Share.share({ title: 'Your ScanOffer rewards', message: rewardsLink });
    } catch {
      Toast.show({ type: 'error', text1: 'Could not open sharing options' });
    }
  };

  const copyRewardsLink = async () => {
    if (!rewardsLink) return;
    try {
      const copied = await Clipboard.setStringAsync(rewardsLink, { android: { isSensitive: true } });
      Toast.show(copied ? { type: 'success', text1: 'Rewards link copied' } : { type: 'error', text1: 'Could not copy the link' });
    } catch {
      Toast.show({ type: 'error', text1: 'Could not copy the link' });
    }
  };

  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [purchaseAmount, setPurchaseAmount] = useState('1500');
  const [orderRef, setOrderRef] = useState('');

  const [rewardName, setRewardName] = useState('');
  const [rewardPoints, setRewardPoints] = useState('500');
  const [rewardValue, setRewardValue] = useState('100');

  const [progName, setProgName] = useState('Shop Rewards');
  const [amountPerPoint, setAmountPerPoint] = useState('10');
  const [welcomeBonus, setWelcomeBonus] = useState('50');

  const [calcAmount, setCalcAmount] = useState('1500');
  const [calcTier, setCalcTier] = useState<'bronze' | 'silver' | 'gold' | 'platinum'>('silver');

  const dashQuery = useQuery({ queryKey: ['loyalty', 'dashboard'], queryFn: getLoyaltyDashboard });
  const membersQuery = useQuery({ queryKey: ['loyalty', 'members'], queryFn: listLoyaltyMembers });
  const rewardsQuery = useQuery({ queryKey: ['loyalty', 'rewards'], queryFn: listLoyaltyRewards });

  useEffect(() => {
    const program = dashQuery.data?.data?.program;
    if (!program || programValuesInitialized.current) return;
    programValuesInitialized.current = true;
    setProgName(program.name || 'Shop Rewards');
    setAmountPerPoint(String(program.purchase_amount_per_point ?? 10));
    setWelcomeBonus(String(program.welcome_bonus_points ?? 50));
  }, [dashQuery.data]);

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['loyalty'] });
  };

  const enrollMut = useMutation({
    mutationFn: () => enrollLoyaltyMember({ customer_phone: phone.trim(), customer_name: name.trim() || 'Customer' }),
    onSuccess: (res) => {
      setPhone('');
      setName('');
      setModal(null);
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Member Enrolled', text2: `Card ${res.data.membership_number}` });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Enroll Failed', text2: err?.response?.data?.error || 'Could not enroll.' }),
  });

  const earnMut = useMutation({
    mutationFn: () => earnLoyaltyPoints({
      membership_id: selectedMember!.id,
      purchase_amount: Number(purchaseAmount),
      order_reference: orderRef.trim() || undefined,
    }),
    onSuccess: (res) => {
      setOrderRef('');
      setModal(null);
      invalidateAll();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Toast.show({ type: 'success', text1: `+${res.data.earned_points} Points Added`, text2: `New balance: ${res.data.new_balance} pts` });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Failed', text2: err?.response?.data?.error || 'Could not credit points.' }),
  });

  const createRewardMut = useMutation({
    mutationFn: () => createLoyaltyReward({
      name: rewardName.trim(),
      reward_type: 'fixed_discount',
      reward_value: Number(rewardValue || 0),
      required_points: Number(rewardPoints || 500),
    }),
    onSuccess: () => {
      setRewardName('');
      setModal(null);
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Reward Created' });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Error', text2: err?.response?.data?.error || 'Could not create reward.' }),
  });

  const programMut = useMutation({
    mutationFn: () => upsertLoyaltyProgram({
      name: progName.trim() || 'Shop Rewards',
      purchase_amount_per_point: Number(amountPerPoint || 10),
      welcome_bonus_points: Number(welcomeBonus || 0),
    }),
    onSuccess: () => {
      setModal(null);
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Program Updated' });
    },
    onError: () => Toast.show({ type: 'error', text1: 'Could Not Save Program Rules', text2: 'Please try again.' }),
  });

  const redeemMut = useMutation({
    mutationFn: (membershipId: string) => redeemLoyaltyReward({
      membership_id: membershipId,
      reward_id: redeemTarget!.id,
      purchase_amount: Number(purchaseAmount || 0),
    }),
    onSuccess: (res) => {
      setRedeemTarget(null);
      invalidateAll();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Toast.show({ type: 'success', text1: 'Reward Redeemed', text2: `${res.data.points_deducted} pts used` });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Cannot Redeem', text2: err?.response?.data?.message || err?.response?.data?.error || 'Insufficient points.' }),
  });

  const dash = dashQuery.data?.data;
  const members = membersQuery.data?.data || [];
  const rewards = rewardsQuery.data?.data || [];
  const rate = dash?.program?.purchase_amount_per_point ?? null;
  const baseCalcPts = Math.floor(Number(calcAmount || 0) / Math.max(1, rate ?? 10));
  const totalCalcPts = Math.floor(baseCalcPts * (TIER_MULTIPLIERS[calcTier] || 1));
  const bonusCalcPts = Math.max(0, totalCalcPts - baseCalcPts);
  const pageBg = darkMode ? '#0B1220' : '#F7FEE7';

  return (
    <View style={[styles.page, { backgroundColor: pageBg }]}>
      <AppHeader
        title="Loyalty & Rewards"
        showBack
        rightAction={
          <Pressable disabled={dashQuery.isLoading || dashQuery.isError} accessibilityState={{ disabled: dashQuery.isLoading || dashQuery.isError }} onPress={() => setModal('program')} style={styles.headerChip}>
            <Text style={styles.headerChipText}>Rules</Text>
          </Pressable>
        }
      />

      <ScrollView
        refreshControl={<RefreshControl refreshing={dashQuery.isRefetching} onRefresh={invalidateAll} tintColor="#111827" />}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(32, insets.bottom + 24) }]}>
        <View style={styles.heroCard}>
          <Text style={styles.kicker}>LOYALTY PROGRAM · {dash?.program?.name || 'CUSTOMER REWARDS'}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.stats?.loyalty_members ?? 0 : '—'}</Text><Text style={styles.statLabel}>Members</Text></View>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.stats?.points_issued ?? 0 : '—'}</Text><Text style={styles.statLabel}>Pts Issued</Text></View>
            <View style={styles.statBox}><Text style={styles.statVal}>{dashQuery.data ? dash?.stats?.rewards_redeemed ?? 0 : '—'}</Text><Text style={styles.statLabel}>Redeemed</Text></View>
          </View>
          <Text style={styles.heroSub}>Earn rate: {rate === null ? '—' : `₹${rate}`} = 1 Point · Welcome Bonus: {dash?.program?.welcome_bonus_points ?? '—'} pts</Text>
          <View style={styles.heroActions}>
            <Pressable onPress={() => setModal('enroll')} style={styles.limeBtn}><Text style={styles.limeBtnText}>+ Enroll Member</Text></Pressable>
            <Pressable onPress={() => setModal('reward')} style={styles.ghostBtn}><Text style={styles.ghostBtnText}>+ New Reward</Text></Pressable>
          </View>
        </View>

        {dashQuery.isError ? (
          <Pressable accessibilityRole="button" onPress={() => { void dashQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}>
            <Text style={[styles.muted, darkMode && styles.mutedDark]}>Could not load loyalty settings. Tap to retry.</Text>
          </Pressable>
        ) : null}

        <View style={styles.tabRow}>
          {(['overview', 'members', 'rewards', 'calculator'] as const).map((t) => {
            const active = tab === t;
            return (
              <Pressable key={t} onPress={() => setTab(t)} style={[styles.tabChip, active && styles.tabChipActive]}>
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.charAt(0).toUpperCase() + t.slice(1)}</Text>
              </Pressable>
            );
          })}
        </View>

        {dashQuery.isLoading && !dash ? (
          <ActivityIndicator size="large" color={darkMode ? '#BEF264' : '#111827'} />
        ) : tab === 'calculator' ? (
          <View style={[styles.card, darkMode && styles.cardDark]}>
            <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Loyalty Points Calculator</Text>
            <TextInput value={calcAmount} onChangeText={setCalcAmount} keyboardType="numeric" placeholder="Purchase Amount (₹)" style={[styles.input, darkMode && styles.inputDark]} />
            <View style={styles.tabRow}>
              {(['bronze', 'silver', 'gold', 'platinum'] as const).map((tier) => (
                <Pressable key={tier} onPress={() => setCalcTier(tier)} style={[styles.tabChip, calcTier === tier && styles.tabChipActive]}>
                  <Text style={[styles.tabText, calcTier === tier && styles.tabTextActive]}>{tier.toUpperCase()} ({TIER_MULTIPLIERS[tier]}×)</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.calcSummary}>
              <Text style={styles.calcLabel}>Base Points: {baseCalcPts} · Tier Bonus: +{bonusCalcPts}</Text>
              <Text style={styles.calcTotal}>{totalCalcPts} Points</Text>
            </View>
          </View>
        ) : tab === 'rewards' ? (
          <View style={{ gap: 12 }}>
            {rewardsQuery.isLoading ? <ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} /> : rewardsQuery.isError ? (
              <Pressable accessibilityRole="button" onPress={() => { void rewardsQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}><Text style={[styles.muted, darkMode && styles.mutedDark]}>Could not load rewards. Tap to retry.</Text></Pressable>
            ) : rewards.length === 0 ? (
              <View style={[styles.card, darkMode && styles.cardDark]}>
                <Text style={[styles.muted, darkMode && styles.mutedDark]}>No rewards created yet. Tap "+ New Reward" to add one.</Text>
              </View>
            ) : rewards.map((rw) => (
              <View key={rw.id} style={[styles.card, darkMode && styles.cardDark]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, darkMode && styles.textDark]}>{rw.name}</Text>
                    <Text style={[styles.muted, darkMode && styles.mutedDark]}>{rw.requiredPoints} Points · Value ₹{rw.rewardValue} · Redeemed {rw.redeemedCount}</Text>
                  </View>
                  <Pressable onPress={() => setRedeemTarget(rw)} style={styles.limeBtn}><Text style={styles.limeBtnText}>Redeem</Text></Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {tab === 'members' && membersQuery.isLoading ? (
              <ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} />
            ) : tab === 'members' && membersQuery.isError ? (
              <Pressable accessibilityRole="button" onPress={() => { void membersQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}><Text style={[styles.muted, darkMode && styles.mutedDark]}>Could not load loyalty members. Tap to retry.</Text></Pressable>
            ) : tab === 'overview' && dashQuery.isError && !dash ? (
              <Pressable accessibilityRole="button" onPress={() => { void dashQuery.refetch(); }} style={[styles.card, darkMode && styles.cardDark]}><Text style={[styles.muted, darkMode && styles.mutedDark]}>Could not load top members. Tap to retry.</Text></Pressable>
            ) : (tab === 'overview' ? (dash?.top_customers || []) : members).length === 0 ? (
              <View style={[styles.card, darkMode && styles.cardDark]}>
                <Text style={[styles.muted, darkMode && styles.mutedDark]}>No loyalty members yet. Enroll your first customer to start issuing points.</Text>
              </View>
            ) : (tab === 'overview' ? (dash?.top_customers || []) : members).map((m) => (
              <View key={m.id} style={[styles.card, darkMode && styles.cardDark]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, darkMode && styles.textDark]}>{m.customerName} · {m.membershipLevel.toUpperCase()}</Text>
                    <Text style={[styles.muted, darkMode && styles.mutedDark]}>{m.membershipNumber} · {m.customerPhone}</Text>
                  </View>
                  <Text style={styles.pointsBadge}>{m.availablePoints} pts</Text>
                </View>
                <View style={styles.heroActions}>
                  <Pressable onPress={() => { setSelectedMember(m); setModal('earn'); }} style={styles.outlineBtn}><Text style={[styles.outlineText, darkMode && styles.textDark]}>+ Add Points</Text></Pressable>
                  <Pressable onPress={() => { setRewardsLink(''); setCardMember(m); }} style={styles.outlineBtn}><Text style={[styles.outlineText, darkMode && styles.textDark]}>Loyalty Card</Text></Pressable>
                  <Pressable onPress={() => { void openMemberHistory(m); }} style={styles.outlineBtn}><Text style={[styles.outlineText, darkMode && styles.textDark]}>History</Text></Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal transparent visible={modal !== null} animationType="slide" onRequestClose={() => setModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <View style={styles.modalHandle} />
            {modal === 'enroll' ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Enroll Loyalty Customer</Text>
                <TextInput value={name} onChangeText={setName} placeholder="Customer Name" style={styles.input} />
                <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Mobile Number *" style={styles.input} />
                <AppButton disabled={enrollMut.isPending} label={enrollMut.isPending ? 'Enrolling…' : 'Enroll Member'} onPress={() => enrollMut.mutate()} />
              </>
            ) : modal === 'earn' ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Add Points for {selectedMember?.customerName}</Text>
                <TextInput value={purchaseAmount} onChangeText={setPurchaseAmount} keyboardType="numeric" placeholder="Purchase Amount (₹)" style={styles.input} />
                <TextInput value={orderRef} onChangeText={setOrderRef} placeholder="Order Reference (optional)" style={styles.input} />
                <AppButton disabled={earnMut.isPending} label={earnMut.isPending ? 'Crediting…' : 'Credit Points'} onPress={() => earnMut.mutate()} />
              </>
            ) : modal === 'reward' ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Create Reward</Text>
                <TextInput value={rewardName} onChangeText={setRewardName} placeholder="Reward Name (e.g. ₹100 OFF)" style={styles.input} />
                <TextInput value={rewardPoints} onChangeText={setRewardPoints} keyboardType="numeric" placeholder="Required Points" style={styles.input} />
                <TextInput value={rewardValue} onChangeText={setRewardValue} keyboardType="numeric" placeholder="Discount Value (₹)" style={styles.input} />
                <AppButton disabled={createRewardMut.isPending} label={createRewardMut.isPending ? 'Creating…' : 'Create Reward'} onPress={() => createRewardMut.mutate()} />
              </>
            ) : modal === 'program' ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Loyalty Program Rules</Text>
                <TextInput value={progName} onChangeText={setProgName} placeholder="Program Name" style={styles.input} />
                <TextInput value={amountPerPoint} onChangeText={setAmountPerPoint} keyboardType="numeric" placeholder="₹ per 1 Point (e.g. 10)" style={styles.input} />
                <TextInput value={welcomeBonus} onChangeText={setWelcomeBonus} keyboardType="numeric" placeholder="Welcome Bonus Points" style={styles.input} />
                <AppButton disabled={programMut.isPending} label="Save Program Rules" onPress={() => programMut.mutate()} />
              </>
            ) : null}
            <Pressable onPress={() => setModal(null)} style={styles.cancelLink}><Text style={styles.muted}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(cardMember)} animationType="fade" onRequestClose={() => setCardMember(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.loyaltyCardSheet}>
            <Text style={styles.kicker}>DIGITAL LOYALTY CARD</Text>
            <Text style={styles.heroTitle}>{cardMember?.customerName}</Text>
            <Text style={styles.heroSub}>{cardMember?.membershipNumber} · {cardMember?.membershipLevel.toUpperCase()} MEMBER</Text>
            <Text style={styles.cardPointsHero}>{cardMember?.availablePoints ?? 0} Points</Text>
            <Text style={styles.heroSub}>Lifetime Qualifying: {cardMember?.lifetimeQualifyingPoints ?? 0} pts</Text>
            {!rewardsLink ? (
              <AppButton
                disabled={!cardMember || sharingMemberId === cardMember.id}
                label={sharingMemberId === cardMember?.id ? 'Creating link…' : 'Create customer rewards link'}
                onPress={() => { if (cardMember) void createRewardsLink(cardMember); }}
              />
            ) : (
              <View style={styles.shareLinkBox}>
                <Text style={styles.shareLinkHint}>Share this private link with the customer. It expires in 180 days; creating another link will replace it.</Text>
                <Text selectable style={styles.shareLinkText}>{rewardsLink}</Text>
                <AppButton label="Share rewards link" onPress={() => void shareRewardsLink()} />
                <Pressable accessibilityRole="button" onPress={() => void copyRewardsLink()} style={styles.copyLinkButton}>
                  <Text style={styles.copyLinkText}>Copy link</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={sharingMemberId === cardMember?.id}
                  onPress={() => { if (cardMember) void createRewardsLink(cardMember); }}
                  style={styles.rotateLinkButton}>
                  <Text style={styles.rotateLinkText}>{sharingMemberId === cardMember?.id ? 'Creating…' : 'Create a new link'}</Text>
                </Pressable>
              </View>
            )}
            <AppButton label="Close Card" onPress={() => setCardMember(null)} />
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(redeemTarget)} animationType="slide" onRequestClose={() => setRedeemTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Redeem {redeemTarget?.name}</Text>
            <Text style={styles.muted}>Select a member ({redeemTarget?.requiredPoints} pts required):</Text>
            <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ gap: 8 }}>
              {members.map((m) => (
                <Pressable key={m.id} disabled={redeemMut.isPending} onPress={() => redeemMut.mutate(m.id)} style={styles.memberPick}>
                  <Text style={styles.cardTitle}>{m.customerName} ({m.availablePoints} pts)</Text>
                  <Text style={styles.pointsBadge}>Redeem</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => setRedeemTarget(null)} style={styles.cancelLink}><Text style={styles.muted}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(historyMember)} animationType="slide" onRequestClose={() => setHistoryMember(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark, { maxHeight: '75%' }]}>
            <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>{historyMember?.customerName} · Points History</Text>
            {loadingHistory ? <ActivityIndicator color="#111827" /> : historyError ? (
              <View style={{ gap: 10 }}>
                <Text style={styles.muted}>{historyError}</Text>
                <AppButton label="Try again" variant="secondary" onPress={() => { if (historyMember) void openMemberHistory(historyMember); }} />
              </View>
            ) : historyItems.length === 0 ? (
              <Text style={styles.muted}>No points transactions yet.</Text>
            ) : (
              <ScrollView contentContainerStyle={{ gap: 8 }}>
                {historyItems.map((tx) => (
                  <View key={tx.id} style={styles.memberPick}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{tx.description || tx.transactionType}</Text>
                      <Text style={styles.muted}>{new Date(tx.createdAt).toLocaleString()}</Text>
                    </View>
                    <Text style={[styles.pointsBadge, tx.pointsChange < 0 && { backgroundColor: '#FEE2E2', color: '#DC2626' }]}>
                      {tx.pointsChange > 0 ? `+${tx.pointsChange}` : tx.pointsChange} pts
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
            <AppButton label="Close" onPress={() => setHistoryMember(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' },
  headerChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#111827', justifyContent: 'center' },
  headerChipText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  heroCard: { backgroundColor: '#111827', borderRadius: 22, padding: 18, gap: 12 },
  kicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 22 },
  heroSub: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, backgroundColor: '#1F2937', borderRadius: 12, padding: 10, alignItems: 'center' },
  statVal: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  statLabel: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  heroActions: { flexDirection: 'row', gap: 10 },
  limeBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#BEF264', alignItems: 'center', justifyContent: 'center' },
  limeBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  ghostBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  ghostBtnText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabChip: { minHeight: 48, paddingHorizontal: 12, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center' },
  tabChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  tabText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  tabTextActive: { color: '#BEF264' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  cardDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 16 },
  cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  muted: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  textDark: { color: '#F9FAFB' },
  mutedDark: { color: '#CBD5E1' },
  pointsBadge: { backgroundColor: '#ECFCCB', color: '#365314', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 12 },
  outlineBtn: { flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  outlineText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF', paddingHorizontal: 14, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  inputDark: { backgroundColor: '#111827', borderColor: '#475569', color: '#F9FAFB' },
  calcSummary: { backgroundColor: '#111827', borderRadius: 14, padding: 16, gap: 4, alignItems: 'center' },
  calcLabel: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  calcTotal: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 26 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 },
  modalHandle: { width: 42, height: 4, borderRadius: 99, backgroundColor: '#CBD5E1', alignSelf: 'center' },
  cancelLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  loyaltyCardSheet: { margin: 20, backgroundColor: '#111827', borderRadius: 24, padding: 24, gap: 10, alignItems: 'center' },
  cardPointsHero: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 34, marginVertical: 8 },
  shareLinkBox: { width: '100%', gap: 8, marginTop: 4 },
  shareLinkHint: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  shareLinkText: { color: '#E5E7EB', backgroundColor: '#1F2937', padding: 10, borderRadius: 10, fontSize: 11 },
  copyLinkButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#BEF264' },
  copyLinkText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  rotateLinkButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  rotateLinkText: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  memberPick: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E5E7EB' },
});
