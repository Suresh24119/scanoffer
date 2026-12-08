import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { PrintDecalModal } from '@/features/qr/components/PrintDecalModal';
import { QrCodePreviewCard } from '@/features/qr/components/QrCodePreviewCard';
import { QrDestinationCard, QrInformationCard } from '@/features/qr/components/QrDetailsSections';
import {
  useArchiveQr,
  useDuplicateQr,
  useQrAnalytics,
  useQrDetail,
  useQrHistory,
  useQrLinkAnalytics,
  useRenameQr,
  useRestoreQrHistory,
  useRestoreArchivedQr,
  useUpdateQrStatus,
} from '@/features/qr/hooks/useQr';
import type { SubscriptionEligibility } from '@/types/subscription';
import { validateQr } from '@/features/qr/services/qrApi';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { ENV } from '@/shared/constants/env';
import { DS } from '@/shared/constants/theme';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type DetailTab = 'overview' | 'analytics' | 'history';

function activityDescription(action: string, metadata: Record<string, string | number | boolean | null>) {
  switch (action) {
    case 'content_published': return `Published ${metadata.content_type || 'QR'} content · Version ${metadata.content_version || ''}`.trim();
    case 'content_restored': return `Restored earlier content · Version ${metadata.content_version || ''}`.trim();
    case 'content_edited': return `Updated ${metadata.content_type || 'QR'} links or files · Version ${metadata.content_version || ''}`.trim();
    case 'draft_saved': return `Saved a ${metadata.content_type || 'QR'} content draft`;
    case 'draft_updated': return 'Updated a content draft';
    case 'draft_deleted': return 'Removed a content draft';
    case 'content_scheduled': return `Scheduled ${metadata.content_type || 'QR'} content`;
    case 'schedule_cancelled': return 'Cancelled a scheduled update';
    case 'qr_renamed': return 'Renamed this QR code';
    case 'qr_archived': return 'Archived this QR code';
    case 'qr_restored': return 'Restored this QR code';
    case 'qr_duplicated': return metadata.copied_from ? 'Created this QR from a duplicate' : 'Duplicated this QR code';
    case 'qr_activated': return 'Activated this QR code';
    case 'qr_deactivated': return 'Deactivated this QR code';
    case 'qr_design_updated': return 'Updated QR design settings';
    default: return 'Updated QR settings';
  }
}

