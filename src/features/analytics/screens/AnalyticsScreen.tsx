import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { TotalScansHeroCard } from '@/features/analytics/components/TotalScansHeroCard';
import { AnalyticsStatsRow } from '@/features/analytics/components/AnalyticsStatsRow';
import { ScanTrendsChart, type ScanTrendBar } from '@/features/analytics/components/ScanTrendsChart';
import { DeviceBreakdownCard } from '@/features/analytics/components/DeviceBreakdownCard';
import { TopQrCodesCard } from '@/features/analytics/components/TopQrCodesCard';
import { useAnalyticsOverview } from '@/features/analytics/hooks/useAnalytics';
import { generateAnalyticsReport } from '@/features/analytics/services/analyticsApi';
import type { AnalyticsPeriod } from '@/types/analytics';
import { useDashboard } from '@/features/home/hooks/useDashboard';
import { readSessionToken } from '@/services/auth/session';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { MerchantHeader } from '@/shared/components/merchant-header';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

const PERIOD_OPTIONS: Array<{ id: AnalyticsPeriod; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7_days', label: '7 Days' },
  { id: '30_days', label: '30 Days' },
  { id: '90_days', label: '90 Days' },
];

export default function AnalyticsScreen() {
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<AnalyticsPeriod>('7_days');
  const [selectedQrId, setSelectedQrId] = useState<string>('');
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [activeBar, setActiveBar] = useState(6);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    readSessionToken().then((token) => {
      if (!token) {
        router.replace('/login');
      } else {
        setHasToken(true);
      }
    });
  }, []);

  const {
    data: overviewData,
    isLoading: overviewLoading,
    isRefetching: overviewRefetching,
    error: overviewError,
    refetch: refetchOverview,
  } = useAnalyticsOverview(period, { enabled: hasToken === true, qrId: selectedQrId || undefined });

  const {
    data,
    isLoading: dashLoading,
    isRefetching: dashRefetching,
    error: dashError,
    refetch: refetchDashboard,
  } = useDashboard({ enabled: hasToken === true });

  const loading = overviewLoading || dashLoading;
  const refreshing = overviewRefetching || dashRefetching;
  const error = overviewError || dashError;
  const refetch = async () => {
    await Promise.all([refetchOverview(), refetchDashboard()]);
  };

  const overview = overviewData?.data;
  const totalScans = overview?.totalScans ?? data?.metrics?.totalScans ?? 0;
  const uniqueScans = overview?.unique_visitors_estimate ?? null;
  const uniqueRate = uniqueScans !== null && totalScans > 0
    ? `Estimated ${Math.round((uniqueScans / totalScans) * 100)}% of scans`
    : null;
  const visitCount = overview?.conversion_funnel?.visits ?? totalScans;
  const offerInteractions = overview?.offer_interactions;
  const conversionRate = offerInteractions !== undefined && visitCount > 0
    ? `${Math.round((offerInteractions / visitCount) * 100)}%`
    : null;
  const scanGrowth = overview?.comparison?.scan_growth_percentage;
  const growthLabel = scanGrowth === undefined
    ? 'No comparison data'
    : `${scanGrowth >= 0 ? '↗ +' : '↘ '}${scanGrowth}% vs previous period`;
  const dailySeries = overview?.dailyScans;
  const weeklyScans: ScanTrendBar[] = dailySeries?.length
    ? dailySeries.map((item) => ({
        day: item.day || item.date.slice(5),
        scans: item.count,
        height: Math.max(16, Math.min(100, item.count > 0 ? (item.count / 20) * 100 : 18)),
      }))
    : data?.weeklyScans?.length
      ? data.weeklyScans.map((item) => ({
          day: item.day,
          scans: item.scans,
          height: Math.max(16, Math.min(100, item.scans > 0 ? (item.scans / 20) * 100 : 18)),
        }))
      : [
        { day: 'Mon', scans: 0, height: 18 },
        { day: 'Tue', scans: 0, height: 18 },
        { day: 'Wed', scans: 0, height: 18 },
        { day: 'Thu', scans: 0, height: 18 },
        { day: 'Fri', scans: 0, height: 18 },
        { day: 'Sat', scans: 0, height: 18 },
        { day: 'Sun', scans: 0, height: 18 },
      ];

  if (hasToken !== true) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={QrColors.green} />
        <Text style={styles.loadingText}>Checking your session...</Text>
      </View>
    );
  }

  if (loading && !overviewData && !data) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={QrColors.green} />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  if (error && !overviewData && !data) {
    return (
      <View style={styles.page}>
        <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
          <MerchantHeader title="Analytics" />
        </View>
        <View style={[styles.centered, { paddingHorizontal: 24 }]}>
          <Text style={styles.errorStateTitle}>Analytics unavailable</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Retry loading analytics" onPress={() => { void refetch(); }} style={styles.errorBanner}>
            <Text style={styles.errorText}>{extractErrorMessage(error, 'Could not load analytics.')} Tap to retry.</Text>
          </Pressable>
        </View>
        <MerchantBottomBar activeTab="analytics" />
      </View>
    );
  }

  const handleExport = async () => {
    if (overview?.permissions && !overview.permissions.can_export_reports) {
      Toast.show({
        type: 'info',
        text1: 'Business Plan Required',
        text2: 'Upgrade to Business or Enterprise to export CSV/PDF analytics reports.',
      });
      return;
    }
    setExporting(true);
    try {
      const res = await generateAnalyticsReport();
      await Share.share({ title: res.data.filename, message: res.data.csv });
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Export Failed',
        text2: 'Could not generate analytics report right now.',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <View style={styles.page}>
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
        <MerchantHeader
          title="Analytics"
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Export report"
              disabled={exporting}
              onPress={() => { void handleExport(); }}
              style={({ pressed }) => [styles.exportBtn, pressed && styles.pressed]}>
              <SymbolView
                name={({ ios: 'arrow.down.doc', android: 'file_download', web: 'file_download' } as any)}
                size={16}
                tintColor={QrColors.green}
              />
              <Text style={styles.exportText}>{exporting ? 'Exporting…' : 'Export'}</Text>
            </Pressable>
          }
        />

        <View style={styles.periodRow}>
          {PERIOD_OPTIONS.map((p) => {
            const active = period === p.id;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.label} period`}
                accessibilityState={{ selected: active }}
                onPress={() => setPeriod(p.id)}
                style={[styles.periodChip, active && styles.periodChipActive]}>
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {(data?.recentQrCodes?.length ?? 0) > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.qrFilterRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedQrId('')}
              style={[styles.qrFilterChip, !selectedQrId && styles.qrFilterChipActive]}>
              <Text style={[styles.qrFilterText, !selectedQrId && styles.qrFilterTextActive]}>All QR Codes</Text>
            </Pressable>
            {(data?.recentQrCodes ?? []).map((qr) => {
              const active = selectedQrId === qr.id;
              return (
                <Pressable
                  key={qr.id}
                  accessibilityRole="button"
                  onPress={() => setSelectedQrId(qr.id)}
                  style={[styles.qrFilterChip, active && styles.qrFilterChipActive]}>
                  <Text style={[styles.qrFilterText, active && styles.qrFilterTextActive]} numberOfLines={1}>{qr.title}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {loading && !data ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={QrColors.green} />
          <Text style={styles.loadingText}>Loading analytics...</Text>
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={(): void => { void refetch(); }} tintColor={QrColors.green} />}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}>
          {error ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.errorBanner}>
              <Text style={styles.errorText}>
                {extractErrorMessage(error, 'Could not refresh analytics.')} Tap to retry.
              </Text>
            </Pressable>
          ) : null}

          <TotalScansHeroCard
            totalScans={totalScans}
            activeQrCodes={data?.metrics?.activeQrCodes ?? 0}
            growthLabel={growthLabel}
          />

          <AnalyticsStatsRow
            uniqueScans={uniqueScans}
            uniqueRate={uniqueRate}
            conversionRate={conversionRate}
          />

          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Link Clicks</Text>
              <Text style={styles.kpiValue}>{overview?.total_link_clicks ?? 0}</Text>
              <Text style={styles.kpiSub}>{visitCount > 0 ? `${Math.round((overview?.clicks_per_visit ?? 0) * 100)}% per visit` : 'No scan data yet'}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Period Growth</Text>
              <Text style={styles.kpiValue}>{(overview?.comparison?.scan_growth_percentage ?? 0) >= 0 ? `+${overview?.comparison?.scan_growth_percentage ?? 0}%` : `${overview?.comparison?.scan_growth_percentage ?? 0}%`}</Text>
              <Text style={styles.kpiSub}>vs previous ({overview?.comparison?.previous_period_scans ?? 0})</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Offer Clicks</Text>
              <Text style={styles.kpiValue}>{overview?.offer_interactions ?? 0}</Text>
              <Text style={styles.kpiSub}>Claims: {overview?.coupon_claims ?? 0}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Redemptions</Text>
              <Text style={styles.kpiValue}>{overview?.coupon_redemptions ?? 0}</Text>
              <Text style={styles.kpiSub}>Verified in-store</Text>
            </View>
          </View>

          <ScanTrendsChart
            bars={weeklyScans}
            activeBar={activeBar}
            onSelectBar={setActiveBar}
          />

          <DeviceBreakdownCard breakdown={overview?.device_breakdown} />

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Customer Engagement</Text>
            <View style={styles.metricRow}><Text style={styles.metricLabel}>WhatsApp Clicks</Text><Text style={styles.metricCount}>{overview?.engagement?.whatsapp_clicks ?? 0}</Text></View>
            <View style={styles.metricRow}><Text style={styles.metricLabel}>Website Clicks</Text><Text style={styles.metricCount}>{overview?.engagement?.website_clicks ?? 0}</Text></View>
            <View style={styles.metricRow}><Text style={styles.metricLabel}>PDF Downloads</Text><Text style={styles.metricCount}>{overview?.engagement?.pdf_downloads ?? 0}</Text></View>
            <View style={styles.metricRow}><Text style={styles.metricLabel}>Offer Button Clicks</Text><Text style={styles.metricCount}>{overview?.engagement?.offer_clicks ?? 0}</Text></View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Conversion Funnel</Text>
            {[
              { label: 'QR URL Visits', value: overview?.conversion_funnel?.visits ?? totalScans },
              { label: 'Landing Page Views', value: overview?.conversion_funnel?.page_views ?? 0 },
              { label: 'Offer Interactions', value: overview?.conversion_funnel?.offer_interactions ?? 0 },
              { label: 'Coupon Claims', value: overview?.conversion_funnel?.coupon_claims ?? 0 },
              { label: 'Verified Redemptions', value: overview?.conversion_funnel?.redemptions ?? 0 },
            ].map((step) => {
              const base = Math.max(1, overview?.conversion_funnel?.visits ?? totalScans);
              const pct = Math.min(100, Math.round((step.value / base) * 100));
              return (
                <View key={step.label} style={styles.funnelRow}>
                  <View style={styles.metricRow}><Text style={styles.metricLabel}>{step.label}</Text><Text style={styles.metricCount}>{step.value} ({pct}%)</Text></View>
                  <View style={styles.funnelTrack}><View style={[styles.funnelFill, { width: `${Math.max(4, pct)}%` }]} /></View>
                </View>
              );
            })}
          </View>

          <TopQrCodesCard items={data?.recentQrCodes ?? []} />
        </ScrollView>
      )}

      <MerchantBottomBar activeTab="analytics" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: QrColors.page },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: QrColors.muted, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  errorStateTitle: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, textAlign: 'center' },
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0F7',
    gap: 12,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: QrColors.input,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D3E4FE',
  },
  exportText: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  periodRow: {
    flexDirection: 'row',
    backgroundColor: QrColors.input,
    borderRadius: 999,
    padding: 3,
  },
  periodChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodChipActive: {
    backgroundColor: QrColors.green,
  },
  periodText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  periodTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  content: {
    padding: 20,
    gap: 16,
  },
  errorBanner: {
    backgroundColor: '#FFDAD6',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: QrColors.error,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    textAlign: 'center',
  },
  pressed: { opacity: 0.78 },
  qrFilterRow: { gap: 8, paddingTop: 2 },
  qrFilterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: '#F1F5F9', maxWidth: 160 },
  qrFilterChipActive: { backgroundColor: '#111827' },
  qrFilterText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  qrFilterTextActive: { color: '#BEF264' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 4, borderWidth: 1, borderColor: '#EAF0F7' },
  kpiLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  kpiValue: { color: '#111827', fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 20 },
  kpiSub: { color: '#475569', fontFamily: 'PlusJakartaSans_400Regular', fontSize: 11 },
  sectionCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: '#EAF0F7' },
  sectionTitle: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 15 },
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { color: '#374151', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 13 },
  metricCount: { color: '#111827', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 },
  funnelRow: { gap: 5 },
  funnelTrack: { height: 7, borderRadius: 99, backgroundColor: '#F1F5F9', overflow: 'hidden' },
  funnelFill: { height: 7, borderRadius: 99, backgroundColor: '#16A34A' },
});
