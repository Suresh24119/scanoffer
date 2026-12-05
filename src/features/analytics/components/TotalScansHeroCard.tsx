import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { DS } from '@/shared/constants/theme';

type Props = {
  totalScans: number;
  activeQrCodes: number;
  growthLabel?: string;
};

export function TotalScansHeroCard({
  totalScans,
  activeQrCodes,
  growthLabel = '↗ +24.8% vs last week',
}: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(280)} style={styles.darkCard}>
      <View style={styles.darkCardTop}>
        <View style={styles.darkCardCopy}>
          <Text style={styles.darkCardLabel}>TOTAL SCANS</Text>
          <Text style={styles.darkCardValue}>{totalScans.toLocaleString()}</Text>
        </View>
        <View style={styles.qrBadgeCircle}>
          <SymbolView
            name={({ ios: 'qrcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' } as any)}
            size={24}
            tintColor="rgba(255,255,255,0.90)"
          />
        </View>
      </View>

      {/* DS §3.4 rgba(255,255,255,0.1) divider line */}
      <View style={styles.dividerLine} />

      <View style={styles.growthPill}>
        <Text style={styles.growthText}>{growthLabel}</Text>
      </View>
      <Text style={styles.darkCardSub}>
        Across {activeQrCodes} active dynamic campaigns
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // DS §3.4 Hero/Accent Card: navy bg, radius 8, padH 10, padV 18, minH 146
  darkCard: {
    backgroundColor: '#162D4A',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 18,
    minHeight: 146,
    gap: 8,
  },
  darkCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  darkCardCopy: { gap: 4 },
  darkCardLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
    letterSpacing: 0.8,
  },
  darkCardValue: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 34,
    fontWeight: '800',
  },
  // DS §3.4 Accent chip: rgba(255,255,255,0.14) bg
  qrBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // DS §3.4: rgba(255,255,255,0.1) divider line
  dividerLine: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    marginVertical: 2,
  },
  growthPill: {
    alignSelf: 'flex-start',
    // DS §5.1: padH 8, padV 4, radius 6
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  growthText: {
    color: 'rgba(255,255,255,0.90)',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 10.5,
  },
  darkCardSub: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
  },
});
