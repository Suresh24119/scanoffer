import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { QrColors } from '@/shared/constants/theme';

type DeviceBreakdown = { android: number; ios: number; other: number };

const DEVICE_TYPES = [
  { key: 'android', label: 'Android', iosIcon: 'phone', androidIcon: 'phone_android' },
  { key: 'ios', label: 'iOS', iosIcon: 'apple.logo', androidIcon: 'phone_iphone' },
  { key: 'other', label: 'Other devices', iosIcon: 'desktopcomputer', androidIcon: 'computer' },
] as const;

export function DeviceBreakdownCard({ breakdown }: { breakdown?: DeviceBreakdown | null }) {
  const total = (breakdown?.android ?? 0) + (breakdown?.ios ?? 0) + (breakdown?.other ?? 0);

  return (
    <View style={styles.breakdownCard}>
      <View style={styles.headerRow}>
        <Text style={styles.breakdownTitle}>Device Breakdown</Text>
        <Text style={styles.osShare}>OS Share</Text>
      </View>

      {total === 0 ? (
        <Text style={styles.emptyText}>Device data will appear after your first tracked scans.</Text>
      ) : DEVICE_TYPES.map((device) => {
        const count = breakdown?.[device.key] ?? 0;
        const share = Math.round((count / total) * 100);
        return (
          <View key={device.key} style={styles.deviceGroup}>
            <View style={styles.deviceRow}>
              <View style={styles.deviceLabel}>
                <SymbolView
                  name={({ ios: device.iosIcon, android: device.androidIcon, web: device.androidIcon } as any)}
                  size={16}
                  tintColor="#00714D"
                />
                <Text style={styles.deviceName}>{device.label}</Text>
              </View>
              <Text style={styles.deviceShare}>{count.toLocaleString()} · {share}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${share}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  breakdownCard: {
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
  breakdownTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    fontWeight: '700',
  },
  osShare: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 11,
  },
  emptyText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  deviceGroup: {
    gap: 6,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  deviceLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deviceName: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
  },
  deviceShare: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: QrColors.green,
    borderRadius: 999,
  },
});
