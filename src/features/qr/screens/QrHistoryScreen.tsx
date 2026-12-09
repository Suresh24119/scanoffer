import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { useRestoreQrHistory } from '@/features/qr/hooks/useQr';
import type { QrContentHistoryItem, QrRestoreValidationResponse, QrVersionCompareResponse } from '@/features/qr/types';
import {
  compareQrHistoryVersions,
  createDraftFromQrHistory,
  exportQrHistory,
  getQrContent,
  getQrHistory,
  getQrTypes,
  getQrVersionAnalytics,
  validateQrHistoryRestore,
} from '@/features/qr/services/qrApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type Period = '7' | '30' | '90' | 'all';
type ContentFilter = string;

const PERIODS: Array<{ id: Period; label: string }> = [
  { id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '90', label: '90 days' }, { id: 'all', label: 'All time' },
];
function typeLabel(type: string) {
  if (type === 'gallery' || type === 'image') return 'Images';
  if (type === 'multiple_links') return 'Multiple links';
  if (type === 'product_list') return 'Products';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function snapshotTitle(entry: QrContentHistoryItem | null | undefined) {
  return String(entry?.title || entry?.content?.title || 'Untitled content');
}

function snapshotDescription(entry: QrContentHistoryItem | null | undefined) {
  return String(entry?.description || entry?.content?.description || 'No description saved for this version.');
}

function snapshotDestination(entry: QrContentHistoryItem | null | undefined) {
  return String(entry?.destination || entry?.content?.url || 'No destination link');
}

function activityLabel(action: string, metadata: Record<string, string | number | boolean | null>) {
  switch (action) {
    case 'content_published': return `Published ${typeLabel(String(metadata.content_type || 'QR'))} · version ${metadata.content_version || ''}`;
    case 'content_restored': return `Restored previous content · version ${metadata.content_version || ''}`;
    case 'draft_saved': return `Saved a ${typeLabel(String(metadata.content_type || 'QR'))} draft`;
    case 'draft_updated': return 'Updated a content draft';
    case 'draft_deleted': return 'Removed a content draft';
    case 'content_scheduled': return `Scheduled ${typeLabel(String(metadata.content_type || 'QR'))} content`;
    case 'schedule_cancelled': return 'Cancelled a scheduled update';
    default: return action.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
}

function HistoryChip({ label, selected, onPress, darkMode }: { label: string; selected: boolean; onPress: () => void; darkMode: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.filterChip, darkMode && styles.filterChipDark, selected && styles.filterChipActive, selected && darkMode && styles.filterChipActiveDark]}>
      <Text style={[styles.filterText, darkMode && styles.textDark, selected && styles.filterTextActive, selected && darkMode && styles.filterTextActiveDark]}>{label}</Text>
    </Pressable>
  );
}

function ContentSnapshot({
  title, type, description, destination, version, current = false, darkMode,
}: {
  title: string; type: string; description: string; destination: string; version: string; current?: boolean; darkMode: boolean;
}) {
  return (
    <View style={[styles.snapshot, darkMode && styles.cardDark, current && styles.snapshotCurrent, current && darkMode && styles.snapshotCurrentDark]}>
      <View style={styles.snapshotTop}>
        <View style={styles.snapshotTitleWrap}>
          <Text style={[styles.snapshotKicker, current && styles.snapshotKickerCurrent, current && darkMode && styles.snapshotKickerCurrentDark]}>{current ? 'CURRENT PUBLISHED' : 'PREVIOUS VERSION'}</Text>
          <Text style={[styles.cardTitle, darkMode && styles.textDark]} numberOfLines={2}>{title}</Text>
        </View>
        <Text style={[styles.versionBadge, current && styles.versionBadgeCurrent]}>{version}</Text>
      </View>
      <Text style={[styles.typeLabel, darkMode && styles.mutedDark]}>{typeLabel(type)}</Text>
      <Text style={[styles.cardDescription, darkMode && styles.mutedDark]}>{description}</Text>
      <Text numberOfLines={2} selectable style={[styles.destination, darkMode && styles.destinationDark]}>{destination}</Text>
    </View>
  );
}

