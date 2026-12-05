import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { HomeWelcomeBanner } from '@/features/home/components/HomeWelcomeBanner';
import { MetricCard } from '@/features/home/components/MetricCard';
import { RecentQrList } from '@/features/home/components/RecentQrList';
import { WeeklyActivityChart, type WeeklyBarItem } from '@/features/home/components/WeeklyActivityChart';
import { useDashboard } from '@/features/home/hooks/useDashboard';
import { toggleDashboardTask } from '@/services/api/dashboard';
import { clearSessionToken, readSessionToken } from '@/services/auth/session';
import { registerForPushNotificationsAsync } from '@/services/notifications/pushSetup';
import { checkQrEligibility, SubscriptionEligibility } from '@/services/api/subscription';
import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { AppButton } from '@/shared/components/app-button';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function HomeScreen() {
  const [selectedDay, setSelectedDay] = useState(6);
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    readSessionToken().then((token) => {
      if (!token) {
        router.replace('/login');
      } else {
        setHasToken(true);
        void registerForPushNotificationsAsync();
      }
    });
  }, []);

  const {
    data: dashboardData,
    isLoading: loading,
    isRefetching: refreshing,
    error,
    refetch,
  } = useDashboard({ enabled: hasToken === true });

  const errorMsg = error ? extractErrorMessage(error, 'Could not refresh dashboard. Pull down or tap retry.') : '';

  const handleSignOut = async () => {
    await clearSessionToken();
    router.replace('/login');
  };

  const handleCreateQrPress = async () => {
    if (checkingLimit) return;
    try {
      setCheckingLimit(true);
      const res = await checkQrEligibility();
      if (res?.data && !res.data.allowed) {
        setLimitData(res.data);
        setShowUpgradeModal(true);
        return;
      }
      router.push('/create-qr');
    } catch {
      router.push('/create-qr');
    } finally {
      setCheckingLimit(false);
    }
  };

  if (loading && !dashboardData) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={QrColors.green} />
        <Text style={styles.loadingText}>Loading dashboard from server...</Text>
      </View>
    );
  }

  const businessName = dashboardData?.business?.name || 'My Business';
  const userName = dashboardData?.user?.fullName || 'Merchant';
  const planLabel = (dashboardData?.plan || 'free').toUpperCase();
  const metrics = dashboardData?.metrics || {
    totalScans: 0,
    activeQrCodes: 0,
    activeOffers: 0,
    activeShops: 1,
  };

  const weeklyScans: WeeklyBarItem[] = dashboardData?.weeklyScans?.length
    ? dashboardData.weeklyScans.map((item) => ({
        day: item.day,
        scans: String(item.scans),
        height: Math.max(14, Math.min(100, item.scans > 0 ? (item.scans / 20) * 100 : 16)),
      }))
    : [
        { day: 'Mon', scans: '0', height: 16 },
        { day: 'Tue', scans: '0', height: 16 },
        { day: 'Wed', scans: '0', height: 16 },
        { day: 'Thu', scans: '0', height: 16 },
        { day: 'Fri', scans: '0', height: 16 },
        { day: 'Sat', scans: '0', height: 16 },
        { day: 'Sun', scans: '0', height: 16 },
      ];

  const recentCodes = dashboardData?.recentQrCodes || [];
  const sub = dashboardData?.subscription;
  const qrUsed = sub?.qr_used ?? metrics.activeQrCodes;
  const qrLimit = sub?.qr_limit ?? 1;
  const qrRemaining = sub?.qr_remaining ?? Math.max(0, qrLimit - qrUsed);
  const usagePct = qrLimit > 0 ? Math.min(100, Math.round((qrUsed / qrLimit) * 100)) : 0;
  const unreadNotifs = dashboardData?.unreadNotifications ?? 0;
  const currentOffer = dashboardData?.currentOffer;
  const tasks = dashboardData?.tasks || [];
  const doneTasksCount = tasks.filter((t) => t.isDone).length;
  const recentActivity = dashboardData?.recentActivity || [];
  const insights = dashboardData?.insights || [];

  const handleToggleTask = async (taskId: string, currentDone: boolean) => {
    try {
      await toggleDashboardTask(taskId, !currentDone);
      void refetch();
    } catch {
      // ignore transient error
    }
  };

  return (
    <View style={styles.page}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refetch(); }} tintColor={QrColors.green} />}
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 8, 16), paddingBottom: 122 + insets.bottom },
        ]}>
        <View style={styles.header}>
          <View style={styles.headerBrand}>
            <View style={styles.headerLogo}>
              <ScanOfferLogo size={27} />
            </View>
            <Text style={styles.headerTitle}>Home</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              onPress={() => router.push('/notifications')}
              style={styles.scanHeaderBtn}>
              <SymbolView
                name={({ ios: 'bell.fill', android: 'notifications', web: 'notifications' } as any)}
                size={19}
                tintColor="#162D4A"
              />
              {unreadNotifs > 0 ? (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadNotifs > 9 ? '9+' : unreadNotifs}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan QR code"
              onPress={() => router.push('/scanner')}
              style={styles.scanHeaderBtn}>
              <SymbolView
                name={({ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' } as any)}
                size={19}
                tintColor="#162D4A"
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              onPress={handleSignOut}
              style={styles.signOutBtn}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              onPress={() => router.push('/profile')}
              style={styles.profileCircle}>
              <Text style={styles.profileInitial}>{(userName[0] || 'S').toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>

        <HomeWelcomeBanner
          businessName={businessName}
          userName={userName}
          planLabel={planLabel}
        />

        {errorMsg ? (
          <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{errorMsg}</Text>
          </Pressable>
        ) : null}

        <View style={styles.metricsGrid}>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(40).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="qrcode" androidSymbol="qr_code_2" value={metrics.totalScans} label="Total QR Scans" badge="Live" badgeTone="mint" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="qrcode.viewfinder" androidSymbol="qr_code_scanner" value={metrics.activeQrCodes} label="Active QR Codes" badge="Live" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(120).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="tag" androidSymbol="sell" value={metrics.activeOffers} label="Active Offers" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(160).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="storefront" androidSymbol="storefront" value={metrics.activeShops} label="Active Shops" />
          </Animated.View>
        </View>

        <View style={styles.actionRow}>
          <AppButton
            label={checkingLimit ? 'Checking...' : '+ Create QR'}
            disabled={checkingLimit}
            onPress={handleCreateQrPress}
            containerStyle={styles.halfBtn}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan QR code"
            onPress={() => router.push('/scanner')}
            style={({ pressed }) => [styles.scanActionBtn, pressed && styles.pressed]}>
            <SymbolView
              name={({ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' } as any)}
              size={18}
              tintColor="#162D4A"
            />
            <Text style={styles.scanActionBtnText}>Scan QR</Text>
          </Pressable>
        </View>

        {qrUsed === 0 ? (
          <View style={styles.subCard}>
            <Text style={styles.subKicker}>GET STARTED</Text>
            <Text style={styles.subPlanName}>Create Your First QR</Text>
            <Text style={styles.subUsageText}>
              One permanent Dynamic QR. Update offers, menus, or links anytime without reprinting.
            </Text>
            <AppButton
              label="Create Free QR →"
              onPress={() => { void handleCreateQrPress(); }}
            />
          </View>
        ) : null}

        <View style={styles.subCard}>
          <View style={styles.subTopRow}>
            <View>
              <Text style={styles.subKicker}>YOUR SUBSCRIPTION</Text>
              <Text style={styles.subPlanName}>{sub?.plan_name || planLabel} Plan</Text>
            </View>
            <Pressable
              onPress={() => router.push(qrRemaining === 0 ? '/plans' : '/manage-subscription')}
              style={styles.subActionBtn}>
              <Text style={styles.subActionText}>
                {qrRemaining === 0 ? 'Upgrade' : 'Manage'}
              </Text>
            </Pressable>
          </View>
          <View style={styles.subUsageRow}>
            <Text style={styles.subUsageText}>QR Code Usage: {qrUsed} / {qrLimit}</Text>
            <Text style={styles.subRemText}>{qrRemaining} remaining</Text>
          </View>
          <View style={styles.subTrack}>
            <View style={[styles.subFill, { width: `${usagePct}%` }]} />
          </View>
        </View>

        <View style={styles.quickGrid}>
          <Pressable
            onPress={() => router.push('/offers')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🏷️</Text>
            <Text style={styles.quickLabel}>New Offer</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/products')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🛍️</Text>
            <Text style={styles.quickLabel}>Products</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/loyalty')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🎁</Text>
            <Text style={styles.quickLabel}>Rewards</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/plans')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>⭐</Text>
            <Text style={styles.quickLabel}>Plans</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/customers')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>👥</Text>
            <Text style={styles.quickLabel}>Customers</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/analytics')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>📊</Text>
            <Text style={styles.quickLabel}>Reports</Text>
          </Pressable>
        </View>

        <View style={styles.offerBannerCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.offerKicker}>TODAY&apos;S SPECIAL OFFER</Text>
            <Text style={styles.offerHeadline}>
              {currentOffer
                ? `${currentOffer.title} (${currentOffer.discountValue}%)`
                : 'No active offer yet — create one!'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/offers')}
            style={styles.changeOfferBtn}>
            <Text style={styles.changeOfferText}>
              {currentOffer ? 'Change Offer' : '+ Add Offer'}
            </Text>
          </Pressable>
        </View>

        <WeeklyActivityChart
          items={weeklyScans}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
        />

        <RecentQrList items={recentCodes} />

        {recentCodes.length === 0 ? (
          <View style={styles.onboardingCard}>
            <Text style={styles.onboardingTitle}>Create Your First QR</Text>
            <Text style={styles.onboardingSub}>
              One permanent QR code. Print once and update offers, menus, or links anytime.
            </Text>
            <AppButton
              label="Create Free QR →"
              onPress={handleCreateQrPress}
              containerStyle={{ marginTop: 4 }}
            />
          </View>
        ) : null}

        {tasks.length > 0 ? (
          <View style={styles.sectionBox}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionBoxTitle}>Today&apos;s Business Checklist</Text>
              <Text style={styles.sectionBadge}>
                {doneTasksCount}/{tasks.length}
              </Text>
            </View>
            {tasks.map((task) => (
              <Pressable
                key={task.id}
                onPress={() => void handleToggleTask(task.id, task.isDone)}
                style={styles.taskRow}>
                <View style={[styles.taskCheck, task.isDone && styles.taskCheckDone]}>
                  <Text style={styles.taskCheckText}>{task.isDone ? '✓' : ''}</Text>
                </View>
                <Text style={[styles.taskTitle, task.isDone && styles.taskTitleDone]}>
                  {task.title}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {insights.length > 0 ? (
          <View style={styles.sectionBox}>
            <Text style={styles.sectionBoxTitle}>Smart Business Insights</Text>
            {insights.map((ins, i) => (
              <View key={i} style={styles.insightItem}>
                <Text style={styles.insightTitle}>{ins.title}</Text>
                <Text style={styles.insightDesc}>{ins.description}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {recentActivity.length > 0 ? (
          <View style={styles.sectionBox}>
            <Text style={styles.sectionBoxTitle}>Recent Activity</Text>
            {recentActivity.map((act) => (
              <View key={act.id} style={styles.activityRow}>
                <Text style={styles.activityTitle}>QR Scan • {act.title}</Text>
                <Text style={styles.activityTime}>
                  {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <MerchantBottomBar activeTab="home" />

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || planLabel}
        qrUsed={limitData?.qr_used ?? metrics.activeQrCodes}
        qrLimit={limitData?.qr_limit ?? 1}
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
  page: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  // DS §2.2 screen container: padH 12, gap 5 between sections
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 12, gap: 5 },
  header: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // DS §6 logo box: radius 8
  headerLogo: { width: 36, height: 36, borderRadius: 6, backgroundColor: '#FFF4EB', alignItems: 'center', justifyContent: 'center' },
  // DS §8.1 header title 16-18px 700
  headerTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  signOutBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#DDE7ED',
  },
  signOutText: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  profileCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#162D4A', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700' },
  // DS §1.4 Error soft bg
  errorBanner: { backgroundColor: '#FEF2F2', borderRadius: 8, borderWidth: 1, borderColor: '#FCA5A5', padding: 10 },
  errorBannerText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, textAlign: 'center' },
  // DS §2.3 grid gap 5
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  metricSlot: { width: '48%', flexGrow: 1, minWidth: 140 },
  createButton: { minHeight: 44, borderRadius: 8 },
  scanHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  halfBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
  },
  scanActionBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#DDE7ED',
  },
  scanActionBtnText: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E87722',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  subCard: {
    backgroundColor: '#162D4A',
    borderRadius: 8,
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  subTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subKicker: {
    color: '#CBD5E1',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  subPlanName: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  subActionBtn: {
    backgroundColor: '#BEF264',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  subActionText: {
    color: '#111827',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  subUsageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subUsageText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  subRemText: {
    color: '#BEF264',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11.5,
  },
  subTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  subFill: {
    height: '100%',
    backgroundColor: '#BEF264',
    borderRadius: 3,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  quickItem: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
  },
  quickEmoji: { fontSize: 18 },
  quickLabel: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
  },
  offerBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF4EB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F38C38',
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  offerKicker: {
    color: '#D16413',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  offerHeadline: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
  },
  changeOfferBtn: {
    backgroundColor: '#162D4A',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
  },
  changeOfferText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11.5,
  },
  onboardingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 14,
    gap: 6,
    marginTop: 4,
  },
  onboardingTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  onboardingSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  sectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    padding: 12,
    gap: 8,
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionBoxTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13.5,
    fontWeight: '700',
  },
  sectionBadge: {
    color: '#047857',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  taskCheck: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCheckDone: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  taskCheckText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  taskTitle: {
    color: '#334155',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12.5,
  },
  taskTitleDone: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  insightItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    padding: 10,
    gap: 2,
  },
  insightTitle: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12.5,
  },
  insightDesc: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11.5,
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  activityTitle: {
    color: '#334155',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  activityTime: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
  },
});
