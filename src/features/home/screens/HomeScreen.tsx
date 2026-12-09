import { SymbolView } from 'expo-symbols';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedProgressBar } from '@/features/home/components/AnimatedProgressBar';
import { HomeWalkthroughOverlay, type HomeWalkthroughStep } from '@/features/home/components/HomeWalkthroughOverlay';
import { HomeWelcomeBanner } from '@/features/home/components/HomeWelcomeBanner';
import { MetricCard } from '@/features/home/components/MetricCard';
import { RecentQrList } from '@/features/home/components/RecentQrList';
import { WeeklyActivityChart, type WeeklyBarItem } from '@/features/home/components/WeeklyActivityChart';
import { useDashboard } from '@/features/home/hooks/useDashboard';
import { toggleDashboardTask } from '@/features/home/services/dashboardApi';
import { getHomeTutorialStatus, saveHomeTutorialStatus } from '@/features/home/services/homeTutorialApi';
import { getNotifications, markAllNotificationsRead } from '@/features/notifications/services/notificationsApi';
import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { checkQrEligibility } from '@/features/plans/services/subscriptionApi';
import { readSessionToken } from '@/services/auth/session';
import { registerForPushNotificationsAsync } from '@/services/notifications/pushSetup';
import { AppButton } from '@/shared/components/app-button';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { ScanOfferNotificationIcon } from '@/shared/components/scanoffer-notification-icon';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';
import type { NotificationItem } from '@/types/notifications';
import type { SubscriptionEligibility } from '@/types/subscription';