export default function QrHistoryScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const qrId = params.id || '';
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const [period, setPeriod] = useState<Period>('90');
  const [contentType, setContentType] = useState<ContentFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [detailEntry, setDetailEntry] = useState<QrContentHistoryItem | null>(null);
  const [compareData, setCompareData] = useState<QrVersionCompareResponse['data'] | null>(null);
  const [comparing, setComparing] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<QrContentHistoryItem | null>(null);
  const [validationResult, setValidationResult] = useState<QrRestoreValidationResponse['data'] | null>(null);
  const [validationError, setValidationError] = useState('');
  const [validatingRestore, setValidatingRestore] = useState(false);
  const [restoreReason, setRestoreReason] = useState('');
  const [restoreSuccess, setRestoreSuccess] = useState<{ newVersion: number; fromVersion: number; permanentUrl: string } | null>(null);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [exporting, setExporting] = useState(false);
  const restoreMutation = useRestoreQrHistory();

  useEffect(() => {
    if (!qrId) router.replace('/my-qr');
  }, [qrId]);

  const currentQuery = useQuery({
    queryKey: ['qr', 'content', qrId],
    queryFn: () => getQrContent(qrId),
    enabled: Boolean(qrId),
  });
  const typesQuery = useQuery({
    queryKey: ['qr', 'types'],
    queryFn: getQrTypes,
    staleTime: 5 * 60 * 1000,
  });
  const historyQuery = useInfiniteQuery({
    queryKey: ['qr', 'detail', qrId, 'history', period, contentType, searchText.trim()],
    queryFn: ({ pageParam }) => getQrHistory(qrId, {
      page: Number(pageParam),
      limit: 10,
      period,
      ...(contentType === 'all' ? {} : { content_type: contentType }),
      ...(searchText.trim() ? { search: searchText.trim() } : {}),
    }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const page = lastPage.pagination;
      return page && page.page < page.total_pages ? page.page + 1 : undefined;
    },
    enabled: Boolean(qrId),
  });
  const versionAnalyticsQuery = useQuery({
    queryKey: ['qr', 'detail', qrId, 'version-analytics'],
    queryFn: () => getQrVersionAnalytics(qrId),
    enabled: Boolean(qrId),
  });

  const current = currentQuery.data?.data;
  const qr = historyQuery.data?.pages[0]?.qr;
  const permissions = historyQuery.data?.pages[0]?.permissions;
  const totalVersionsCount = historyQuery.data?.pages[0]?.total_versions ?? historyQuery.data?.pages[0]?.pagination?.total ?? 0;
  const entries = useMemo(() => historyQuery.data?.pages.flatMap((page) => page.history) || [], [historyQuery.data]);
  const activity = historyQuery.data?.pages[0]?.activity || [];
  const versionAnalytics = versionAnalyticsQuery.data?.data;
  const typeOptions = [
    { id: 'all', label: 'All types' },
    ...new Map((typesQuery.data?.qrTypes || []).map((item) => [item.id, { id: item.id, label: item.name }])).values(),
    ...(['gallery', 'product_list'] as const)
      .filter((id) => !(typesQuery.data?.qrTypes || []).some((item) => item.id === id))
      .map((id) => ({ id, label: typeLabel(id) })),
  ];
  const pageBackground = darkMode ? '#0B1220' : '#F7FEE7';

  const chooseFilter = (action: () => void) => {
    void Haptics.selectionAsync().catch(() => {});
    action();
    setCompareData(null);
  };

  const refresh = () => {
    void currentQuery.refetch();
    void historyQuery.refetch();
    void versionAnalyticsQuery.refetch();
  };

  const openCompare = async (entry: QrContentHistoryItem) => {
    const fromVer = Number(entry.contentVersion || 1);
    setComparing(true);
    void Haptics.selectionAsync().catch(() => {});
    try {
      const res = await compareQrHistoryVersions(qrId, fromVer, current?.content_version);
      setCompareData(res.data);
    } catch {
      Toast.show({ type: 'error', text1: 'Compare Failed', text2: 'Could not compare these versions right now.' });
    } finally {
      setComparing(false);
    }
  };

  const startRestoreFlow = async (entry: QrContentHistoryItem) => {
    setPendingRestore(entry);
    setRestoreReason('');
    setValidationResult(null);
    setValidationError('');
    setValidatingRestore(true);
    void Haptics.selectionAsync().catch(() => {});
    try {
      const res = await validateQrHistoryRestore(qrId, String(entry.contentVersion ?? entry.id));
      if (!res?.data) {
        setValidationError('The server did not return a restore check. Please try again.');
        return;
      }
      setValidationResult(res.data);
    } catch (error) {
      setValidationError(extractErrorMessage(error, 'Could not check whether this version can be restored.'));
    } finally {
      setValidatingRestore(false);
    }
  };

  const executeRestore = async () => {
    if (!current || !pendingRestore || !validationResult?.can_restore) return;
    try {
      const result = await restoreMutation.mutateAsync({
        qrId,
        versionId: String(pendingRestore.contentVersion ?? pendingRestore.id),
        expectedVersion: current.content_version,
        reason: restoreReason.trim() || undefined,
      });
      const newVersion = result?.data?.new_version ?? (current.content_version + 1);
      const fromVersion = result?.data?.restored_from_version ?? Number(pendingRestore.contentVersion || 1);
      const permanentUrl = result?.data?.permanent_url ?? current.permanent_url;
      setPendingRestore(null);
      setValidationResult(null);
      setDetailEntry(null);
      setCompareData(null);
      setRestoreSuccess({ newVersion, fromVersion, permanentUrl });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      // Shared mutation displays error toast and keeps current content unchanged.
    }
  };

  const handleRestoreAsDraft = async (entry: QrContentHistoryItem) => {
    if (!validationResult?.can_restore_as_draft) return;
    setCreatingDraft(true);
    try {
      await createDraftFromQrHistory(qrId, String(entry.contentVersion ?? entry.id));
      setPendingRestore(null);
      setValidationResult(null);
      setDetailEntry(null);
      Toast.show({ type: 'success', text1: 'Draft Created', text2: 'Edit the restored draft before publishing.' });
      router.push(`/qr/edit/${qrId}`);
    } catch {
      Toast.show({ type: 'error', text1: 'Draft Failed', text2: 'Could not create a draft from this version.' });
    } finally {
      setCreatingDraft(false);
    }
  };

  const handleExportHistory = async () => {
    if (permissions && permissions.can_export_history === false) {
      Toast.show({ type: 'info', text1: 'Upgrade Required', text2: 'History CSV export is available on Business & Enterprise plans.' });
      return;
    }
    setExporting(true);
    try {
      const res = await exportQrHistory(qrId);
      await Share.share({ title: res.data.filename, message: res.data.csv });
    } catch {
      Toast.show({ type: 'error', text1: 'Export Failed', text2: 'Could not export QR history right now.' });
    } finally {
      setExporting(false);
    }
  };

  if (!qrId) return null;

  if (historyQuery.isLoading || currentQuery.isLoading) {
    return <View style={[styles.page, styles.centered, { backgroundColor: pageBackground }]}><ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} /><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Loading content history…</Text></View>;
  }

  if (historyQuery.isError || currentQuery.isError || !current) {
    return (
      <View style={[styles.page, { backgroundColor: pageBackground }]}>
        <AppHeader title="QR Content History" showBack />
        <View style={styles.centered}>
          <Text style={[styles.errorTitle, darkMode && styles.textDark]}>History could not be loaded</Text>
          <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Your QR content was not changed. Check your connection and retry.</Text>
          <AppButton label="Retry" onPress={refresh} />
        </View>
      </View>
    );
  }

  const currentTitle = String(current.content?.title || qr?.title || 'Published content');
  const currentDescription = current.description || String(current.content?.description || 'No description saved.');
  const currentDestination = current.destination || String(current.content?.url || 'No destination link');
  const currentVersion = `v${current.content_version}`;

  return (
    <View style={[styles.page, { backgroundColor: pageBackground }]}>
      <AppHeader title="QR Content History" showBack />
      <ScrollView
        refreshControl={<RefreshControl refreshing={historyQuery.isRefetching || currentQuery.isRefetching} onRefresh={refresh} tintColor={darkMode ? '#BEF264' : '#111827'} />}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(30, insets.bottom + 24) }]}>
        <Animated.View entering={reduceMotion ? undefined : FadeInUp.duration(220)} style={styles.hero}>
          <View style={styles.sectionHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>PERMANENT QR · VERSION TIMELINE</Text>
              <Text style={styles.heroTitle}>{qr?.title || 'Your QR code'}</Text>
              <Text style={styles.heroMeta}>ID {current.public_id} · {current.status === 'active' ? 'Active' : 'Paused'}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Export history" disabled={exporting} onPress={() => { void handleExportHistory(); }} style={styles.exportChip}>
              <Text style={styles.exportChipText}>{exporting ? 'Exporting…' : 'Export'}</Text>
            </Pressable>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statBox}><Text style={styles.statValue}>{totalVersionsCount || current.content_version}</Text><Text style={styles.statLabel}>Versions</Text></View>
            <View style={styles.statBox}><Text style={styles.statValue}>{Math.max(0, (totalVersionsCount || current.content_version) - 1)}</Text><Text style={styles.statLabel}>Updates</Text></View>
            <View style={styles.statBox}><Text style={styles.statValue}>V{current.content_version}</Text><Text style={styles.statLabel}>Current</Text></View>
          </View>
          <Text selectable style={styles.permanentUrl}>{current.permanent_url}</Text>
          <Text style={styles.heroNote}>Restore content as a new version. Your printed QR URL stays the same.</Text>
        </Animated.View>

        <View style={[styles.currentCard, darkMode && styles.cardDark]}>
          <View style={styles.sectionHeader}>
            <View><Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Published now</Text><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>What customers see when they scan</Text></View>
            <Text style={styles.currentPill}>{currentVersion}</Text>
          </View>
          <ContentSnapshot title={currentTitle} type={current.content_type} description={currentDescription} destination={currentDestination} version={currentVersion} current darkMode={darkMode} />
        </View>

        <View style={[styles.filterCard, darkMode && styles.cardDark]}>
          <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Filter versions</Text>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search title, link or version…"
            placeholderTextColor={darkMode ? '#94A3B8' : '#64748B'}
            accessibilityLabel="Search version history"
            style={[styles.searchInput, darkMode && styles.searchInputDark]}
          />
          <Text style={[styles.filterLabel, darkMode && styles.mutedDark]}>Date range</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {PERIODS.map((item) => <HistoryChip key={item.id} label={item.label} selected={period === item.id} darkMode={darkMode} onPress={() => chooseFilter(() => setPeriod(item.id))} />)}
          </ScrollView>
          <Text style={[styles.filterLabel, darkMode && styles.mutedDark]}>Content type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {typeOptions.map((item) => <HistoryChip key={item.id} label={item.label} selected={contentType === item.id} darkMode={darkMode} onPress={() => chooseFilter(() => setContentType(item.id))} />)}
          </ScrollView>
        </View>

        {comparing ? (
          <View style={[styles.compareCard, darkMode && styles.cardDark]}><ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} /><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Comparing versions…</Text></View>
        ) : compareData ? (
          <View style={[styles.compareCard, darkMode && styles.cardDark]}>
            <View style={styles.sectionHeader}>
              <View style={{ flex: 1 }}><Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Content Comparison</Text><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Version {compareData.from_version} vs Version {compareData.to_version}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close comparison" onPress={() => setCompareData(null)} style={styles.closeCompare}><Text style={styles.closeCompareText}>×</Text></Pressable>
            </View>
            <ContentSnapshot title={snapshotTitle(compareData.from_snapshot)} type={compareData.from_snapshot.contentType} description={snapshotDescription(compareData.from_snapshot)} destination={snapshotDestination(compareData.from_snapshot)} version={`v${compareData.from_version}`} darkMode={darkMode} />
            <Text style={styles.compareDivider}>↓ CURRENT · v{compareData.to_version}</Text>
            <ContentSnapshot title={snapshotTitle(compareData.to_snapshot)} type={compareData.to_snapshot.contentType} description={snapshotDescription(compareData.to_snapshot)} destination={snapshotDestination(compareData.to_snapshot)} version={`v${compareData.to_version}`} current darkMode={darkMode} />
            <View style={styles.diffBox}>
              <Text style={[styles.diffHeader, darkMode && styles.textDark]}>Detected Changes</Text>
              {compareData.changes.length === 0 ? <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>No field differences detected.</Text> : compareData.changes.map((c) => (
                <View key={c.field} style={styles.diffRow}>
                  <Text style={styles.diffField}>{c.field.replace(/_/g, ' ')}</Text>
                  <Text style={styles.diffOld}>{String(c.previous_value || '—')}</Text>
                  <Text style={[styles.diffNew, darkMode && styles.textDark]}>{String(c.current_value || '—')}</Text>
                </View>
              ))}
              <Text style={styles.diffUrlNote}>Permanent QR URL: Unchanged ({compareData.permanent_url})</Text>
            </View>
          </View>
        ) : null}

        <View style={[styles.sectionCard, darkMode && styles.cardDark]}>
          <View style={styles.sectionHeader}>
            <View><Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Previous versions</Text><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>{historyQuery.data?.pages[0]?.pagination?.total ?? entries.length} saved versions</Text></View>
          </View>
          {entries.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyGlyph}>↺</Text>
              <Text style={[styles.cardTitle, darkMode && styles.textDark]}>No matching versions</Text>
              <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Published changes and restores will appear here. Try another date range or content type.</Text>
            </View>
          ) : entries.map((entry, index) => (
            <Animated.View key={entry.id} entering={reduceMotion || index > 5 ? undefined : FadeInUp.delay(index * 35).duration(180)} style={[styles.versionCard, darkMode && styles.versionCardDark]}>
              <View style={styles.versionTop}>
                <View style={styles.versionMeta}>
                  <Text style={[styles.versionTitle, darkMode && styles.textDark]}>Version {entry.contentVersion ?? '—'} · {typeLabel(entry.contentType)}</Text>
                  <Text style={[styles.dateText, darkMode && styles.mutedDark]}>{new Date(entry.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
                <Text style={styles.timelineDot}>●</Text>
              </View>
              <Text style={[styles.entryTitle, darkMode && styles.textDark]}>{snapshotTitle(entry)}</Text>
              <Text numberOfLines={3} style={[styles.entryDescription, darkMode && styles.mutedDark]}>{snapshotDescription(entry)}</Text>
              {entry.destination || entry.content?.url ? <Text numberOfLines={2} selectable style={[styles.destination, darkMode && styles.destinationDark]}>{snapshotDestination(entry)}</Text> : null}
              {entry.expiresAt ? <Text style={[styles.dateText, darkMode && styles.mutedDark]}>Expiry: {new Date(entry.expiresAt).toLocaleString('en-IN')}</Text> : null}
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" onPress={() => { setDetailEntry(entry); void Haptics.selectionAsync().catch(() => {}); }} style={[styles.outlineAction, darkMode && styles.outlineActionDark]}><Text style={[styles.outlineText, darkMode && styles.textDark]}>Details</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => { void openCompare(entry); }} style={[styles.outlineAction, darkMode && styles.outlineActionDark]}><Text style={[styles.outlineText, darkMode && styles.textDark]}>Compare</Text></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Restore version ${entry.contentVersion ?? ''}`} disabled={restoreMutation.isPending || validatingRestore} onPress={() => { void startRestoreFlow(entry); }} style={[styles.restoreAction, darkMode && styles.restoreActionDark, (restoreMutation.isPending || validatingRestore) && styles.disabled]}><Text style={[styles.restoreText, darkMode && styles.restoreTextDark]}>{restoreMutation.isPending ? 'Restoring…' : 'Restore'}</Text></Pressable>
              </View>
            </Animated.View>
          ))}
          {historyQuery.hasNextPage ? (
            <Pressable accessibilityRole="button" disabled={historyQuery.isFetchingNextPage} onPress={() => { void historyQuery.fetchNextPage(); }} style={styles.loadMore}>
              {historyQuery.isFetchingNextPage ? <ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} /> : <Text style={[styles.loadMoreText, darkMode && styles.textDark]}>Load more versions</Text>}
            </Pressable>
          ) : null}
        </View>

        <View style={[styles.sectionCard, darkMode && styles.cardDark]}>
          <View style={styles.sectionHeader}>
            <View><Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Version Performance</Text><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Scans recorded per published content version</Text></View>
            <Text style={styles.currentPill}>{versionAnalytics?.total_scans ?? 0} scans</Text>
          </View>
          {permissions && permissions.can_view_version_analytics === false ? (
            <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Upgrade to Starter or above to unlock detailed version-level scan analytics.</Text>
          ) : versionAnalytics && versionAnalytics.versions.length > 0 ? (
            versionAnalytics.versions.map((item) => (
              <View key={`v-stat-${item.version}`} style={styles.analyticsRow}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.activityTitle, darkMode && styles.textDark]}>V{item.version} · {item.title || typeLabel(item.content_type)}</Text>
                  <Text style={[styles.dateText, darkMode && styles.mutedDark]}>{item.scans} scans ({item.percentage}%)</Text>
                </View>
                <View style={styles.barTrack}><View style={[styles.barFill, { width: `${Math.min(100, Math.max(4, item.percentage))}%` }]} /></View>
              </View>
            ))
          ) : (
            <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>No version scan events recorded yet.</Text>
          )}
        </View>

        <View style={[styles.sectionCard, darkMode && styles.cardDark]}>
          <View style={styles.sectionHeader}><View><Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Merchant activity</Text><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Draft, publish, restore and schedule actions</Text></View></View>
          {activity.length ? activity.map((item) => (
            <View key={item.id} style={styles.activityRow}>
              <View style={styles.activityMark}><Text style={styles.activityMarkText}>✓</Text></View>
              <View style={styles.activityCopy}><Text style={[styles.activityTitle, darkMode && styles.textDark]}>{activityLabel(item.action, item.metadata)}</Text><Text style={[styles.dateText, darkMode && styles.mutedDark]}>{new Date(item.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text></View>
            </View>
          )) : <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Management activity will appear here after the first edit.</Text>}
        </View>
      </ScrollView>

      <Modal transparent visible={Boolean(detailEntry)} animationType="slide" onRequestClose={() => setDetailEntry(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <View style={styles.modalHandle} />
            <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Version {detailEntry?.contentVersion ?? '—'} Details</Text>
            {detailEntry ? (
              <ContentSnapshot
                title={snapshotTitle(detailEntry)}
                type={detailEntry.contentType}
                description={snapshotDescription(detailEntry)}
                destination={snapshotDestination(detailEntry)}
                version={`v${detailEntry.contentVersion ?? '?'}`}
                darkMode={darkMode}
              />
            ) : null}
            {detailEntry?.changeType ? <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Change type: {detailEntry.changeType}</Text> : null}
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" disabled={creatingDraft} onPress={() => { if (detailEntry) void handleRestoreAsDraft(detailEntry); }} style={[styles.outlineAction, darkMode && styles.outlineActionDark]}>
                <Text style={[styles.outlineText, darkMode && styles.textDark]}>{creatingDraft ? 'Saving draft…' : 'Restore as Draft'}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { if (detailEntry) { const e = detailEntry; setDetailEntry(null); void startRestoreFlow(e); } }} style={[styles.restoreAction, darkMode && styles.restoreActionDark]}>
                <Text style={[styles.restoreText, darkMode && styles.restoreTextDark]}>Restore Version</Text>
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" onPress={() => setDetailEntry(null)} style={styles.loadMore}><Text style={[styles.loadMoreText, darkMode && styles.textDark]}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(pendingRestore)} animationType="slide" onRequestClose={() => setPendingRestore(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <View style={styles.modalHandle} />
            {validatingRestore ? (
              <View style={styles.emptyState}><ActivityIndicator color={darkMode ? '#BEF264' : '#111827'} /><Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>Checking restoration eligibility…</Text></View>
            ) : validationError || !validationResult ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Could not check this version</Text>
                <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>{validationError || 'Retry the restore check before publishing this version.'}</Text>
                <AppButton label="Try again" onPress={() => { if (pendingRestore) void startRestoreFlow(pendingRestore); }} />
                <Pressable accessibilityRole="button" onPress={() => setPendingRestore(null)} style={styles.loadMore}><Text style={[styles.loadMoreText, darkMode && styles.textDark]}>Cancel</Text></Pressable>
              </>
            ) : !validationResult.can_restore ? (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Update Required Before Publishing</Text>
                {validationResult.issues.map((issue) => (
                  <View key={issue.code} style={styles.issueBox}>
                    <Text style={styles.issueCode}>{issue.code}</Text>
                    <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>{issue.message}</Text>
                  </View>
                ))}
                {validationResult.can_restore_as_draft ? <AppButton disabled={creatingDraft} label={creatingDraft ? 'Creating draft…' : 'Restore as Draft & Edit'} onPress={() => { if (pendingRestore) void handleRestoreAsDraft(pendingRestore); }} /> : <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>This version cannot be restored as a draft.</Text>}
                <Pressable accessibilityRole="button" onPress={() => setPendingRestore(null)} style={styles.loadMore}><Text style={[styles.loadMoreText, darkMode && styles.textDark]}>Cancel</Text></Pressable>
              </>
            ) : (
              <>
                <Text style={[styles.sectionTitle, darkMode && styles.textDark]}>Restore Version {pendingRestore?.contentVersion ?? '?'}?</Text>
                <Text style={[styles.bodyMuted, darkMode && styles.mutedDark]}>This will publish a new version ({`V${(current.content_version || 1) + 1}`}) while keeping all previous versions and your permanent QR URL unchanged.</Text>
                <TextInput
                  value={restoreReason}
                  onChangeText={setRestoreReason}
                  placeholder="Optional reason (e.g., Weekend offer repeat)"
                  placeholderTextColor={darkMode ? '#94A3B8' : '#64748B'}
                  style={[styles.searchInput, darkMode && styles.searchInputDark]}
                />
                <AppButton disabled={restoreMutation.isPending} label={restoreMutation.isPending ? 'Restoring…' : 'Confirm & Restore'} onPress={() => { void executeRestore(); }} />
                <Pressable accessibilityRole="button" disabled={restoreMutation.isPending} onPress={() => setPendingRestore(null)} style={styles.loadMore}><Text style={[styles.loadMoreText, darkMode && styles.textDark]}>Cancel</Text></Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(restoreSuccess)} animationType="fade" onRequestClose={() => setRestoreSuccess(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, darkMode && styles.cardDark]}>
            <View style={styles.successBadge}><Text style={styles.successBadgeText}>✓</Text></View>
            <Text style={[styles.sectionTitle, darkMode && styles.textDark, { textAlign: 'center' }]}>Content Restored Successfully</Text>
            <Text style={[styles.bodyMuted, darkMode && styles.mutedDark, { textAlign: 'center' }]}>
              Restored Version {restoreSuccess?.fromVersion} as new Version {restoreSuccess?.newVersion}. Your permanent QR URL remains unchanged:
            </Text>
            <Text selectable style={[styles.destination, darkMode && styles.destinationDark, { textAlign: 'center' }]}>{restoreSuccess?.permanentUrl}</Text>
            <AppButton label="Done" onPress={() => setRestoreSuccess(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 }, content: { paddingHorizontal: 20, paddingTop: 16, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  hero: { backgroundColor: '#111827', borderRadius: 22, padding: 20, gap: 8 }, kicker: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 1 }, heroTitle: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 23 }, heroMeta: { color: '#E5E7EB', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, permanentUrl: { minHeight: 48, overflow: 'hidden', color: '#FFFFFF', backgroundColor: '#263244', borderRadius: 12, padding: 13, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 }, heroNote: { color: '#D9F99D', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, lineHeight: 18 },
  currentCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 15, gap: 12 }, sectionCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 15, gap: 12 }, filterCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 15, gap: 10 }, compareCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 20, padding: 15, gap: 10 }, cardDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 }, bodyMuted: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, textDark: { color: '#F9FAFB' }, mutedDark: { color: '#CBD5E1' },
  currentPill: { overflow: 'hidden', color: '#111827', backgroundColor: '#BEF264', borderRadius: 99, paddingHorizontal: 11, paddingVertical: 7, fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 12 }, snapshot: { backgroundColor: '#F8FAFC', borderColor: '#E5E7EB', borderWidth: 1, borderRadius: 15, padding: 13, gap: 7 }, snapshotCurrent: { backgroundColor: '#F7FEE7', borderColor: '#BEF264' }, snapshotCurrentDark: { backgroundColor: '#1D2B1A', borderColor: '#65A30D' }, snapshotTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }, snapshotTitleWrap: { flex: 1, gap: 3 }, snapshotKicker: { color: '#64748B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 9, letterSpacing: .7 }, snapshotKickerCurrent: { color: '#365314' }, snapshotKickerCurrentDark: { color: '#D9F99D' }, cardTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, lineHeight: 20 }, versionBadge: { color: '#111827', backgroundColor: '#E5E7EB', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 }, versionBadgeCurrent: { backgroundColor: '#BEF264' }, typeLabel: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 }, cardDescription: { color: '#374151', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, destination: { color: '#0369A1', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11, lineHeight: 16 }, destinationDark: { color: '#7DD3FC' },
  filterLabel: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, chips: { gap: 8, paddingRight: 8 }, filterChip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 99, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#FFFFFF' }, filterChipDark: { backgroundColor: '#111827', borderColor: '#475569' }, filterChipActive: { backgroundColor: '#111827', borderColor: '#111827' }, filterChipActiveDark: { backgroundColor: '#BEF264', borderColor: '#BEF264' }, filterText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, filterTextActive: { color: '#FFFFFF' }, filterTextActiveDark: { color: '#111827' },
  closeCompare: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F3F4F6' }, closeCompareText: { color: '#111827', fontSize: 26 }, compareDivider: { color: '#365314', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 10, letterSpacing: .6 },
  versionCard: { padding: 13, gap: 8, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 16, backgroundColor: '#FFFFFF' }, versionCardDark: { backgroundColor: '#111827', borderColor: '#475569' }, versionTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, versionMeta: { flex: 1, gap: 3 }, versionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, dateText: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 }, timelineDot: { color: '#65A30D', fontSize: 13 }, entryTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 }, entryDescription: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 }, actions: { flexDirection: 'row', gap: 9, marginTop: 2 }, outlineAction: { minHeight: 48, flex: 1, borderWidth: 1, borderColor: '#111827', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, outlineActionDark: { borderColor: '#BEF264' }, outlineText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, restoreAction: { minHeight: 48, flex: 1, backgroundColor: '#111827', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, restoreActionDark: { backgroundColor: '#BEF264' }, restoreText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 }, restoreTextDark: { color: '#111827' }, disabled: { opacity: .6 }, loadMore: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F4F6', borderRadius: 12 }, loadMoreText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, emptyState: { alignItems: 'center', gap: 7, padding: 20 }, emptyGlyph: { color: '#65A30D', fontSize: 30 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }, activityMark: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' }, activityMarkText: { color: '#166534', fontWeight: '800' }, activityCopy: { flex: 1, gap: 3 }, activityTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, errorTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 17 },
  statsRow: { flexDirection: 'row', gap: 8 }, statBox: { flex: 1, backgroundColor: '#1F2937', borderRadius: 12, padding: 10, alignItems: 'center', gap: 2 }, statValue: { color: '#BEF264', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 16 }, statLabel: { color: '#D1D5DB', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  exportChip: { minHeight: 48, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#BEF264', alignItems: 'center', justifyContent: 'center' }, exportChipText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12 },
  searchInput: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#F8FAFC', paddingHorizontal: 14, color: '#111827', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 }, searchInputDark: { backgroundColor: '#111827', borderColor: '#475569', color: '#F9FAFB' },
  diffBox: { backgroundColor: '#F8FAFC', borderRadius: 14, padding: 12, gap: 8, borderWidth: 1, borderColor: '#E5E7EB' }, diffHeader: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }, diffRow: { gap: 2, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' }, diffField: { color: '#64748B', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, textTransform: 'uppercase' }, diffOld: { color: '#DC2626', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, textDecorationLine: 'line-through' }, diffNew: { color: '#16A34A', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 }, diffUrlNote: { color: '#365314', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11, marginTop: 4 },
  analyticsRow: { gap: 6, paddingVertical: 4 }, barTrack: { height: 8, borderRadius: 99, backgroundColor: '#E5E7EB', overflow: 'hidden' }, barFill: { height: 8, borderRadius: 99, backgroundColor: '#65A30D' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' }, modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12 }, modalHandle: { width: 42, height: 4, borderRadius: 99, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 4 },
  issueBox: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 }, issueCode: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  successBadge: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, successBadgeText: { color: '#16A34A', fontSize: 26, fontWeight: '800' },
});
