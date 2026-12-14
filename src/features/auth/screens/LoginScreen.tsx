import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginFormCard } from '@/features/auth/components/LoginFormCard';
import { useLoginWithCredentials, useSendOtp } from '@/features/auth/hooks/useAuth';
import { saveSessionToken } from '@/services/auth/session';
import {
  combinePhoneWithCountryCode,
  CountryCodeOption,
  DEFAULT_COUNTRY,
} from '@/shared/components/CountryCodePicker';
import { ScanOfferLogo } from '@/shared/components/scanoffer-logo';
import { ENV } from '@/shared/constants/env';
import { QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage, isValidInternationalPhone } from '@/shared/utils/normalize';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [country, setCountry] = useState<CountryCodeOption>(DEFAULT_COUNTRY);
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(true);
  const notice = '';
  const [errorNotice, setErrorNotice] = useState('');
  const reduceMotion = useReducedMotion();

  const loginMutation = useLoginWithCredentials();
  const sendOtpMutation = useSendOtp();
  const loading = loginMutation.isPending || sendOtpMutation.isPending;

  const openLegalPage = (page: 'terms' | 'privacy-policy') => {
    const apiRoot = ENV.API_BASE_URL.replace(/\/api(\/v1)?\/?$/, '');
    void Linking.openURL(`${apiRoot}/${page}`).catch(() => {
      setErrorNotice(`Could not open the ${page === 'terms' ? 'Terms of Service' : 'Privacy Policy'} page.`);
    });
  };

  const handleContinue = async () => {
    const raw = emailOrPhone.trim();
    if (!raw) {
      setErrorNotice(usePassword ? 'Enter your email address or phone number.' : 'Enter your email address to continue.');
      return;
    }

    if (usePassword) {
      if (!password) {
        setErrorNotice('Enter your password.');
        return;
      }
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw);
      const isPhoneInput = !isEmail && !raw.includes('@') && !/[a-zA-Z]/.test(raw);
      const identifier = isPhoneInput ? combinePhoneWithCountryCode(country.dialCode, raw) : raw;
      if (!isEmail && !isValidInternationalPhone(identifier)) {
        setErrorNotice(`Enter a valid email or phone number for ${country.name} (${country.dialCode}).`);
        return;
      }
      try {
        setErrorNotice('');
        const payload = await loginMutation.mutateAsync({ identifier, password });
        await saveSessionToken(payload.token);
        router.replace('/home');
      } catch (err) {
        setErrorNotice(extractErrorMessage(err, 'Login failed. Check your credentials.'));
      }
      return;
    }

    const email = raw.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorNotice('Enter a valid email address.');
      return;
    }
    try {
      setErrorNotice('');
      await sendOtpMutation.mutateAsync({ email, type: 'login' });
      router.push({
        pathname: '/otp',
        params: {
          email,
          type: 'login',
        },
      });
    } catch (err) {
      setErrorNotice(extractErrorMessage(err, 'Could not send verification code. Check your connection.'));
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}>
      <ScrollView
        style={styles.page}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top + 16, 26), paddingBottom: Math.max(insets.bottom + 24, 34) },
        ]}>
        <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(300)} style={styles.brandHeader}>
          <View style={styles.logoTile}>
            <ScanOfferLogo size={49} />
          </View>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>
            Sign in to manage your dynamic QR offers &amp; live scans
          </Text>
        </Animated.View>

        <LoginFormCard
          emailOrPhone={emailOrPhone}
          country={country}
          password={password}
          usePassword={usePassword}
          loading={loading}
          errorNotice={errorNotice}
          notice={notice}
          onChangeEmailOrPhone={(text) => {
            setEmailOrPhone(text);
            setErrorNotice('');
          }}
          onSelectCountry={(c) => {
            setCountry(c);
            setErrorNotice('');
          }}
          onChangePassword={(text) => {
            setPassword(text);
            setErrorNotice('');
          }}
          onToggleMethod={() => {
            setUsePassword((prev) => !prev);
            setErrorNotice('');
          }}
          onSubmit={handleContinue}
        />

        <View style={styles.separator}>
          <View style={styles.separatorLine} />
          <Text style={styles.separatorText}>OR</Text>
          <View style={styles.separatorLine} />
        </View>

        <View style={styles.accountRow}>
          <Text style={styles.accountText}>New to ScanOffer?</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/signup')} style={styles.accountBtn}>
            <Text style={styles.createAccount}>Create Account</Text>
          </Pressable>
        </View>
        <Text style={styles.legal}>
          By continuing, you agree to our{' '}
          <Text accessibilityRole="link" onPress={() => openLegalPage('terms')} style={styles.legalUnderline}>Terms of Service</Text>
          {' '}and{' '}
          <Text accessibilityRole="link" onPress={() => openLegalPage('privacy-policy')} style={styles.legalUnderline}>Privacy Policy</Text>.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: QrColors.page },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 20,
    gap: 20,
  },
  brandHeader: { alignItems: 'center', gap: 9, paddingBottom: 6 },
  logoTile: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    boxShadow: '0 8px 18px rgba(0, 53, 39, 0.12)',
  },
  title: {
    color: QrColors.ink,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  subtitle: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 320,
    textAlign: 'center',
  },
  separator: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 1 },
  separatorLine: { flex: 1, height: 1, backgroundColor: '#D3E4FE' },
  separatorText: {
    color: QrColors.muted,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    letterSpacing: 1.2,
  },
  accountRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  accountText: { color: QrColors.muted, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 14 },
  accountBtn: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 6 },
  createAccount: { color: '#006C49', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 14, fontWeight: '700' },
  legal: {
    color: '#707974',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  legalUnderline: { textDecorationLine: 'underline', color: QrColors.ink },
});
