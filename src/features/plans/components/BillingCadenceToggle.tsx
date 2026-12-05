import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { BillingCadence } from '@/features/plans/types';
import { QrColors } from '@/shared/constants/theme';

type Props = {
  cadence: BillingCadence;
  onChange: (cadence: BillingCadence) => void;
};

export function BillingCadenceToggle({ cadence, onChange }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(260)} style={styles.toggleRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Monthly billing"
        accessibilityState={{ selected: cadence === 'monthly' }}
        onPress={() => onChange('monthly')}
        style={[styles.toggleBtn, cadence === 'monthly' && styles.toggleBtnActive]}>
        <Text style={[styles.toggleText, cadence === 'monthly' && styles.toggleTextActive]}>Monthly</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Yearly billing (Save 20%)"
        accessibilityState={{ selected: cadence === 'yearly' }}
        onPress={() => onChange('yearly')}
        style={[styles.toggleBtn, cadence === 'yearly' && styles.toggleBtnActive]}>
        <Text style={[styles.toggleText, cadence === 'yearly' && styles.toggleTextActive]}>
          Yearly <Text style={styles.saveBadge}>Save 20%</Text>
        </Text>
      </Pressable>
    </Animated.View>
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
    minHeight: 44,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtnActive: {
    backgroundColor: QrColors.green,
  },
  toggleText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  saveBadge: {
    fontSize: 10,
    color: QrColors.accent,
  },
});
