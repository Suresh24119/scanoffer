import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { QrColors } from '@/shared/constants/theme';

type Props = {
  isDynamic: boolean;
  onChangeMode: (isDynamic: boolean) => void;
};

export function QrModeToggle({ isDynamic, onChangeMode }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <>
      <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(280)} style={styles.toggleRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dynamic QR Mode"
          accessibilityState={{ selected: isDynamic }}
          onPress={() => onChangeMode(true)}
          style={[styles.toggleBtn, isDynamic && styles.toggleBtnActive]}>
          <SymbolView
            name={({ ios: 'bolt.fill', android: 'bolt', web: 'bolt' } as any)}
            size={16}
            tintColor={isDynamic ? QrColors.green : '#64748B'}
          />
          <Text style={[styles.toggleText, isDynamic && styles.toggleTextActive]}>Dynamic QR</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Static QR Mode"
          accessibilityState={{ selected: !isDynamic }}
          onPress={() => onChangeMode(false)}
          style={[styles.toggleBtn, !isDynamic && styles.toggleBtnActive]}>
          <SymbolView
            name={({ ios: 'lock.fill', android: 'lock', web: 'lock' } as any)}
            size={16}
            tintColor={!isDynamic ? QrColors.green : '#64748B'}
          />
          <Text style={[styles.toggleText, !isDynamic && styles.toggleTextActive]}>Static QR</Text>
        </Pressable>
      </Animated.View>

      <View style={styles.infoBanner}>
        <SymbolView
          name={({ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } as any)}
          size={20}
          tintColor="#00714D"
        />
        <Text style={styles.infoText}>
          {isDynamic
            ? 'Editable Anytime: Update destination links & track real-time scans without reprinting.'
            : 'Directly Encoded: Direct link. Cannot be remotely redirected after printing.'}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toggleBtnActive: {
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
  },
  toggleText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
  },
  toggleTextActive: {
    color: QrColors.green,
    fontWeight: '700',
  },
  infoBanner: {
    backgroundColor: '#D1FAE5',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  infoText: {
    flex: 1,
    color: '#065F46',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
});
