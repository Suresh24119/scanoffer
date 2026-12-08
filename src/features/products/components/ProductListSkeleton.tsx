import { StyleSheet, View } from 'react-native';

import { SkeletonPulse, SkeletonShape } from '@/shared/components/skeleton-pulse';

export function ProductListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading products"
      accessibilityState={{ busy: true }}
      style={styles.list}>
      {Array.from({ length: count }, (_, index) => (
        <SkeletonPulse key={index} style={styles.card}>
          <View style={styles.thumbnail} />
          <View style={styles.copy}>
            <View style={styles.titleRow}>
              <SkeletonShape width="62%" height={14} />
              <SkeletonShape width={54} height={20} radius={999} />
            </View>
            <SkeletonShape width="78%" height={11} />
            <SkeletonShape width="44%" height={12} />
            <SkeletonShape width="57%" height={11} />
          </View>
          <View style={styles.trailing} />
        </SkeletonPulse>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: {
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  thumbnail: { width: 64, height: 64, borderRadius: 13, backgroundColor: '#E5E7EB' },
  copy: { flex: 1, gap: 8, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  trailing: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#E5E7EB' },
});
