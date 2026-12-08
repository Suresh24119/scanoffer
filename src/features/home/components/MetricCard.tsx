import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { AnimatedCount } from '@/features/home/components/AnimatedCount';
import { DS, QrColors } from '@/shared/constants/theme';

type Props = {
  symbol: string;
  androidSymbol: string;
  value: string | number;
  label: string;
};

export function MetricCard({
  symbol,
  androidSymbol,
  value,
  label,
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
      <View style={styles.metricCopy}>
        {typeof value === 'number' ? (
          <AnimatedCount value={value} style={styles.metricValue} />
        ) : (
          <Text style={styles.metricValue}>{value}</Text>
        )}
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  metricCard: {
    // DS §3.3 Metric/Stat Card
    minHeight: 72,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metricCopy: { flex: 1, gap: 2, minWidth: 0 },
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
