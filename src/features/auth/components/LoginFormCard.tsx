import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';

import { AppButton } from '@/shared/components/app-button';
import { QrColors } from '@/shared/constants/theme';
import { AuthNoticeBanner } from './AuthNoticeBanner';

type Props = {
  emailOrPhone: string;
  password: string;
  usePassword: boolean;
  loading: boolean;
  errorNotice: string;
  notice: string;
  onChangeEmailOrPhone: (text: string) => void;
  onChangePassword: (text: string) => void;
  onToggleMethod: () => void;
  onSubmit: () => void;
};

export function LoginFormCard({
  emailOrPhone,
  password,
  usePassword,
  loading,
  errorNotice,
  notice,
  onChangeEmailOrPhone,
  onChangePassword,
  onToggleMethod,
  onSubmit,
}: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInUp.delay(90).duration(320)} style={styles.card}>
      <Text style={styles.fieldLabel}>{usePassword ? 'Email or Phone' : 'Email Address'}</Text>
      <View style={styles.inputContainer}>
        <TextInput
          accessibilityLabel={usePassword ? 'Email address or phone number' : 'Email address'}
          autoCapitalize="none"
          autoComplete={usePassword ? 'username' : 'email'}
          autoCorrect={false}
          keyboardType={usePassword ? 'default' : 'email-address'}
          onChangeText={onChangeEmailOrPhone}
          placeholder={usePassword ? 'you@business.com or +91 98765 43210' : 'you@yourbusiness.com'}
          placeholderTextColor="#707974"
          style={styles.textInput}
          value={emailOrPhone}
        />
      </View>

      {usePassword ? (
        <View style={styles.passwordBlock}>
          <Text style={styles.fieldLabel}>Password</Text>
          <View style={styles.inputContainer}>
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete="current-password"
              onChangeText={onChangePassword}
              placeholder="Enter your password"
              placeholderTextColor="#707974"
              secureTextEntry
              style={styles.textInput}
              value={password}
            />
          </View>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={onToggleMethod} style={styles.toggleHitArea}>
        <Text style={styles.toggleMethod}>
          {usePassword ? '← Sign in with email OTP instead' : 'Sign in with password instead →'}
        </Text>
      </Pressable>

      <AuthNoticeBanner error={errorNotice} notice={notice} />

      <AppButton
        disabled={loading}
        label={loading ? 'Processing...' : usePassword ? 'Sign In' : 'Send Email OTP'}
        trailing="→"
        onPress={onSubmit}
        containerStyle={styles.continueButton}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 20,
    gap: 14,
    boxShadow: '0 2px 8px rgba(11, 28, 48, 0.05)',
  },
  fieldLabel: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 4,
  },
  inputContainer: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: QrColors.input,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D3E4FE',
  },
  textInput: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 16,
  },
  passwordBlock: {
    gap: 8,
  },
  toggleHitArea: {
    minHeight: 48,
    justifyContent: 'center',
  },
  toggleMethod: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    paddingLeft: 4,
  },
  continueButton: { minHeight: 56, borderRadius: 999, marginTop: 4 },
});