export default function HomeScreen() {
  const queryClient = useQueryClient();
  const [selectedDay, setSelectedDay] = useState(6);
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  const [actionError, setActionError] = useState('');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<NotificationItem[]>([]);
  const [showNotifPopup, setShowNotifPopup] = useState(false);
  const [notificationsChecked, setNotificationsChecked] = useState(false);
  const [tourVisible, setTourVisible] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [tourSaving, setTourSaving] = useState(false);
  const [tourError, setTourError] = useState('');
  const rootRef = useRef<ComponentRef<typeof View> | null>(null);
  const createQrTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const scanQrTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const metricsTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const profileTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const presentedTourKeyRef = useRef<string | null>(null);
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    readSessionToken().then((token) => {
      if (!token) {
        router.replace('/login');
      } else {
        setHasToken(true);
        void registerForPushNotificationsAsync();
        void getNotifications({ status: 'unread' })
          .then((res) => {
            const list = res?.notifications || [];
            setUnreadNotifications(list);
            if (list.length > 0) setShowNotifPopup(true);
          })
          .catch(() => {})
          .finally(() => setNotificationsChecked(true));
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

  const tutorialStatusQuery = useQuery({
    queryKey: ['home-tour-status', dashboardData?.user?.id],
    queryFn: getHomeTutorialStatus,
    enabled: Boolean(dashboardData?.user?.id),
  });
  const userId = dashboardData?.user?.id;
  const tourSteps = useMemo<HomeWalkthroughStep[]>(() => [
    {
      id: 'create-qr',
      title: 'Create your first QR',
      description: 'Build a dynamic QR for your offers, menu, or business links. You can update its content later.',
      target: createQrTargetRef,
    },
    {
      id: 'scan-qr',
      title: 'Scan a customer QR',
      description: 'Open the scanner to check customer codes and rewards in person.',
      target: scanQrTargetRef,
    },
    {
      id: 'dashboard-metrics',
      title: 'Track your activity',
      description: 'See QR scans, active codes, offers, and shops at a glance. Pull down to refresh these numbers.',
      target: metricsTargetRef,
    },
    {
      id: 'profile',
      title: 'Manage your account',
      description: 'Open Profile to update your business, restart this tour, or open All Screen Guides for detailed QR creation and history instructions.',
      target: profileTargetRef,
    },
  ], []);

  useEffect(() => {
    const status = tutorialStatusQuery.data?.data;
    if (!userId || !status || !notificationsChecked || showNotifPopup) return;

    const presentationKey = `${userId}:${status.version}:${status.updatedAt || 'first'}`;
    if (presentedTourKeyRef.current === presentationKey) return;
    presentedTourKeyRef.current = presentationKey;

    if (!status.completed) {
      setTourStepIndex(0);
      setTourError('');
      setTourVisible(true);
    }
  }, [notificationsChecked, showNotifPopup, tutorialStatusQuery.data, userId]);

  const persistTourStatus = async (status: 'completed' | 'skipped') => {
    if (tourSaving) return;
    setTourSaving(true);
    setTourError('');
    try {
      const savedStatus = await saveHomeTutorialStatus(status);
      if (userId) {
        queryClient.setQueryData(['home-tour-status', userId], savedStatus);
      }
      setTourVisible(false);
    } catch (error) {
      setTourError(extractErrorMessage(error, 'Could not save tutorial progress. Please retry.'));
    } finally {
      setTourSaving(false);
    }
  };

  const errorMsg = error ? extractErrorMessage(error, 'Could not refresh dashboard. Pull down or tap retry.') : '';

  const handleCreateQrPress = async () => {
    if (checkingLimit) return;
    setActionError('');
    try {
      setCheckingLimit(true);
      const res = await checkQrEligibility();
      if (!res?.data) {
        setActionError('Could not check QR availability. Please try again.');
        return;
      }
      if (res?.data && !res.data.allowed) {
        setLimitData(res.data);
        setShowUpgradeModal(true);
        return;
      }
      router.push('/create-qr');
    } catch (error) {
      if ((error as any)?.response?.status === 401) return;
      setActionError(extractErrorMessage(error, 'Could not check QR availability. Please try again.'));
    } finally {
      setCheckingLimit(false);
    }
  };

  if (hasToken !== true || (loading && !dashboardData)) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={QrColors.green} />
        <Text style={styles.loadingText}>
          {hasToken === true ? 'Loading dashboard from server...' : 'Checking your session...'}
        </Text>
      </View>
    );
  }

  if (error && !dashboardData) {
    return (
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={[styles.dashboardErrorState, { paddingBottom: 96 + insets.bottom }]}>
          <Text style={styles.dashboardErrorTitle}>Dashboard unavailable</Text>
          <Text style={styles.dashboardErrorText}>{errorMsg}</Text>
          <AppButton
            label={refreshing ? 'Retrying...' : 'Try again'}
            loading={refreshing}
            disabled={refreshing}
            onPress={() => { void refetch(); }}
            containerStyle={styles.dashboardRetryButton}
          />
        </View>
        <MerchantBottomBar activeTab="home" />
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
  const currentOfferDiscount = currentOffer
    ? currentOffer.discountType === 'fixed'
      ? `₹${currentOffer.discountValue} off`
      : `${currentOffer.discountValue}% off`
    : '';
  const tasks = dashboardData?.tasks || [];
  const doneTasksCount = tasks.filter((t) => t.isDone).length;
  const recentActivity = dashboardData?.recentActivity || [];
  const insights = dashboardData?.insights || [];

  const handleToggleTask = async (taskId: string, currentDone: boolean) => {
    setActionError('');
    try {
      await toggleDashboardTask(taskId, !currentDone);
      void refetch();
    } catch (error) {
      setActionError(extractErrorMessage(error, 'Could not update the checklist. Please try again.'));
    }
  };

  return (
    <View ref={rootRef} collapsable={false} style={styles.page}>
      <ScrollView
        accessibilityElementsHidden={tourVisible}
        importantForAccessibility={tourVisible ? 'no-hide-descendants' : 'auto'}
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
              style={({ pressed }) => [styles.scanHeaderBtn, pressed && styles.pressed]}
              onPress={() => router.push('/notifications')}>
              <ScanOfferNotificationIcon size={21} />
              {unreadNotifs > 0 ? (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadNotifs > 9 ? '9+' : unreadNotifs}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan QR code"
              style={({ pressed }) => [styles.scanHeaderBtn, pressed && styles.pressed]}
              onPress={() => router.push('/scanner')}>
              <SymbolView
                name={({ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' } as any)}
                size={19}
                tintColor="#162D4A"
              />
            </Pressable>
            <Pressable
              ref={profileTargetRef}
              collapsable={false}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              style={({ pressed }) => [styles.profileCircle, pressed && styles.pressed]}
              onPress={() => router.push('/profile')}>
              <Text style={styles.profileInitial}>{(userName[0] || 'S').toUpperCase()}</Text>
            </Pressable>
          </View>
        </View>

        <HomeWelcomeBanner
          businessName={businessName}
          userName={userName}
          planLabel={planLabel}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse all ScanOffer screen guides"
          onPress={() => router.push('/screen-guides')}
          style={({ pressed }) => [styles.guideShortcut, pressed && styles.pressed]}>
          <SymbolView
            name={({ ios: 'book.closed.fill', android: 'menu_book', web: 'menu_book' } as any)}
            size={18}
            tintColor="#1D4ED8"
          />
          <View style={styles.guideShortcutCopy}>
            <Text style={styles.guideShortcutTitle}>All Screen Guides</Text>
            <Text style={styles.guideShortcutSubtitle}>QR creation, management, history & more</Text>
          </View>
          <Text style={styles.guideShortcutArrow}>›</Text>
        </Pressable>

        {errorMsg ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Retry loading the dashboard" onPress={() => refetch()} style={({ pressed }) => [styles.errorBanner, pressed && styles.pressed]}>
            <Text style={styles.errorBannerText}>{errorMsg}</Text>
          </Pressable>
        ) : null}
        {tutorialStatusQuery.isError ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry loading the home tour status"
            disabled={tutorialStatusQuery.isFetching}
            onPress={() => { void tutorialStatusQuery.refetch(); }}
            style={({ pressed }) => [styles.errorBanner, pressed && styles.pressed]}>
            <Text style={styles.errorBannerText}>
              {tutorialStatusQuery.isFetching ? 'Loading your tour status…' : 'Could not load the home tour. Tap to retry.'}
            </Text>
          </Pressable>
        ) : null}

        <View ref={metricsTargetRef} collapsable={false} style={styles.metricsGrid}>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(40).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="qrcode" androidSymbol="qr_code_2" value={metrics.totalScans} label="Total QR Scans" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="qrcode.viewfinder" androidSymbol="qr_code_scanner" value={metrics.activeQrCodes} label="Active QR Codes" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(120).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="tag" androidSymbol="sell" value={metrics.activeOffers} label="Active Offers" />
          </Animated.View>
          <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(160).duration(240)} style={styles.metricSlot}>
            <MetricCard symbol="storefront" androidSymbol="storefront" value={metrics.activeShops} label="Active Shops" />
          </Animated.View>
        </View>

        <View style={styles.actionRow}>
          <View ref={createQrTargetRef} collapsable={false} style={styles.halfBtn}>
            <AppButton
              label={checkingLimit ? 'Checking...' : '+ Create QR'}
              disabled={checkingLimit}
              loading={checkingLimit}
              onPress={handleCreateQrPress}
              containerStyle={styles.halfBtn}
            />
          </View>
          <Pressable
            ref={scanQrTargetRef}
            collapsable={false}
            accessibilityRole="button"
            accessibilityLabel="Scan a QR code"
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

        {actionError ? (
          <Text accessibilityRole="alert" style={styles.actionError}>{actionError}</Text>
        ) : null}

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
              accessibilityRole="button"
              accessibilityLabel={qrRemaining === 0 ? 'Upgrade subscription' : 'Manage subscription'}
              onPress={() => router.push(qrRemaining === 0 ? '/plans' : '/manage-subscription')}
              style={({ pressed }) => [styles.subActionBtn, pressed && styles.pressed]}>
              <Text style={styles.subActionText}>
                {qrRemaining === 0 ? 'Upgrade' : 'Manage'}
              </Text>
            </Pressable>
          </View>
          <View style={styles.subUsageRow}>
            <Text style={styles.subUsageText}>QR Code Usage: {qrUsed} / {qrLimit}</Text>
            <Text style={styles.subRemText}>{qrRemaining} remaining</Text>
          </View>
          <AnimatedProgressBar
            progress={usagePct / 100}
            trackStyle={styles.subTrack}
            fillStyle={styles.subFill}
          />
        </View>

        <View style={styles.quickGrid}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create a new offer"
            onPress={() => router.push('/offers')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🏷️</Text>
            <Text style={styles.quickLabel}>New Offer</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage products"
            onPress={() => router.push('/products')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🛍️</Text>
            <Text style={styles.quickLabel}>Products</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage rewards"
            onPress={() => router.push('/loyalty')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🎁</Text>
            <Text style={styles.quickLabel}>Rewards</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage discount coupons"
            onPress={() => router.push('/coupons')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>🎟️</Text>
            <Text style={styles.quickLabel}>Coupons</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View customers"
            onPress={() => router.push('/customers')}
            style={({ pressed }) => [styles.quickItem, pressed && styles.pressed]}>
            <Text style={styles.quickEmoji}>👥</Text>
            <Text style={styles.quickLabel}>Customers</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View analytics reports"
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
                ? `${currentOffer.title} (${currentOfferDiscount})`
                : 'No active offer yet — create one!'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open offer management"
            onPress={() => router.push('/offers')}
            style={({ pressed }) => [styles.changeOfferBtn, pressed && styles.pressed]}>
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
                accessibilityRole="checkbox"
                accessibilityState={{ checked: task.isDone }}
                accessibilityLabel={task.title}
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

      <MerchantBottomBar activeTab="home" accessibilityHidden={tourVisible} />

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

      <Modal
        visible={showNotifPopup && unreadNotifications.length > 0}
        transparent
        animationType="fade"
        onRequestClose={() => setShowNotifPopup(false)}
      >
        <View style={styles.notifModalBackdrop}>
          <View style={styles.notifModalCard}>
            <View style={styles.notifModalHeader}>
              <Text style={styles.notifModalTitle}>
                Notifications ({unreadNotifications.length})
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close notifications popup"
                onPress={() => setShowNotifPopup(false)}
                style={styles.notifCloseBtn}
              >
                <Text style={styles.notifCloseText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 10 }}>
              {unreadNotifications.slice(0, 5).map((item) => (
                <View key={item.id} style={styles.notifItemCard}>
                  <Text style={styles.notifItemTitle}>{item.title}</Text>
                  <Text style={styles.notifItemBody}>{item.body}</Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.notifModalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setShowNotifPopup(false);
                  void markAllNotificationsRead().catch(() => {});
                  setUnreadNotifications([]);
                }}
                style={styles.notifSecondaryBtn}
              >
                <Text style={styles.notifSecondaryBtnText}>Mark All Read</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setShowNotifPopup(false);
                  router.push('/notifications');
                }}
                style={styles.notifPrimaryBtn}
              >
                <Text style={styles.notifPrimaryBtnText}>View All</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <HomeWalkthroughOverlay
        visible={tourVisible}
        rootRef={rootRef}
        steps={tourSteps}
        stepIndex={tourStepIndex}
        saving={tourSaving}
        errorMessage={tourError}
        reduceMotion={reduceMotion}
        onStepChange={(index) => {
          setTourError('');
          setTourStepIndex(index);
        }}
        onSkip={() => { void persistTourStatus('skipped'); }}
        onFinish={() => { void persistTourStatus('completed'); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  dashboardErrorState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  dashboardErrorTitle: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, textAlign: 'center' },
  dashboardErrorText: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14, lineHeight: 21, textAlign: 'center' },
  dashboardRetryButton: { width: '100%', maxWidth: 320, marginTop: 4 },
  actionError: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, gap: 8 },
  guideShortcut: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#DBEAFE' },
  guideShortcutCopy: { flex: 1, gap: 2 },
  guideShortcutTitle: { color: '#1E3A5F', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  guideShortcutSubtitle: { color: '#52667D', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10 },
  guideShortcutArrow: { color: '#1D4ED8', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 22 },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // DS §6 logo box: radius 8
  headerLogo: { width: 36, height: 36, borderRadius: 6, backgroundColor: '#FFF4EB', alignItems: 'center', justifyContent: 'center' },
  // DS §8.1 header title 16-18px 700
  headerTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#162D4A', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15, fontWeight: '700' },
  // DS §1.4 Error soft bg
  errorBanner: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FEF2F2', borderRadius: 8, borderWidth: 1, borderColor: '#FCA5A5', padding: 10 },
  errorBannerText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, textAlign: 'center' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricSlot: { width: '48%', flexGrow: 1, minWidth: 140 },
  createButton: { minHeight: 48, borderRadius: 8 },
  scanHeaderBtn: {
    width: 48,
    height: 48,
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
    minHeight: 48,
    borderRadius: 8,
  },
  scanActionBtn: {
    flex: 1,
    minHeight: 48,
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
    marginTop: 0,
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
    minWidth: 76,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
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
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 0,
  },
  quickItem: {
    width: '31%',
    flexGrow: 1,
    minHeight: 64,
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
    marginTop: 0,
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
    minHeight: 48,
    justifyContent: 'center',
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
    marginTop: 0,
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
    minHeight: 48,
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
  notifModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  notifModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  notifModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  notifCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  notifItemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  notifItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  notifItemBody: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  notifModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  notifSecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  notifSecondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  notifPrimaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#047857',
  },
  notifPrimaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
