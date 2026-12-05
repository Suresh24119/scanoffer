import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { DS, QrColors } from '@/shared/constants/theme';

type Props = {
  symbol: string;
  androidSymbol: string;
  value: string | number;
  label: string;
  badge?: string;
  badgeTone?: 'mint' | 'plain';
};

export function MetricCard({
  symbol,
  androidSymbol,
  value,
  label,
  badge,
  badgeTone = 'plain',
}: Props) {
  return (
    <View style={styles.metricCard}>
      {/* DS §3.3: horizontal row layout, icon box left, text right */}
      <View style={styles.metricIcon}>
        <SymbolView
          name={({ ios: symbol, android: androidSymbol, web: androidSymbol } as any)}
          size={16}
          tintColor={DS.orange}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.metricValue}>{value}</Text>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      {badge ? (
        <View style={[styles.metricBadge, badgeTone === 'mint' && styles.metricBadgeMint]}>
          <View style={styles.statusDot} />
          <Text style={styles.metricBadgeText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  metricCard: {
    // DS §3.3 Metric/Stat Card
    minHeight: 64,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
    minHeight: 32,
  },
  metricIcon: {
    // DS §3.3: 32×32, borderRadius 6
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#FFF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricBadge: {
    // DS §5.1 Status Badge: padH 8, padV 4, radius 6
    minHeight: 22,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF7EE',
  },
  metricBadgeMint: { backgroundColor: '#FFF4EB' },
  metricBadgeText: {
    color: '#10B981',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10,
    fontWeight: '700',
  },
  statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#10B981' },
  metricValue: {
    color: '#162D4A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
    lineHeight: 15,
  },
});
