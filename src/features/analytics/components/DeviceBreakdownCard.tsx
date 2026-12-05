import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { QrColors } from '@/shared/constants/theme';

type DeviceItem = {
  label: string;
  share: number;
  iosIcon: string;
  androidIcon: string;
};

const DEVICES: DeviceItem[] = [
  { label: 'Android Devices', share: 64, iosIcon: 'phone', androidIcon: 'phone_android' },
  { label: 'iOS Devices', share: 34, iosIcon: 'apple.logo', androidIcon: 'phone_iphone' },
  { label: 'Desktop', share: 2, iosIcon: 'desktopcomputer', androidIcon: 'computer' },
];

export function DeviceBreakdownCard() {
  return (
    <View style={styles.breakdownCard}>
      <View style={styles.headerRow}>
        <Text style={styles.breakdownTitle}>Device Breakdown</Text>
        <Text style={styles.osShare}>OS Share</Text>
      </View>

      {DEVICES.map((device) => (
        <View key={device.label} style={styles.deviceGroup}>
          <View style={styles.deviceRow}>
            <View style={styles.deviceLabel}>
              <SymbolView
                name={({ ios: device.iosIcon, android: device.androidIcon, web: device.androidIcon } as any)}
                size={16}
                tintColor="#00714D"
              />
              <Text style={styles.deviceName}>{device.label}</Text>
            </View>
            <Text style={styles.deviceShare}>{device.share}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${device.share}%` }]} />
          </View>
        </View>
      ))}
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