export default function QrDetailsScreen() {
  const insets = useSafeAreaInsets();
  const darkMode = useColorScheme() === 'dark';
  const pageBackground = darkMode ? '#0B1220' : '#F7FEE7';
  const params = useLocalSearchParams<{ id?: string; title?: string }>();
  const qrId = params.id || '';

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [analyticsDays, setAnalyticsDays] = useState<7 | 30 | 90>(7);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [validatingQr, setValidatingQr] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [limitData, setLimitData] = useState<SubscriptionEligibility | null>(null);
  const qrSvgRef = useRef<any>(null);

  useEffect(() => {
    if (!qrId) {
      router.replace('/my-qr');
    }
  }, [qrId]);

  const qrDetailQuery = useQrDetail(qrId);
  const historyQuery = useQrHistory(qrId);
  const analyticsQuery = useQrAnalytics(qrId, analyticsDays);
  const linkAnalyticsQuery = useQrLinkAnalytics(qrId, analyticsDays);
  const { data, isLoading: loading } = qrDetailQuery;
  const { data: historyData } = historyQuery;
  const { data: analyticsData } = analyticsQuery;
  const { data: linkAnalyticsData } = linkAnalyticsQuery;
  const statusMutation = useUpdateQrStatus();
  const archiveMutation = useArchiveQr();
  const restoreArchivedMutation = useRestoreArchivedQr();
  const renameMutation = useRenameQr();
  const duplicateMutation = useDuplicateQr();
  const restoreMutation = useRestoreQrHistory();

  const qr = data?.qr ?? null;
  const stats = data?.statistics;
  const sub = data?.subscription;
  const history = historyData?.history ?? [];
  const activity = historyData?.activity ?? [];
  const contentVersion = qr?.contentVersion ?? (stats?.content_updates ?? history.length) + 1;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        qrDetailQuery.refetch(),
        historyQuery.refetch(),
        analyticsQuery.refetch(),
        linkAnalyticsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const performArchive = async () => {
    if (!qr) return;
    try {
      await archiveMutation.mutateAsync(qr.id);
      router.replace('/my-qr');
    } catch {
      // Handled by hook
    }
  };

  const handleArchive = () => {
    if (!qr) return;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Archive "${qr.title}"? Its permanent URL will be preserved and customers will see an unavailable page until it is restored.`)) {
        void performArchive();
      }
      return;
    }
    Alert.alert(
      'Archive QR Code',
      `Archive "${qr.title}"? Its permanent URL will be preserved. Customers will see an unavailable page until you restore it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Archive', style: 'destructive', onPress: () => { void performArchive(); } },
      ],
    );
  };

  const handleRestoreArchived = async () => {
    if (!qr) return;
    try {
      await restoreArchivedMutation.mutateAsync(qr.id);
    } catch {
      // Handled by hook
    }
  };

  const handleToggleStatus = async (newVal: boolean) => {
    if (!qr) return;
    const targetStatus = newVal ? 'active' : 'paused';
    try {
      await statusMutation.mutateAsync({ id: qr.id, status: targetStatus });
    } catch {
      // Handled by hook
    }
  };

  const handleCopy = async () => {
    if (!qr) return;
    const url = qr.permanent_url || `${ENV.PUBLIC_QR_BASE_URL}/${qr.slug}`;
    await Clipboard.setStringAsync(url);
    setCopied(true);
    Toast.show({ type: 'success', text1: 'Link Copied', text2: url });
    setTimeout(() => setCopied(false), 2400);
  };

  const handleShare = async () => {
    if (!qr) return;
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      try {
        if (Platform.OS === 'web') {
          handleDownload();
          return;
        }
        const filename = `ScanOffer_${(qr.slug || 'qr').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Share ${qr.title} QR Code`,
            UTI: 'public.png',
          });
        }
      } catch {
        Toast.show({ type: 'error', text1: 'Share Failed', text2: 'Could not share image file.' });
      }
    });
  };

  const handleDownload = () => {
    if (!qr) return;
    qrSvgRef.current?.toDataURL(async (base64: string) => {
      try {
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          const link = document.createElement('a');
          link.href = `data:image/png;base64,${base64}`;
          link.download = `ScanOffer-QR-${qr.slug || 'code'}.png`;
          link.click();
          Toast.show({
            type: 'success',
            text1: 'QR Image Downloaded',
            text2: `Saved ScanOffer-QR-${qr.slug}.png.`,
          });
          return;
        }
        const filename = `ScanOffer_${(qr.slug || 'qr').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
        const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
        if (!dir) return;
        const fileUri = `${dir}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, base64, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: `Save ${qr.title} QR Image`,
            UTI: 'public.png',
          });
        }
      } catch {
        Toast.show({ type: 'error', text1: 'Download Failed', text2: 'Could not save QR image file.' });
      }
    });
  };

  const handleDuplicate = async () => {
    if (!qr) return;
    try {
      const res = await duplicateMutation.mutateAsync(qr.id);
      if (res?.qr?.id) {
        router.replace({ pathname: '/qr-details', params: { id: res.qr.id, title: res.qr.title } });
      }
    } catch (err: any) {
      const apiErr = err?.response?.data;
      if (err?.response?.status === 403 && apiErr?.code === 'QR_LIMIT_REACHED') {
        setLimitData(apiErr?.data || null);
        setShowUpgradeModal(true);
        return;
      }
      Toast.show({ type: 'error', text1: 'Duplicate Failed', text2: extractErrorMessage(err, 'Try again.') });
    }
  };

  const handleRenameSubmit = async () => {
    if (!qr || !newName.trim()) return;
    try {
      await renameMutation.mutateAsync({ id: qr.id, name: newName.trim() });
      setShowRenameModal(false);
    } catch (err: any) {
      Toast.show({ type: 'error', text1: 'Rename Failed', text2: extractErrorMessage(err, 'Try again.') });
    }
  };

  if (loading) {
    return (
      <View style={[styles.page, styles.centered, { backgroundColor: pageBackground }]}>
        <ActivityIndicator size="large" color={darkMode ? '#BEF264' : DS.navy} />
        <Text style={[styles.loadingText, darkMode && styles.loadingTextDark]}>Loading QR details...</Text>
      </View>
    );
  }

  if (!qr) {
    return (
      <View style={[styles.page, styles.centered, { backgroundColor: pageBackground }]}>
        <Text style={[styles.errorTitle, darkMode && styles.errorTitleDark]}>{qrDetailQuery.isError ? 'Could not load QR details' : 'QR code not found'}</Text>
        <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
          {qrDetailQuery.isError
            ? extractErrorMessage(qrDetailQuery.error, 'Check your connection and try again.')
            : 'This QR code may have been removed.'}
        </Text>
        {qrDetailQuery.isError ? (
          <AppButton label="Try Again" onPress={() => { void qrDetailQuery.refetch(); }} />
        ) : null}
        <AppButton label="Back to My QR" onPress={() => router.replace('/my-qr')} />
      </View>
    );
  }

  const fullUrl = qr.permanent_url || `${ENV.PUBLIC_QR_BASE_URL}/${qr.slug}`;
  const shortUrl = fullUrl.replace(/^https?:\/\//i, '');
  const isArchived = Boolean(qr.isArchived);
  const isActive = !isArchived && qr.status === 'active';
  const maxDailyScan = Math.max(1, ...(analyticsData?.dailyScans?.map((d) => d.scans) || [1]));
  const maxHourlyScan = Math.max(1, ...(analyticsData?.hourlyScans?.map((h) => h.scans) || [1]));

  const handleCustomerPreview = async () => {
    try {
      await Linking.openURL(fullUrl);
    } catch {
      Toast.show({ type: 'error', text1: 'Preview unavailable', text2: 'Could not open the public QR page.' });
    }
  };

  const handleTestQr = async () => {
    if (!qr) return;
    setValidatingQr(true);
    try {
      const result = await validateQr(qr.id);
      if (result.data.valid) {
        Toast.show({
          type: 'success',
          text1: 'QR Preflight Passed',
          text2: 'Content and permanent URL are valid. Scan the printed code with a phone to check readability.',
          visibilityTime: 6000,
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'QR Needs Attention',
          text2: result.data.issues.join(' ') || result.data.message,
          visibilityTime: 6000,
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'QR Preflight Failed',
        text2: extractErrorMessage(error, 'Could not validate this QR. Try again.'),
        visibilityTime: 6000,
      });
    } finally {
      setValidatingQr(false);
    }
  };

  const handleShareLink = async () => {
    try {
      await Share.share({
        title: qr.title,
        message: `${qr.title}\n${fullUrl}`,
        url: fullUrl,
      });
    } catch {
      // Sharing was cancelled or unavailable.
    }
  };

  return (
    <View style={[styles.page, { backgroundColor: pageBackground }]}>
      <AppHeader title="QR Code Details" showBack />

      <View style={[styles.tabsBar, darkMode && styles.tabsBarDark]}>
        {([
          { id: 'overview', label: 'Overview' },
          { id: 'analytics', label: 'Analytics' },
          { id: 'history', label: `History (${history.length})` },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveTab(tab.id)}
              style={[styles.tabBtn, darkMode && styles.tabBtnDark, active && styles.tabBtnActive, active && darkMode && styles.tabBtnActiveDark]}>
              <Text style={[styles.tabText, darkMode && styles.tabTextDark, active && styles.tabTextActive, active && darkMode && styles.tabTextActiveDark]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={(
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { void handleRefresh(); }}
            tintColor={darkMode ? '#BEF264' : '#111827'}
            colors={[darkMode ? '#BEF264' : '#111827']}
          />
        )}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 110 + insets.bottom },
        ]}>
        {activeTab === 'overview' ? (
          <>
            <QrCodePreviewCard
              fullUrl={fullUrl}
              shortUrl={shortUrl}
              isActive={isActive}
              isArchived={isArchived}
              toggling={statusMutation.isPending}
              copied={copied}
              onCopy={handleCopy}
              onShareLink={() => { void handleShareLink(); }}
              onToggleStatus={isArchived ? undefined : handleToggleStatus}
              onShare={handleShare}
              onDownload={handleDownload}
              onPrint={() => setShowPrintModal(true)}
              qrRef={(c: any) => {
                qrSvgRef.current = c;
              }}
            />

            <View style={styles.quickStatsGrid}>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{stats?.total_scans ?? qr.scans}</Text>
                <Text style={styles.statLbl}>Total Scans</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{stats?.today_scans ?? 0}</Text>
                <Text style={styles.statLbl}>Today's Scans</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{stats?.link_clicks ?? 0}</Text>
                <Text style={styles.statLbl}>Link Clicks</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{stats?.content_updates ?? history.length}</Text>
                <Text style={styles.statLbl}>Updates</Text>
              </View>
            </View>

            <QrDestinationCard qr={qr} />

            <QrInformationCard
              qr={qr}
              contentVersion={contentVersion}
              subscriptionName={sub?.plan_name}
            />

            {!isArchived ? (
              <AppButton
                label="Edit Dynamic QR Content"
                trailing="→"
                onPress={() => router.push({ pathname: '/edit-qr', params: { id: qr.id } })}
              />
            ) : null}

            {!isArchived ? (
              <AppButton
                label={validatingQr ? 'Checking QR...' : 'Test QR'}
                trailing={validatingQr ? undefined : '✓'}
                disabled={validatingQr}
                onPress={() => { void handleTestQr(); }}
              />
            ) : null}

            <AppButton
              label="Preview Customer Page"
              trailing="↗"
              onPress={() => { void handleCustomerPreview(); }}
            />

            {isArchived ? (
              <AppButton
                label={restoreArchivedMutation.isPending ? 'Restoring QR...' : 'Restore Archived QR'}
                trailing="↗"
                disabled={restoreArchivedMutation.isPending}
                onPress={() => { void handleRestoreArchived(); }}
              />
            ) : null}

            {!isArchived ? (
              <AppButton
                label="Customize QR Design Studio"
                trailing="→"
                onPress={() =>
                  router.push({
                    pathname: '/qr-studio',
                    params: { qrId: qr.id, title: qr.title },
                  })
                }
              />
            ) : null}

            {!isArchived && qr.contentType === 'multiple_links' ? (
              <AppButton
                label="Manage Multiple Links & Theme"
                trailing="→"
                onPress={() =>
                  router.push({
                    pathname: '/website-links',
                    params: { qrId: qr.id, mode: 'multiple_links' },
                  })
                }
              />
            ) : null}

            {!isArchived && (qr.contentType === 'pdf' || qr.contentType === 'gallery') ? (
              <AppButton
                label="Manage & Replace Files"
                trailing="→"
                onPress={() =>
                  router.push({
                    pathname: '/pdf-image-setup',
                    params: { qrId: qr.id, mode: qr.contentType },
                  })
                }
              />
            ) : null}

            {!isArchived && qr.contentType === 'whatsapp' ? (
              <AppButton
                label="Edit WhatsApp Number & Message"
                trailing="→"
                onPress={() =>
                  router.push({
                    pathname: '/whatsapp-setup',
                    params: { qrId: qr.id },
                  })
                }
              />
            ) : null}

            {!isArchived && qr.contentType === 'menu' ? (
              <AppButton
                label="Open Digital Menu Builder"
                trailing="→"
                onPress={() =>
                  router.push({
                    pathname: '/digital-menu',
                    params: { qrId: qr.id },
                  })
                }
              />
            ) : null}

            {!isArchived ? <View style={styles.manageRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Rename QR code"
                onPress={() => {
                  setNewName(qr.title);
                  setShowRenameModal(true);
                }}
                style={styles.manageBtn}>
                <Text style={styles.manageBtnText}>Rename QR</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Duplicate QR code"
                disabled={duplicateMutation.isPending}
                onPress={() => { void handleDuplicate(); }}
                style={styles.manageBtn}>
                <Text style={styles.manageBtnText}>
                  {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate QR'}
                </Text>
              </Pressable>
            </View> : null}

            {!isArchived ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Archive QR code"
                onPress={handleArchive}
                disabled={archiveMutation.isPending}
                style={({ pressed }) => [styles.deleteQrBtn, pressed && styles.pressed]}>
                <Text style={styles.deleteQrText}>
                  {archiveMutation.isPending ? 'Archiving QR Code...' : 'Archive QR Code'}
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : null}

        {activeTab === 'analytics' ? (
          <View style={styles.sectionStack}>
            <View style={styles.analyticsHero}>
              <Text style={styles.analyticsEyebrow}>QR PERFORMANCE REPORT</Text>
              <Text style={styles.analyticsBig}>
                {analyticsData?.statistics?.total_scans ?? qr.scans}
              </Text>
              <Text style={styles.analyticsSub}>Lifetime QR Scans</Text>
            </View>

            <View style={styles.analyticsPeriods} accessibilityRole="tablist" accessibilityLabel="Analytics date range">
              {([7, 30, 90] as const).map((days) => {
                const selected = analyticsDays === days;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setAnalyticsDays(days)}
                    style={[styles.periodButton, selected && styles.periodButtonSelected]}>
                    <Text style={[styles.periodText, selected && styles.periodTextSelected]}>
                      {days} days
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {analyticsQuery.isError ? (
              <View style={styles.inlineError}>
                <Text style={styles.inlineErrorText}>Analytics could not be loaded.</Text>
                <Pressable accessibilityRole="button" onPress={() => { void analyticsQuery.refetch(); }} style={styles.inlineRetry}>
                  <Text style={styles.inlineRetryText}>Retry</Text>
                </Pressable>
              </View>
            ) : null}

            {analyticsData ? (
              <>
                <View style={styles.quickStatsGrid}>
                  <View style={styles.statTile}>
                    <Text style={styles.statVal}>{analyticsData.statistics.today_scans}</Text>
                    <Text style={styles.statLbl}>Today's Scans</Text>
                  </View>
                  <View style={styles.statTile}>
                    <Text style={styles.statVal}>{analyticsData.statistics.unique_visitors_estimate ?? '—'}</Text>
                    <Text style={styles.statLbl}>Unique Visitors</Text>
                  </View>
                  <View style={styles.statTile}>
                    <Text style={styles.statVal}>{linkAnalyticsData?.totalClicks ?? analyticsData.statistics.link_clicks}</Text>
                    <Text style={styles.statLbl}>Link Clicks</Text>
                  </View>
                </View>

                <View style={styles.historyCard}>
                  <Text style={styles.historyTitle}>Scans by Day · Last {analyticsDays} Days</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={[styles.barChartRow, analyticsDays > 7 && { width: analyticsDays * 30 }]}>
                      {analyticsData.dailyScans.map((day) => {
                        const pct = day.scans > 0 ? Math.max(8, Math.round((day.scans / maxDailyScan) * 100)) : 0;
                        return (
                          <View key={day.date} style={[styles.barCol, analyticsDays > 7 && styles.barColWide]}>
                            <Text style={styles.barCount}>{day.scans}</Text>
                            <View style={styles.barTrack}>
                              <View style={[styles.barFill, { height: `${pct}%` }]} />
                            </View>
                            <Text style={styles.barLabel}>{day.day}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>

                <View style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyTitle}>Hourly Scans Today</Text>
                    <Text style={styles.historyCount}>UTC</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={[styles.barChartRow, styles.hourlyChartRow]}>
                      {analyticsData.hourlyScans.map((hour) => {
                        const pct = hour.scans > 0 ? Math.max(8, Math.round((hour.scans / maxHourlyScan) * 100)) : 0;
                        return (
                          <View key={hour.hour} style={styles.hourCol}>
                            <Text style={styles.barCount}>{hour.scans || ''}</Text>
                            <View style={styles.hourBarTrack}>
                              <View style={[styles.barFill, { height: `${pct}%` }]} />
                            </View>
                            <Text style={styles.barLabel}>{hour.hour % 3 === 0 ? hour.label : ''}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              </>
            ) : !analyticsQuery.isError ? (
              <View style={[styles.historyCard, styles.centeredInline]}>
                <ActivityIndicator color="#111827" />
                <Text style={styles.loadingText}>Loading analytics…</Text>
              </View>
            ) : null}

            <View style={styles.historyCard}>
              <Text style={styles.historyTitle}>Link Clicks by Destination</Text>
              {linkAnalyticsQuery.isError ? (
                <View style={styles.inlineError}>
                  <Text style={styles.inlineErrorText}>Link analytics could not be loaded.</Text>
                  <Pressable accessibilityRole="button" onPress={() => { void linkAnalyticsQuery.refetch(); }} style={styles.inlineRetry}>
                    <Text style={styles.inlineRetryText}>Retry</Text>
                  </Pressable>
                </View>
              ) : linkAnalyticsQuery.isLoading ? (
                <ActivityIndicator color="#111827" />
              ) : linkAnalyticsData?.links.length ? (
                linkAnalyticsData.links.map((link) => (
                  <View key={link.id} style={styles.linkAnalyticRow}>
                    <View style={styles.linkAnalyticText}>
                      <Text numberOfLines={1} style={styles.devLabel}>{link.title}</Text>
                      <Text numberOfLines={1} style={styles.analyticsLinkUrl}>{link.url}</Text>
                    </View>
                    <Text style={styles.devVal}>{link.clicks} clicks</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.historyEmpty}>No individual links have click data yet.</Text>
              )}
            </View>

            <View style={styles.historyCard}>
              <Text style={styles.historyTitle}>Audience Insights</Text>
              <Text style={styles.audienceHeading}>Device</Text>
              {analyticsData?.deviceBreakdown.length ? analyticsData.deviceBreakdown.map((item) => (
                <View key={item.label} style={styles.devRow}>
                  <Text style={styles.devLabel}>{item.label}</Text>
                  <Text style={styles.devVal}>{item.count} scans</Text>
                </View>
              )) : <Text style={styles.historyEmpty}>No device data for this period.</Text>}
              <Text style={styles.audienceHeading}>Browser</Text>
              {analyticsData?.browserBreakdown.length ? analyticsData.browserBreakdown.map((item) => (
                <View key={item.label} style={styles.devRow}>
                  <Text style={styles.devLabel}>{item.label}</Text>
                  <Text style={styles.devVal}>{item.count} scans</Text>
                </View>
              )) : <Text style={styles.historyEmpty}>No browser data for this period.</Text>}
              <Text style={styles.historyEmpty}>
                Device and browser categories are approximate. Unique visitor estimates are unavailable for this QR.
              </Text>
            </View>
          </View>
        ) : null}

        {activeTab === 'history' ? (
          <View style={styles.sectionStack}>
          <AppButton
            label="Open full version history"
            trailing="→"
            onPress={() => router.push({ pathname: '/qr-history', params: { id: qr.id } })}
          />
          <View style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>Content Update History</Text>
              <Text style={styles.historyCount}>{contentVersion} versions</Text>
            </View>
            <View style={styles.currentVersionCard}>
              <View style={styles.historyHeader}>
                <Text style={styles.currentVersionLabel}>CURRENT PUBLISHED</Text>
                <Text style={styles.currentVersionType}>Version {contentVersion} · {qr.contentType}</Text>
              </View>
              <Text numberOfLines={2} style={styles.historyBody}>
                {qr.description || qr.destination || qr.title}
              </Text>
            </View>
            {historyQuery.isError ? (
              <View style={styles.inlineError}>
                <Text style={styles.inlineErrorText}>Content history could not be loaded.</Text>
                <Pressable accessibilityRole="button" onPress={() => { void historyQuery.refetch(); }} style={styles.inlineRetry}>
                  <Text style={styles.inlineRetryText}>Retry</Text>
                </Pressable>
              </View>
            ) : historyQuery.isLoading ? (
              <View style={styles.centeredInline}>
                <ActivityIndicator color="#111827" />
                <Text style={styles.loadingText}>Loading content history…</Text>
              </View>
            ) : history.length === 0 ? (
              <Text style={styles.historyEmpty}>
                No previous content updates yet. Updating your offer, link, or PDF keeps the same permanent QR code.
              </Text>
            ) : (
              <View style={styles.historyList}>
                {history.map((entry, index) => (
                  <View key={entry.id} style={styles.historyItem}>
                    <View style={styles.historyMetaRow}>
                      <Text style={styles.historyType}>
                        Version {entry.contentVersion ?? (history.length - index)} · {entry.contentType}
                      </Text>
                      <Text style={styles.historyDate}>
                        {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
                    <Text numberOfLines={2} style={styles.historyBody}>
                      {entry.description || entry.destination || 'Updated content'}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Restore content version ${entry.contentVersion ?? (history.length - index)}`}
                      disabled={restoreMutation.isPending}
                      onPress={() => {
                        const restore = () => restoreMutation.mutate({ qrId: qr.id, versionId: entry.id, expectedVersion: qr.contentVersion ?? contentVersion });
                        if (Platform.OS === 'web') {
                          if (typeof window !== 'undefined' && window.confirm(`Restore version ${entry.contentVersion ?? (history.length - index)}? The current content will remain in history.`)) restore();
                          return;
                        }
                        Alert.alert(
                          'Restore this version?',
                          'The current content will remain in history, and this version will become the new published content.',
                          [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Restore', onPress: restore },
                          ],
                        );
                      }}
                      style={styles.restoreBtn}>
                      <Text style={styles.restoreBtnText}>
                        {restoreMutation.isPending ? 'Restoring…' : 'Restore This Version'}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
          <View style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>Merchant Activity</Text>
              <Text style={styles.historyCount}>{activity.length} events</Text>
            </View>
            {historyQuery.isError ? (
              <Text style={styles.historyEmpty}>Activity could not be loaded.</Text>
            ) : activity.length ? (
              <View style={styles.historyList}>
                {activity.map((entry) => (
                  <View key={entry.id} style={styles.historyItem}>
                    <Text style={styles.historyBody}>{activityDescription(entry.action, entry.metadata)}</Text>
                    <Text style={styles.historyDate}>
                      {new Date(entry.createdAt).toLocaleString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                      })}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.historyEmpty}>QR management actions will appear here.</Text>
            )}
          </View>
          </View>
        ) : null}
      </ScrollView>

      <PrintDecalModal
        visible={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title={qr.title}
        businessName={qr.title}
        fullUrl={fullUrl}
        shortUrl={shortUrl}
      />

      <Modal visible={showRenameModal} animationType="fade" transparent onRequestClose={() => setShowRenameModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rename QR Code</Text>
            <Text style={styles.modalFieldLabel}>QR name</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              accessibilityLabel="QR name"
              placeholder="Enter new QR name"
              maxLength={100}
              returnKeyType="done"
              onSubmitEditing={() => { void handleRenameSubmit(); }}
              style={styles.modalInput}
            />
            <View style={styles.manageRow}>
              <Pressable accessibilityRole="button" onPress={() => setShowRenameModal(false)} style={styles.manageBtn}>
                <Text style={styles.manageBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={renameMutation.isPending || !newName.trim()}
                onPress={() => { void handleRenameSubmit(); }}
                style={[styles.manageBtn, { backgroundColor: '#111827', borderColor: '#111827' }, !newName.trim() && styles.disabledButton]}>
                <Text style={[styles.manageBtnText, { color: '#BEF264' }]}>
                  {renameMutation.isPending ? 'Saving...' : 'Save Name'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <UpgradeSubscriptionModal
        visible={showUpgradeModal}
        planName={limitData?.plan_name || sub?.plan_name || 'Free'}
        qrUsed={limitData?.qr_used ?? sub?.qr_used ?? 1}
        qrLimit={limitData?.qr_limit ?? sub?.qr_limit ?? 1}
        message={limitData?.message || 'Upgrade your subscription plan to duplicate this QR code.'}
        onClose={() => setShowUpgradeModal(false)}
        onSubscribe={() => {
          setShowUpgradeModal(false);
          router.push('/plans');
        }}
      />

      <MerchantBottomBar activeTab="my-qr" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FEE7' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  centeredInline: { minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  loadingTextDark: { color: '#CBD5E1' },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabsBarDark: { backgroundColor: '#1F2937', borderBottomColor: '#475569' },
  tabBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: '#111827' },
  tabBtnDark: { backgroundColor: '#111827' },
  tabBtnActiveDark: { backgroundColor: '#BEF264' },
  tabText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  tabTextDark: { color: '#CBD5E1' },
  tabTextActive: { color: '#BEF264' },
  tabTextActiveDark: { color: '#111827' },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  errorTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, textAlign: 'center' },
  errorTitleDark: { color: '#F9FAFB' },
  errorText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  errorTextDark: { color: '#FCA5A5' },
  quickStatsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 14,
    alignItems: 'center',
    gap: 2,
  },
  statVal: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  statLbl: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  manageRow: { flexDirection: 'row', gap: 10 },
  manageBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageBtnText: { color: '#111827', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  deleteQrBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  deleteQrText: { color: '#DC2626', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  sectionStack: { gap: 14 },
  analyticsHero: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  analyticsEyebrow: { color: '#BEF264', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  analyticsBig: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 34 },
  analyticsSub: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12 },
  analyticsPeriods: { flexDirection: 'row', gap: 8 },
  periodButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodButtonSelected: { backgroundColor: '#BEF264', borderColor: '#111827' },
  periodText: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  periodTextSelected: { color: '#111827' },
  barChartRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: '100%', height: 132, gap: 6 },
  hourlyChartRow: { width: 24 * 28, gap: 4 },
  barCol: { flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  barColWide: { flex: 0, width: 26 },
  hourCol: { width: 24, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  barCount: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 10 },
  barTrack: { width: '70%', flex: 1, backgroundColor: '#E5E7EB', borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  hourBarTrack: { width: 14, flex: 1, backgroundColor: '#E5E7EB', borderRadius: 6, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', backgroundColor: '#84CC16', borderRadius: 6 },
  barLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  devRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  devLabel: { color: '#1E293B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13 },
  devVal: { color: '#059669', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  linkAnalyticRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  linkAnalyticText: { flex: 1, gap: 3 },
  analyticsLinkUrl: { color: '#4B5563', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  inlineError: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 12, gap: 8 },
  inlineErrorText: { color: '#991B1B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  inlineRetry: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 12 },
  inlineRetryText: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, textDecorationLine: 'underline' },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    padding: 16,
    gap: 10,
  },
  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  currentVersionCard: { backgroundColor: '#F7FEE7', borderRadius: 12, borderWidth: 1, borderColor: '#BEF264', padding: 12, gap: 6 },
  currentVersionLabel: { color: '#365314', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, letterSpacing: 0.5 },
  currentVersionType: { color: '#4B5563', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11, textTransform: 'capitalize' },
  historyTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  historyCount: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  historyEmpty: { color: '#64748B', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18 },
  historyList: { gap: 10 },
  historyItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyType: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11, textTransform: 'uppercase' },
  historyDate: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  historyBody: { color: '#1E293B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  restoreBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#F7FEE7',
    borderWidth: 1,
    borderColor: '#BEF264',
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  restoreBtnText: { color: '#047857', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 12 },
  modalTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 16 },
  modalFieldLabel: { color: '#374151', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 13, marginBottom: -6 },
  modalInput: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    color: '#111827',
    fontFamily: 'PlusJakartaSans_500Medium',
  },
  disabledButton: { opacity: 0.5 },
  audienceHeading: { color: '#374151', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 12, marginTop: 4 },
  pressed: { opacity: 0.78 },
});
