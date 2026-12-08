import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { RecentQrSummary } from '@/features/home/types';
import { DS, QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

type Props = {
  items: RecentQrSummary[];
};

export function RecentQrList({ items }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <>
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Recent QR Codes</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="See all QR codes" onPress={() => router.push('/my-qr')} style={styles.seeAllBtn}>
          <Text style={styles.seeAllText}>See all</Text>
        </Pressable>
      </View>

      {items.length > 0 ? (
        <View style={styles.recentList}>
          {items.map((item, index) => {
            const isPaused = item.status === 'paused';
            return (
              <Animated.View
                key={item.id || item.title + index}
                entering={reduceMotion || index >= 4
                  ? undefined
                  : FadeInUp.delay(250 + index * 55).duration(250)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open QR details for ${item.title}`}
                  onPress={() => router.push({ pathname: '/qr-details', params: { id: item.id, title: item.title } })}
                  style={({ pressed }) => [styles.recentRow, pressed && styles.pressed]}>
                  <View style={styles.recentIcon}>
                    <SymbolView
                      name={({ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' } as any)}
                      size={23}
                      tintColor={QrColors.green}
                    />
                  </View>
                  <View style={styles.recentCopy}>
                    <Text numberOfLines={1} style={styles.recentTitle}>{item.title}</Text>
                    <Text style={styles.recentScans}>{`${item.scans} scans`}</Text>
                  </View>
                  <View style={[styles.activePill, isPaused && styles.pausedPill]}>
                    <View style={[styles.statusDot, isPaused && styles.pausedDot]} />
                    <Text style={[styles.activeText, isPaused && styles.pausedText]}>
                      {isPaused ? 'Paused' : 'Active'}
                    </Text>
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <SymbolView
            name={({ ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' } as any)}
            size={36}
            tintColor="#9AA7A2"
          />
          <Text style={styles.emptyTitle}>No QR codes yet</Text>
          <Text style={styles.emptySubtitle}>
            Tap &quot;+ Create New QR Code&quot; to generate your first live QR code.
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // DS §8.2 Section Header
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  sectionTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '700' },
  seeAllBtn: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  seeAllText: { color: '#E87722', fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12 },
  // DS §2.3 item gap = 5px
  recentList: { gap: 8 },
  // DS §3.2 Compact Card
  recentRow: {
    minHeight: 64,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  recentIcon: {
    // DS §5.3 Standard Avatar 38×38
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(232, 119, 34, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentCopy: { flex: 1, gap: 2, minWidth: 0 },
  // DS §4 Body/Customer Label
  recentTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, fontWeight: '700' },
  // DS §4 Supporting/Sub-label
  recentScans: { color: '#64748B', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11 },
  // DS §5.1 Status Badge
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF7EE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pausedPill: { backgroundColor: '#F1F5F9' },
  statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#10B981' },
  pausedDot: { backgroundColor: '#94A3B8' },
  // DS §4 Micro Tag/Badge Text
  activeText: { color: '#065F46', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, fontWeight: '700' },
  pausedText: { color: '#64748B' },
  // DS §3.1 Standard Card for empty state
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 12,
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14 },
  emptySubtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 280,
  },
  pressed: { opacity: 0.94 },
});
