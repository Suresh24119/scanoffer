import {
  ActivityIndicator,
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
  loading?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  trailing,
  disabled = false,
  loading = false,
  containerStyle,
}: AppButtonProps) {
  const isPrimary = variant === 'primary';
  const isUnavailable = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isUnavailable, busy: loading }}
      disabled={isUnavailable}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        pressed && styles.pressed,
        isUnavailable && styles.disabled,
        containerStyle,
      ]}>
      {loading ? <ActivityIndicator size="small" color={isPrimary ? '#FFFFFF' : DS.navy} /> : null}
      <Text style={[styles.label, isPrimary ? styles.primaryLabel : styles.secondaryLabel]}>
        {label}
      </Text>
      {trailing && !loading ? <Text style={styles.trailing}>{trailing}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 12,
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
