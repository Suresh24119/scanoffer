import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UpgradeSubscriptionModal } from '@/features/plans/components/UpgradeSubscriptionModal';
import { QrListItemCard } from '@/features/qr/components/QrListItemCard';
import { useQrList, useUpdateQrStatus } from '@/features/qr/hooks/useQr';
import { QrItem } from '@/features/qr/types';
import { checkQrEligibility } from '@/features/plans/services/subscriptionApi';
import type { SubscriptionEligibility } from '@/types/subscription';
import { readSessionToken } from '@/services/auth/session';
import { MerchantBottomBar } from '@/shared/components/merchant-bottom-bar';
import { MerchantHeader } from '@/shared/components/merchant-header';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

type StatusFilter = 'all' | 'active' | 'paused' | 'archived';
type SortOption = 'newest' | 'oldest' | 'most_scanned';

export default function MyQrScreen() {
  const insets = useSafeAreaInsets();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [eligibilityError, setEligibilityError] = useState('');
  const [upgradeModal, setUpgradeModal] = useState<{
    visible: boolean;
    planName: string;
    qrUsed: number;
    qrLimit: number;
    message?: string;
  }>({
    visible: false,
    planName: 'Free',
    qrUsed: 0,
    qrLimit: 1,
  });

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
    data,
    isLoading: loading,
    isRefetching: refreshing,
    error,
    refetch,
  } = useQrList(filter === 'all' ? undefined : { status: filter }, { enabled: hasToken === true });

  const { mutate: toggleStatus, isPending: isToggling, variables: toggleVariables } = useUpdateQrStatus();

  const items = data?.qrCodes || [];
  const summary = data?.summary ?? {
    total: items.length,
    active: items.filter((q) => q.status === 'active').length,
    paused: items.filter((q) => q.status === 'paused').length,
    archived: items.filter((q) => q.isArchived).length,
    totalScans: items.reduce((sum, q) => sum + (Number(q.scans) || 0), 0),
  };

  const subscription = data?.subscription;
  const qrUsed = subscription?.qr_used ?? summary.total;
  const qrLimit = subscription?.qr_limit ?? 1;
  const qrRemaining = subscription?.qr_remaining ?? Math.max(0, qrLimit - qrUsed);
  const planName = subscription?.plan_name ?? 'Free';
  const usageRatio = qrLimit > 0 ? Math.min(1, qrUsed / qrLimit) : 1;

  const filtered = useMemo(() => {
    const base = items.filter((item) => {
      const matchesFilter = filter === 'all'
        ? !item.isArchived
        : filter === 'archived'
          ? Boolean(item.isArchived)
          : !item.isArchived && item.status === filter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'most_scanned') {
        return (Number(b.scans) || 0) - (Number(a.scans) || 0);
      }
      const dateA = new Date(a.createdAt || a.created_at || 0).getTime();
      const dateB = new Date(b.createdAt || b.created_at || 0).getTime();
      return sortBy === 'oldest' ? dateA - dateB : dateB - dateA;
    });
  }, [items, filter, search, sortBy]);

  const handleCreateQrPress = async () => {
    if (checkingEligibility) return;
    setEligibilityError('');
    setCheckingEligibility(true);
    try {
      const res = await checkQrEligibility();
      const eligibility = res.data;
      if (!eligibility) {
        setEligibilityError('Could not check QR availability. Please try again.');
        return;
      }
      if (!eligibility.allowed) {
        setUpgradeModal({
          visible: true,
          planName: eligibility.plan_name || planName,
          qrUsed: eligibility.qr_used,
          qrLimit: eligibility.qr_limit,
          message: eligibility.message ?? undefined,
        });
        return;
      }
      router.push('/create-qr');
    } catch (error) {
      if ((error as any)?.response?.status === 401) return;
      setEligibilityError(extractErrorMessage(error, 'Could not check QR availability. Please try again.'));
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleToggleStatus = useCallback((item: QrItem) => {
    toggleStatus({
      id: item.id,
      status: item.status === 'active' ? 'paused' : 'active',
    });
  }, [toggleStatus]);

  const renderQrItem = useCallback(({ item, index }: { item: QrItem; index: number }) => (
    <QrListItemCard
      item={item}
      index={index}
      onToggleStatus={handleToggleStatus}
      isToggling={isToggling && toggleVariables?.id === item.id}
    />
  ), [handleToggleStatus, isToggling, toggleVariables?.id]);

  if (hasToken !== true) {
    return (
      <View style={[styles.page, styles.centered]}>
        <ActivityIndicator size="large" color={QrColors.green} />
        <Text style={styles.loadingText}>Checking your session...</Text>
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.page}>
        <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
          <MerchantHeader title="My QR Codes" />
        </View>
        <View style={[styles.centered, { paddingHorizontal: 24 }]}>
          <Text style={styles.emptyTitle}>QR codes unavailable</Text>
          <Text style={styles.emptySubtitle}>{extractErrorMessage(error, 'Could not load your QR codes.')}</Text>
          <Pressable accessibilityRole="button" onPress={() => { void refetch(); }} style={styles.emptyActionBtn}>
            <Text style={styles.emptyActionText}>Try again</Text>
          </Pressable>
        </View>
        <MerchantBottomBar activeTab="my-qr" />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top, 14) }]}>
        <MerchantHeader
          title="My QR Codes"
          rightAction={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create QR"
              disabled={checkingEligibility}
              onPress={() => { void handleCreateQrPress(); }}
              style={({ pressed }) => [styles.createIconBtn, pressed && styles.pressed]}>
              <SymbolView name={({ ios: 'plus', android: 'add', web: 'add' } as any)} size={20} tintColor="#FFFFFF" />
            </Pressable>
          }
        />

        <View style={styles.searchBar}>
          <SymbolView name={({ ios: 'magnifyingglass', android: 'search', web: 'search' } as any)} size={18} tintColor="#64748B" />
          <TextInput
            accessibilityLabel="Search QR codes"
            placeholder="Search by QR name, slug, or offer..."
            placeholderTextColor="#707974"
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')} style={styles.clearBtn}>
              <SymbolView name={({ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' } as any)} size={18} tintColor="#94A3B8" />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {([
            { key: 'all', label: `All (${summary.total})` },
            { key: 'active', label: `Active (${summary.active})` },
            { key: 'paused', label: `Inactive (${summary.paused})` },
            { key: 'archived', label: `Archived (${summary.archived ?? 0})` },
          ] as const).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="button"
                accessibilityLabel={`Filter ${tab.label}`}
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(tab.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Sort:</Text>
          {([
            { key: 'newest', label: 'Newest' },
            { key: 'oldest', label: 'Oldest' },
            { key: 'most_scanned', label: 'Most Scanned' },
          ] as const).map((opt) => {
            const active = sortBy === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSortBy(opt.key)}
                style={[styles.sortChip, active && styles.sortChipActive]}>
                <Text style={[styles.sortText, active && styles.sortTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading && items.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={QrColors.green} />
          <Text style={styles.loadingText}>Loading your QR codes...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          initialNumToRender={6}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={40}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={(): void => { void refetch(); }} tintColor={QrColors.green} />}
          contentContainerStyle={[styles.listContent, { paddingBottom: 110 + insets.bottom }]}
          ListHeaderComponent={
            <View style={styles.headerCards}>
              {eligibilityError ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Retry QR availability check. ${eligibilityError}`}
                  onPress={() => { void handleCreateQrPress(); }}
                  style={styles.errorBanner}>
                  <Text style={styles.errorText}>{eligibilityError} Tap to retry.</Text>
                </Pressable>
              ) : null}
              <View style={styles.usageCard}>
                <View style={styles.usageTop}>
                  <View>
                    <Text style={styles.usagePlanLabel}>{planName} Subscription</Text>
                    <Text style={styles.usageCountText}>
                      {qrUsed} / {qrLimit} QR Codes
                    </Text>
                    <Text style={styles.usageSubText}>
                      {qrRemaining > 0
                        ? `${qrRemaining} QR code${qrRemaining === 1 ? '' : 's'} available`
                        : '0 QR codes available'}
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    disabled={checkingEligibility}
                    accessibilityState={{ disabled: checkingEligibility, busy: checkingEligibility }}
                    onPress={() => {
                      if (qrRemaining > 0) {
                        void handleCreateQrPress();
                      } else {
                        router.push('/plans');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.usageCtaBtn,
                      qrRemaining === 0 && styles.usageUpgradeBtn,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={styles.usageCtaText}>
                      {qrRemaining > 0 ? '+ Create New QR' : 'Upgrade Plan'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(usageRatio * 100)}%` },
                      qrRemaining === 0 && styles.progressFull,
                    ]}
                  />
                </View>
              </View>

              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{summary.total}</Text>
                  <Text style={styles.statLabel}>Total QR</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statValue, { color: QrColors.green }]}>{summary.active}</Text>
                  <Text style={styles.statLabel}>Active</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{summary.totalScans}</Text>
                  <Text style={styles.statLabel}>Total Scans</Text>
                </View>
              </View>

              {error ? (
                <Pressable accessibilityRole="button" onPress={() => { void refetch(); }} style={styles.errorBanner}>
                  <Text style={styles.errorText}>
                    {extractErrorMessage(error, 'Could not refresh QR codes.')} Tap to retry.
                  </Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <SymbolView name={({ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' } as any)} size={40} tintColor="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>
                {search ? 'No matching QR codes' : filter === 'archived' ? 'No archived QR codes' : 'No QR codes yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {search
                  ? 'Try clearing your search query'
                  : filter === 'archived'
                    ? 'Archived QR codes will appear here. Their permanent URLs stay reserved.'
                  : 'Create your first dynamic QR code to start tracking scans and offers'}
              </Text>
              {!search && filter !== 'archived' ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={checkingEligibility}
                  onPress={() => { void handleCreateQrPress(); }}
                  style={styles.emptyActionBtn}>
                  <Text style={styles.emptyActionText}>+ Create New QR</Text>
                </Pressable>
              ) : null}
            </View>
          }
          renderItem={renderQrItem}
        />
      )}

      <UpgradeSubscriptionModal
        visible={upgradeModal.visible}
        planName={upgradeModal.planName}
        qrUsed={upgradeModal.qrUsed}
        qrLimit={upgradeModal.qrLimit}
        message={upgradeModal.message}
        onClose={() => setUpgradeModal((prev) => ({ ...prev, visible: false }))}
        onSubscribe={() => {
          setUpgradeModal((prev) => ({ ...prev, visible: false }));
          router.push('/plans');
        }}
      />

      <MerchantBottomBar activeTab="my-qr" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: QrColors.page },
  headerContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0F7',
    gap: 10,
  },
  createIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: QrColors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: QrColors.input,
    borderWidth: 1,
    borderColor: '#D3E4FE',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
  },
  clearBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: QrColors.input,
    borderWidth: 1,
    borderColor: '#D3E4FE',
  },
  filterChipActive: { backgroundColor: QrColors.green, borderColor: QrColors.green },
  filterText: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: '#FFFFFF' },
  sortRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  sortLabel: { color: '#64748B', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, marginRight: 2 },
  sortChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sortChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  sortText: { color: '#475569', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  sortTextActive: { color: '#FFFFFF' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: QrColors.muted, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14 },
  listContent: { padding: 20, gap: 10 },
  headerCards: { gap: 10 },
  usageCard: {
    backgroundColor: '#0B1220',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  usageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  usagePlanLabel: {
    color: '#A3E635',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  usageCountText: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 20,
    marginTop: 2,
  },
  usageSubText: {
    color: '#94A3B8',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    marginTop: 2,
  },
  usageCtaBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  usageUpgradeBtn: {
    backgroundColor: '#84CC16',
  },
  usageCtaText: {
    color: '#0B1220',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#1E293B',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#A3E635',
  },
  progressFull: {
    backgroundColor: '#F59E0B',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 18,
  },
  statLabel: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  errorBanner: { backgroundColor: '#FFDAD6', borderRadius: 12, padding: 12 },
  errorText: { color: QrColors.error, fontFamily: 'PlusJakartaSans_500Medium', fontSize: 12, textAlign: 'center' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: { color: QrColors.ink, fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, fontWeight: '700' },
  emptySubtitle: { color: QrColors.muted, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 13, textAlign: 'center', maxWidth: 280 },
  emptyActionBtn: {
    marginTop: 10,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: QrColors.green,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  emptyActionText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.78 },
});
