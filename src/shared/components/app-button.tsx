import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DS, QrColors } from '@/shared/constants/theme';

type AppButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  trailing?: string;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  trailing,
  disabled = false,
  containerStyle,
}: AppButtonProps) {
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        pressed && styles.pressed,
        disabled && styles.disabled,
        containerStyle,
      ]}>
      <Text style={[styles.label, isPrimary ? styles.primaryLabel : styles.secondaryLabel]}>
        {label}
      </Text>
      {trailing ? <Text style={styles.trailing}>{trailing}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    // DS §7.2 min 44×44
    minHeight: 44,
    // DS §6 Card radius 8
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primary: { backgroundColor: DS.navy },
  secondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: DS.border,
  },
  label: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  primaryLabel: { color: '#FFFFFF' },
  secondaryLabel: { color: DS.navy },
  trailing: {
    color: DS.orange,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    fontWeight: '700',
  },
  // DS §7.1 Icon/Action Press State
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.45 },
});
