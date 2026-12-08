import { StyleSheet, View } from 'react-native';

import { SkeletonPulse, SkeletonShape } from '@/shared/components/skeleton-pulse';

export function CustomerListSkeleton({ darkMode = false, count = 4 }: { darkMode?: boolean; count?: number }) {
  const shapeColor = darkMode ? '#475569' : '#E5E7EB';

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading customers"
      accessibilityState={{ busy: true }}
      style={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonPulse key={index} style={[styles.card, darkMode && styles.cardDark]}>
          <View style={styles.topRow}>
            <View style={styles.copy}>
              <SkeletonShape width="54%" height={14} color={shapeColor} />
              <SkeletonShape width="75%" height={11} color={shapeColor} />
            </View>
            <SkeletonShape width={52} height={22} radius={999} color={shapeColor} />
          </View>
          <SkeletonShape width="82%" height={11} color={shapeColor} />
        </SkeletonPulse>
      ))}
    </View>
  );
}

export function FollowupListSkeleton({ darkMode = false, count = 3 }: { darkMode?: boolean; count?: number }) {
  const shapeColor = darkMode ? '#475569' : '#E5E7EB';

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading follow-ups"
      accessibilityState={{ busy: true }}
      style={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonPulse key={index} style={[styles.card, darkMode && styles.cardDark]}>
          <SkeletonShape width="58%" height={14} color={shapeColor} />
          <SkeletonShape width="80%" height={11} color={shapeColor} />
          <SkeletonShape width={82} height={32} radius={10} color={shapeColor} />
        </SkeletonPulse>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    minHeight: 82,
    justifyContent: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardDark: { backgroundColor: '#1F2937', borderColor: '#475569' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  copy: { flex: 1, gap: 7 },
});
