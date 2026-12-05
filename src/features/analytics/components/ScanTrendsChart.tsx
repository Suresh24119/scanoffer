import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { QrColors } from '@/shared/constants/theme';

export type ScanTrendBar = {
  day: string;
  scans: number;
  height: number;
};

type Props = {
  bars: ScanTrendBar[];
  activeBar: number;
  onSelectBar: (index: number) => void;
};

export function ScanTrendsChart({ bars, activeBar, onSelectBar }: Props) {
  const reduceMotion = useReducedMotion();
  const safeIndex = Math.min(activeBar, Math.max(bars.length - 1, 0));
  const currentItem = bars[safeIndex];

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(80).duration(280)} style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.chartTitle}>Scan Trends</Text>
          <Text style={styles.chartSub}>Real-time activity over the period</Text>
        </View>
        {currentItem ? (
          <View style={styles.chartTooltip}>
            <Text style={styles.chartTooltipText}>
              {currentItem.day}: {currentItem.scans} scans
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.chartColumns}>
        {bars.map((item, idx) => {
          const isSelected = idx === safeIndex;
          return (
            <Pressable
              key={item.day}
              accessibilityRole="button"
              accessibilityLabel={`${item.day}: ${item.scans} scans`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectBar(idx)}
              style={styles.col}>
              <View style={styles.barWrap}>
                <View style={[styles.bar, { height: `${item.height}%` }, isSelected && styles.barSelected]} />
              </View>
              <Text style={[styles.colDay, isSelected && styles.colDayActive]}>{item.day}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 16,
    boxShadow: '0 2px 8px rgba(11, 28, 48, 0.04)',
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  chartSub: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
  },
  chartTooltip: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  chartTooltipText: {
    color: '#065F46',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 11,
  },
  chartColumns: {
    height: 140,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    paddingTop: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  barWrap: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    backgroundColor: '#CBD5E1',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  barSelected: {
    backgroundColor: QrColors.green,
  },
  colDay: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  colDayActive: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
});
