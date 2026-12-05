import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RecentQrSummary } from '@/features/home/types';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';

type Props = {
  items: RecentQrSummary[];
};

export function TopQrCodesCard({ items }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Top Performing QR Codes</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/my-qr')}>
          <Text style={styles.viewAll}>View all</Text>
        </Pressable>
      </View>

      {items.length > 0 ? (
        <View style={styles.list}>
          {items.slice(0, 3).map((item, idx) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/qr-details', params: { id: item.id, title: item.title } })}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={[styles.rankBadge, idx === 0 && styles.rankBadgeTop]}>
                <Text style={[styles.rankText, idx === 0 && styles.rankTextTop]}>#{idx + 1}</Text>
              </View>
              <View style={styles.copy}>
                <Text numberOfLines={1} style={styles.qrTitle}>{item.title}</Text>
                <Text style={styles.qrStatus}>{item.status === 'paused' ? 'Paused' : 'Active campaign'}</Text>
              </View>
              <Text style={styles.scansVal}>{item.scans.toLocaleString()}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>No QR campaigns recorded yet.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 12,
    boxShadow: '0 2px 8px rgba(11, 28, 48, 0.04)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  viewAll: {
    color: QrColors.success,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 12,
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 14,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeTop: {
    backgroundColor: QrColors.green,
  },
  rankText: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
  },
  rankTextTop: {
    color: '#FFFFFF',
  },
  copy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  qrTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  qrStatus: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
  },
  scansVal: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
  },
  emptyText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.78 },
});
