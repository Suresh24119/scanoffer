import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { DS, QrColors } from '@/shared/constants/theme';

export type WeeklyBarItem = {
  day: string;
  scans: string;
  height: number;
};

type Props = {
  items: WeeklyBarItem[];
  selectedDay: number;
  onSelectDay: (index: number) => void;
};

export function WeeklyActivityChart({ items, selectedDay, onSelectDay }: Props) {
  const reduceMotion = useReducedMotion();
  const safeSelectedDay = Math.min(selectedDay, Math.max(items.length - 1, 0));
  const current = items[safeSelectedDay];

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(200).duration(260)} style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View style={styles.chartTitleGroup}>
          <Text style={styles.chartTitle}>7-Day Scan Activity</Text>
          <Text style={styles.chartSubtitle}>Daily scans recorded by server</Text>
        </View>
        {current ? (
          <View style={styles.chartTooltip}>
            <Text style={styles.chartTooltipText}>
              {current.day}: {current.scans} scans
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.chart}>
        {items.map((item, index) => {
          const selected = index === safeSelectedDay;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.day}: ${item.scans} scans`}
              accessibilityState={{ selected }}
              key={item.day}
              onPress={() => onSelectDay(index)}
              style={styles.chartColumn}>
              <View style={styles.barArea}>
                <View style={[styles.bar, { height: `${item.height}%` as any }, selected && styles.barActive]} />
              </View>
              <Text style={[styles.dayLabel, selected && styles.dayLabelActive]}>{item.day}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chartCard: {
    // DS §3.1 Standard Card
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  chartHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  chartTitleGroup: { flex: 1, gap: 2 },
  chartTitle: { color: '#0F172A', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '700' },
  chartSubtitle: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 11, lineHeight: 15 },
  chartTooltip: {
    // DS §5.1 Status Badge
    backgroundColor: '#FFF4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  chartTooltipText: {
    color: '#E87722',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chart: { height: 120, flexDirection: 'row', alignItems: 'stretch', gap: 5, paddingTop: 4 },
  chartColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  barArea: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#E2E8F0' },
  barActive: { backgroundColor: DS.orange },
  dayLabel: { color: '#94A3B8', fontFamily: 'PlusJakartaSans_500Medium', fontSize: 10 },
  dayLabelActive: { color: '#162D4A', fontFamily: 'PlusJakartaSans_700Bold', fontWeight: '700' },
});
