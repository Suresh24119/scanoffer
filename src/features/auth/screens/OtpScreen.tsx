import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthNoticeBanner } from '@/features/auth/components/AuthNoticeBanner';
import { OtpDigitInput } from '@/features/auth/components/OtpDigitInput';
import { useSendOtp, useVerifyOtp } from '@/features/auth/hooks/useAuth';
import { saveSessionToken } from '@/services/auth/session';
import { AppButton } from '@/shared/components/app-button';
import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { QrColors } from '@/shared/constants/theme';
import { router, useLocalSearchParams } from '@/shared/utils/navigation';
import { extractErrorMessage } from '@/shared/utils/normalize';

export default function OtpScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    email?: string;
    type?: 'login' | 'signup';
  }>();

  const email = params.email || '';
  const type = params.type === 'signup' ? 'signup' : 'login';
  const reduceMotion = useReducedMotion();

  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(60);
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const verifyInFlight = useRef(false);

  const verifyMutation = useVerifyOtp();
  const sendOtpMutation = useSendOtp();
  const loading = verifyMutation.isPending;
  const resending = sendOtpMutation.isPending;

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => setTimer((t) => t - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleVerify = async (codeToVerify?: string) => {
    const code = (codeToVerify ?? otp).trim();
    if (verifyInFlight.current || loading) return;
    if (!/^[0-9]{6}$/.test(code)) {
      setErrorNotice('Enter all 6 digits of your verification code.');
      return;
    }
    if (!email) {
      setErrorNotice('Open this screen from login or signup to verify your email.');
      router.replace('/login');
      return;
    }

    verifyInFlight.current = true;
    try {
      setErrorNotice('');
      const payload = await verifyMutation.mutateAsync({
        email,
        otp: code,
        type,
      });

      if (payload.token) {
        await saveSessionToken(payload.token);
        router.replace('/home');
      } else {
        router.replace('/login');
      }
    } catch (err) {
      setErrorNotice(extractErrorMessage(err, 'Verification failed. Please check the code and try again.'));
    } finally {
      verifyInFlight.current = false;
    }
  };

  const handleResend = async () => {
    if (timer > 0 || resending || !email) return;
    try {
      setErrorNotice('');
      await sendOtpMutation.mutateAsync({ email, type });
      setTimer(60);
      setNotice('A fresh verification code has been sent to your email.');
    } catch (err) {
      setErrorNotice(extractErrorMessage(err, 'Could not resend code. Try again later.'));
    }
  };

  const handleOtpChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '').slice(0, 6);
    setOtp(cleaned);
    setErrorNotice('');
    if (cleaned.length === 6 && !verifyInFlight.current) {
      void handleVerify(cleaned);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}>
      <ScrollView
        style={styles.page}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 8, 16), paddingBottom: Math.max(insets.bottom + 24, 40) },
        ]}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={styles.backButton}>
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
          <View style={styles.topBrand}>
            <ScanOfferLogo size={28} />
            <Text style={styles.topTitle}>Verification</Text>
          </View>
          <View style={styles.topSpacer} />
        </View>

        <Animated.View
          entering={reduceMotion ? undefined : FadeInDown.duration(300)}
          style={styles.header}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconCircleText}>✉</Text>
          </View>
          <Text style={styles.title}>Check your email</Text>
          <Text style={styles.subtitle}>
            We sent a 6-digit verification code to
          </Text>
          <Text style={styles.emailBadge}>{email || 'your email'}</Text>
        </Animated.View>

        <Animated.View
          entering={reduceMotion ? undefined : FadeInUp.delay(90).duration(320)}
          style={styles.card}>
          <OtpDigitInput value={otp} onChangeText={handleOtpChange} />

          <AuthNoticeBanner error={errorNotice} notice={notice} centered />

          <AppButton
            disabled={loading || otp.length < 6}
            label={loading ? 'Verifying...' : 'Verify Code'}
            trailing="✓"
            onPress={() => handleVerify()}
            containerStyle={styles.verifyButton}
          />

          <View style={styles.resendContainer}>
            {timer > 0 ? (
              <Text style={styles.timerText}>
                Resend code in <Text style={styles.timerBold}>{timer}s</Text>
              </Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                disabled={resending}
                onPress={handleResend}
                style={styles.resendButton}>
                {resending ? (
                  <ActivityIndicator color={QrColors.green} size="small" />
                ) : (
                  <Text style={styles.resendText}>Resend Code</Text>
                )}
              </Pressable>
            )}
          </View>
        </Animated.View>

        <View style={styles.helpBox}>
          <Text style={styles.helpText}>
            Didn&apos;t receive the email? Check your spam folder or request a new code when the timer ends.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: QrColors.page },
  page: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D3E4FE',
  },
  backIcon: { fontSize: 24, color: QrColors.ink, marginTop: -2 },
  topBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topTitle: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 18,
    fontWeight: '700',
  },
  topSpacer: { width: 48 },
  header: { alignItems: 'center', gap: 8, paddingTop: 10 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E1F7EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  iconCircleText: { fontSize: 30, color: QrColors.green },
  title: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    textAlign: 'center',
  },
  emailBadge: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 15,
    backgroundColor: '#E1F7EF',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    gap: 18,
    boxShadow: '0 2px 10px rgba(11, 28, 48, 0.05)',
  },
  verifyButton: {
    minHeight: 54,
    borderRadius: 999,
    marginTop: 6,
  },
  resendContainer: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  timerText: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
  },
  timerBold: {
    fontFamily: 'PlusJakartaSans_700Bold',
    color: QrColors.ink,
  },
  resendButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  resendText: {
    color: QrColors.green,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
  },
  helpBox: {
    paddingHorizontal: 16,
  },
  helpText: {
    color: '#707974',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});
