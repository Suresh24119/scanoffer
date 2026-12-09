import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import {
  clearNotificationInbox,
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  sendNotification,
  updateNotificationPreferences,
} from '@/features/notifications/services/notificationsApi';
import type {
  NotificationItem,
  NotificationPreferences,
} from '@/types/notifications';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'qr_activity', label: 'QR Activity' },
  { id: 'offers', label: 'Offers' },
  { id: 'payments', label: 'Payments' },
  { id: 'subscription', label: 'Subscription' },
  { id: 'analytics', label: 'Analytics' },
];

const CATEGORY_LABELS: Record<string, string> = {
  qr_activity: 'QR Activity & Milestones',
  offers: 'Offers & Campaigns',
  payments: 'Payments & Billing',
  subscription: 'Subscription Reminders',
  analytics: 'Analytics Reports',
  marketing: 'Tips & Promotions',
};

function navigateFromNotification(item: NotificationItem) {
  const type = String(item.type || item.data?.type || '');
  const resourceId = String(item.data?.resource_id || item.data?.qrId || '');
  if (['qr_milestone', 'qr_created', 'qr_scan'].includes(type) && resourceId) {
    router.push({ pathname: '/qr/[id]', params: { id: resourceId } });
    return;
  }
  if (['offer_expiring', 'offer_published'].includes(type)) {
    router.push('/offers-coupons');
    return;
  }
  if (['subscription_expiring', 'subscription_expired', 'payment_success', 'payment_failed'].includes(type)) {
    router.push('/plans');
    return;
  }
  if (['daily_report', 'weekly_report'].includes(type)) {
    router.push('/analytics');
  }
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const queryClient = useQueryClient();
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [showSettings, setShowSettings] = useState(false);

  const queryParams = selectedFilter === 'unread'
    ? { status: 'unread' as const }
    : selectedFilter !== 'all'
    ? { category: selectedFilter }
    : undefined;

  const { data, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ['notifications', selectedFilter],
    queryFn: () => getNotifications(queryParams),
  });

  const prefsQuery = useQuery({
    queryKey: ['notifications', 'preferences'],
    queryFn: getNotificationPreferences,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const markAllMut = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      void Haptics.selectionAsync().catch(() => {});
      invalidateAll();
      Toast.show({ type: 'success', text1: 'All caught up', text2: 'Marked all notifications as read.' });
    },
    onError: (error) => Toast.show({ type: 'error', text1: 'Could not mark notifications read', text2: extractErrorMessage(error, 'Please retry.') }),
  });

  const clearMut = useMutation({
    mutationFn: clearNotificationInbox,
    onSuccess: () => {
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Inbox Cleared' });
    },
    onError: (error) => Toast.show({ type: 'error', text1: 'Could not clear inbox', text2: extractErrorMessage(error, 'Please retry.') }),
  });

  const testPushMut = useMutation({
    mutationFn: () =>
      sendNotification({
        title: 'ScanOffer Test Alert',
        body: 'This is a test in-app notification.',
      }),
    onSuccess: () => {
      invalidateAll();
      Toast.show({ type: 'success', text1: 'Test Notification Sent' });
    },
    onError: (error) => Toast.show({ type: 'error', text1: 'Test notification failed', text2: extractErrorMessage(error, 'Please retry.') }),
  });

  const prefsMut = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) => updateNotificationPreferences(patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'preferences'] });
    },
    onError: (error) => Toast.show({ type: 'error', text1: 'Preferences not saved', text2: extractErrorMessage(error, 'Please retry.') }),
  });

  const items = data?.notifications || [];
  const unreadCount = data?.unread_count ?? items.filter((i) => !i.isRead).length;
  const prefs = prefsQuery.data?.data;

  const pageBg = darkMode ? '#0B1220' : '#F7FEE7';

  return (
    <View style={[styles.page, { backgroundColor: pageBg }]}>
      <AppHeader
        title="Notifications"
        showBack
        rightAction={
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowSettings(true)}
            style={styles.settingsChip}>
            <Text style={styles.settingsChipText}>Settings</Text>
          </Pressable>
        }
      />

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} tintColor="#111827" />}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(32, insets.bottom + 24) }]}>
        <View style={styles.heroCard}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.heroKicker}>UNREAD NOTIFICATIONS</Text>
              <Text style={styles.heroCount}>{isLoading || isError ? '—' : unreadCount}</Text>
              <Text style={styles.heroSub}>Stay updated with your QR scans, offers, and payments.</Text>
            </View>
            <View style={styles.heroActions}>
              {unreadCount > 0 ? (
                <Pressable accessibilityRole="button" disabled={markAllMut.isPending} onPress={() => markAllMut.mutate()} style={styles.limeBtn}>
                  <Text style={styles.limeBtnText}>Mark All Read</Text>
                </Pressable>
              ) : null}
              {items.length > 0 ? (
                <Pressable accessibilityRole="button" disabled={clearMut.isPending} onPress={() => clearMut.mutate()} style={styles.ghostBtn}>
                  <Text style={styles.ghostBtnText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {FILTERS.map((f) => {
            const active = selectedFilter === f.id;
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
              accessibilityState={{ selected: active }}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {});
                  setSelectedFilter(f.id);
                }}
                style={[styles.filterChip, darkMode && styles.filterChipDark, active && styles.filterChipActive]}>
                <Text style={[styles.filterText, darkMode && styles.textDark, active && styles.filterTextActive]}>
                  {f.id === 'unread' ? `Unread (${unreadCount})` : f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <View style={styles.centered}><ActivityIndicator size="large" color={darkMode ? '#BEF264' : '#111827'} /></View>
        ) : isError ? (
          <View style={[styles.emptyCard, darkMode && styles.cardDark]}>
            <Text style={[styles.title, darkMode && styles.textDark]}>Could not load notifications</Text>
            <Text style={[styles.body, darkMode && styles.mutedDark]}>Check your connection and try again.</Text>
            <AppButton label={isRefetching ? 'Retrying…' : 'Retry'} disabled={isRefetching} onPress={() => { void refetch(); }} />
          </View>
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, darkMode && styles.cardDark]}>
            <Text style={[styles.title, darkMode && styles.textDark]}>No notifications here</Text>
            <Text style={[styles.body, darkMode && styles.mutedDark]}>You will be alerted when customers scan your QR codes, claim coupons, or when offers near expiry.</Text>
            <AppButton label={testPushMut.isPending ? 'Sending…' : 'Send Test In-App Notification'} disabled={testPushMut.isPending} onPress={() => testPushMut.mutate()} />
          </View>
        ) : (
          items.map((item) => {
            const openItem = () => {
              if (!item.isRead) {
                void markNotificationRead(item.id)
                  .then(invalidateAll)
                  .catch((error) => Toast.show({ type: 'error', text1: 'Could not update notification', text2: extractErrorMessage(error, 'Please retry.') }));
              }
              navigateFromNotification(item);
            };
            return (
            <View
              key={item.id}
              style={[styles.card, darkMode && styles.cardDark, !item.isRead && styles.cardUnread]}>
              <View style={styles.rowBetween}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Open notification: ${item.title}`} onPress={openItem} style={[styles.badgeRow, { flex: 1, minHeight: 48 }]}>
                  <Text style={styles.catBadge}>{(item.category || 'qr_activity').replace(/_/g, ' ').toUpperCase()}</Text>
                  {!item.isRead ? <View style={styles.dot} /> : null}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${item.title}`}
                  onPress={() => {
                    void deleteNotification(item.id)
                      .then(invalidateAll)
                      .catch((error) => Toast.show({ type: 'error', text1: 'Could not delete notification', text2: extractErrorMessage(error, 'Please retry.') }));
                  }}
                  style={styles.deleteBtn}>
                  <Text style={styles.deleteText}>×</Text>
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Open notification: ${item.title}`} onPress={openItem} style={{ gap: 6 }}>
                <Text style={[styles.title, darkMode && styles.textDark]}>{item.title}</Text>
                <Text style={[styles.body, darkMode && styles.mutedDark]}>{item.body}</Text>
                <Text style={[styles.date, darkMode && styles.mutedDark]}>{new Date(item.sentAt).toLocaleString('en-IN')}</Text>
              </Pressable>
            </View>
            );
          })
        )}
      </ScrollView>

      <Modal transparent visible={showSettings} animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.modalTitle, darkMode && styles.textDark]}>Notification Settings</Text>
            <ScrollView contentContainerStyle={{ gap: 14 }}>
              {prefsQuery.isLoading ? (
                <ActivityIndicator size="small" color={darkMode ? '#BEF264' : '#111827'} />
              ) : prefsQuery.isError ? (
                <View style={{ gap: 8 }}>
                  <Text style={[styles.body, darkMode && styles.mutedDark]}>Saved settings could not be loaded. Retry before changing notification preferences.</Text>
                  <AppButton label={prefsQuery.isFetching ? 'Retrying…' : 'Retry settings'} disabled={prefsQuery.isFetching} onPress={() => { void prefsQuery.refetch(); }} />
                </View>
              ) : null}
              <View style={styles.settingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, darkMode && styles.textDark]}>Push Notifications</Text>
                  <Text style={[styles.date, darkMode && styles.mutedDark]}>Receive alerts on Android & iOS</Text>
                </View>
                <Switch
                  value={prefs?.push_enabled ?? true}
                  disabled={prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending}
                  onValueChange={(v) => prefsMut.mutate({ push_enabled: v })}
                />
              </View>

              <View style={styles.settingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, darkMode && styles.textDark]}>Notification Sound</Text>
                  <Text style={[styles.date, darkMode && styles.mutedDark]}>Play alert sound on new events</Text>
                </View>
                <Switch
                  value={prefs?.sound_enabled ?? true}
                  disabled={prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending}
                  onValueChange={(v) => prefsMut.mutate({ sound_enabled: v })}
                />
              </View>

              <View style={{ gap: 8 }}>
                <Text style={[styles.title, darkMode && styles.textDark]}>Scan Alert Frequency</Text>
                <View style={styles.freqRow}>
                  {(['every_scan', 'milestones', 'off'] as const).map((freq) => {
                    const active = (prefs?.scan_alert_frequency || 'milestones') === freq;
                    return (
                      <Pressable
                        key={freq}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending }}
                        disabled={prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending}
                        onPress={() => prefsMut.mutate({ scan_alert_frequency: freq })}
                        style={[styles.freqChip, active && styles.freqChipActive]}>
                        <Text style={[styles.freqText, active && styles.freqTextActive]}>
                          {freq === 'every_scan' ? 'Every Scan' : freq === 'milestones' ? 'Milestones' : 'Off'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.settingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, darkMode && styles.textDark]}>Quiet Hours ({prefs?.quiet_hours?.start_time || '22:00'} – {prefs?.quiet_hours?.end_time || '08:00'})</Text>
                  <Text style={[styles.date, darkMode && styles.mutedDark]}>Pause optional notifications overnight</Text>
                </View>
                <Switch
                  value={prefs?.quiet_hours?.enabled ?? false}
                  disabled={prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending}
                  onValueChange={(v) => prefsMut.mutate({ quiet_hours: { ...(prefs?.quiet_hours || { start_time: '22:00', end_time: '08:00' }), enabled: v } })}
                />
              </View>

              <Text style={[styles.title, darkMode && styles.textDark]}>Categories</Text>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <View key={key} style={styles.settingRow}>
                  <Text style={[styles.body, darkMode && styles.textDark]}>{label}</Text>
                  <Switch
                    value={Boolean(prefs?.categories?.[key as keyof NotificationPreferences['categories']] ?? (key !== 'marketing'))}
                    disabled={prefsQuery.isLoading || prefsQuery.isError || prefsMut.isPending}
                    onValueChange={(v) => prefsMut.mutate({ categories: { ...(prefs?.categories as any), [key]: v } })}
                  />
                </View>
              ))}

              <AppButton
                label={testPushMut.isPending ? 'Sending…' : 'Send Test In-App Notification'}
                disabled={testPushMut.isPending}
                onPress={() => testPushMut.mutate()}
              />
            </ScrollView>
            <AppButton label="Done" variant="secondary" onPress={() => setShowSettings(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' },
  centered: { padding: 32, alignItems: 'center' },
  settingsChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  settingsChipText: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  heroCard: { backgroundColor: '#111827', borderRadius: 20, padding: 18 },
  heroKicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 },
  heroCount: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 32 },
  heroSub: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12 },
  heroActions: { gap: 8, alignItems: 'flex-end' },
  limeBtn: { minHeight: 48, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#BEF264', justifyContent: 'center' },
  limeBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  ghostBtn: { minHeight: 48, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center' },
  ghostBtnText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  filterRow: { gap: 8, paddingVertical: 4 },
  filterChip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', justifyContent: 'center' },
  filterChipDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  filterChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  filterText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  filterTextActive: { color: '#BEF264' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 15, gap: 6 },
  cardDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  cardUnread: { borderColor: '#65A30D', backgroundColor: '#F7FEE7' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 24, gap: 12, alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catBadge: { backgroundColor: '#ECFCCB', color: '#365314', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#16A34A' },
  deleteBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: '#64748B', fontSize: 20 },
  title: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  body: { color: '#374151', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, lineHeight: 19 },
  date: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  textDark: { color: '#F9FAFB' },
  mutedDark: { color: '#CBD5E1' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14, maxHeight: '85%' },
  modalHandle: { width: 42, height: 4, borderRadius: 99, backgroundColor: '#CBD5E1', alignSelf: 'center' },
  modalTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 18 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 4 },
  freqRow: { flexDirection: 'row', gap: 8 },
  freqChip: { flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  freqChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  freqText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  freqTextActive: { color: '#BEF264' },
});
