import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { QrColors } from '@/shared/constants/theme';

type Props = {
  uniqueScans: number | null;
  uniqueRate: string | null;
  conversionRate: string | null;
};

export function AnalyticsStatsRow({ uniqueScans, uniqueRate, conversionRate }: Props) {
  return (
    <View style={styles.statsRow}>
      <View style={styles.statCard}>
        <View style={styles.statIconBox}>
          <SymbolView name={({ ios: 'person.2.fill', android: 'group', web: 'group' } as any)} size={18} tintColor="#00714D" />
        </View>
        <Text style={styles.statLabel}>Estimated Unique Scanners</Text>
        <Text style={styles.statVal}>{uniqueScans === null ? '—' : uniqueScans.toLocaleString()}</Text>
        <Text style={styles.statSub}>{uniqueRate || 'No scan data yet'}</Text>
      </View>

      <View style={styles.statCard}>
        <View style={[styles.statIconBox, styles.statIconBoxBlue]}>
          <SymbolView
            name={({ ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' } as any)}
            size={18}
            tintColor="#00714D"
          />
        </View>
        <Text style={styles.statLabel}>Conversion</Text>
        <Text style={styles.statVal}>{conversionRate || '—'}</Text>
        <Text style={styles.statSub}>{conversionRate ? 'Offer interactions per visit' : 'No scan data yet'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 4,
    boxShadow: '0 2px 6px rgba(11, 28, 48, 0.04)',
  },
  statIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statIconBoxBlue: {
    backgroundColor: '#E0F2FE',
  },
  statLabel: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
  statVal: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
  },
  statSub: {
    color: '#059669',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 11,
  },
});
