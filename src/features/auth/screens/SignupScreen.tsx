import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInLeft,
  FadeInRight,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthNoticeBanner } from '@/features/auth/components/AuthNoticeBanner';
import { CategorySelector } from '@/features/auth/components/CategorySelector';
import { SignupProgressCard } from '@/features/auth/components/SignupProgressCard';
import { SignupReviewCard } from '@/features/auth/components/SignupReviewCard';
import { useRequestSignup } from '@/features/auth/hooks/useAuth';
import { AppButton } from '@/shared/components/app-button';
import { AppHeader } from '@/shared/components/app-header';
import {
  combinePhoneWithCountryCode,
  CountryCodeOption,
  CountryPhoneInput,
  DEFAULT_COUNTRY,
} from '@/shared/components/CountryCodePicker';
import { FormField } from '@/shared/components/form-field';
import { DS, QrColors } from '@/shared/constants/theme';
import { router } from '@/shared/utils/navigation';
import { extractErrorMessage, isValidInternationalPhone } from '@/shared/utils/normalize';

const CATEGORIES = [
  'Cafe & Restaurant',
  'Retail Shop',
  'Salon & Spa',
  'Healthcare',
  'Services',
] as const;

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  // Current step: 1 (Account), 2 (Store Identity), 3 (Review & Confirm)
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');

  // Step 1: Personal Details
  const [name, setName] = useState('');
  const [country, setCountry] = useState<CountryCodeOption>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Step 2: Store Identity
  const [business, setBusiness] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);

  // Messages & Mutations
  const [errorNotice, setErrorNotice] = useState('');
  const notice = '';

  const signupRequestMutation = useRequestSignup();
  const loading = signupRequestMutation.isPending;

  // Validation for Step 1
  const validateStep1 = (): boolean => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = combinePhoneWithCountryCode(country.dialCode, phone);

    if (!cleanName || cleanName.length < 2) {
      setErrorNotice('Please enter your full name (at least 2 characters).');
      return false;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorNotice('Please enter a valid business email address.');
      return false;
    }
    if (!isValidInternationalPhone(cleanPhone)) {
      setErrorNotice(`Enter a valid phone number for ${country.name} (${country.dialCode}).`);
      return false;
    }
    if (password.length < 8) {
      setErrorNotice('Please create a password of at least 8 characters.');
      return false;
    }

    setErrorNotice('');
    return true;
  };

  // Validation for Step 2
  const validateStep2 = (): boolean => {
    const cleanBusiness = business.trim();
    if (!cleanBusiness || cleanBusiness.length < 2) {
      setErrorNotice('Please enter your business or outlet name.');
      return false;
    }

    setErrorNotice('');
    return true;
  };

  // Step Navigation Handlers
  const handleNextStep = () => {
    if (step === 1) {
      if (validateStep1()) {
        setDirection('forward');
        setStep(2);
      }
    } else if (step === 2) {
      if (validateStep2()) {
        setDirection('forward');
        setStep(3);
      }
    }
  };

  const handlePrevStep = () => {
    setErrorNotice('');
    setDirection('backward');
    if (step === 3) {
      setStep(2);
    } else if (step === 2) {
      setStep(1);
    } else {
      router.back();
    }
  };

  const handleSelectStep = (targetStep: 1 | 2 | 3) => {
    if (targetStep === step) return;
    if (targetStep < step) {
      setErrorNotice('');
      setDirection('backward');
      setStep(targetStep);
    } else if (targetStep === 2 && validateStep1()) {
      setDirection('forward');
      setStep(2);
    } else if (targetStep === 3 && validateStep1() && validateStep2()) {
      setDirection('forward');
      setStep(3);
    }
  };

  // Step 3: Final Submission
  const handleFinalSubmit = async () => {
    if (!validateStep1() || !validateStep2()) {
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
      setErrorNotice('');
      await signupRequestMutation.mutateAsync({
        fullName: name.trim(),
        phone: combinePhoneWithCountryCode(country.dialCode, phone),
        email: cleanEmail,
        password,
        businessName: business.trim(),
        category,
        location: location.trim(),
      });
      router.push({
        pathname: '/otp',
        params: { email: cleanEmail, type: 'signup' },
      });
    } catch (err) {
      setErrorNotice(
        extractErrorMessage(
          err,
          'Could not send the verification code. Please check your connection and try again.'
        )
      );
    }
  };

  const transitionAnimation = reduceMotion
    ? undefined
    : direction === 'forward'
      ? FadeInRight.duration(280)
      : FadeInLeft.duration(280);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.page}>
      {/* ── Standardized Header ── */}
      <AppHeader
        title="Create Account"
        showBack
        rightAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => router.push('/login')}
            style={({ pressed }) => [styles.signInHeaderBtn, pressed && styles.pressed]}>
            <Text style={styles.signInHeaderText}>Sign in</Text>
          </Pressable>
        }
      />

      <ScrollView
        style={styles.page}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom + 24, 36),
          },
        ]}>
        {/* ── 3-Step Progress Tracker ── */}
        <SignupProgressCard currentStep={step} onSelectStep={handleSelectStep} />

        {/* ── Step 1: Personal Details ── */}
        {step === 1 ? (
          <Animated.View
            key="step1"
            entering={transitionAnimation}
            style={styles.card}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>1</Text>
              </View>
              <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>Personal details</Text>
                <Text style={styles.sectionSubtitle}>
                  Create your merchant account with an email and password
                </Text>
              </View>
            </View>

            <FormField
              label="Full name *"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setErrorNotice('');
              }}
              placeholder="e.g. Alex Morgan"
              inputProps={{ autoCapitalize: 'words' }}
            />

            <FormField
              label="Business email *"
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrorNotice('');
              }}
              placeholder="alex@yourbusiness.com"
              inputProps={{
                autoCapitalize: 'none',
                keyboardType: 'email-address',
              }}
            />

            <CountryPhoneInput
              label="Mobile number *"
              country={country}
              onSelectCountry={(c) => {
                setCountry(c);
                setErrorNotice('');
              }}
              value={phone}
              onChangeText={(t) => {
                setPhone(t);
                setErrorNotice('');
              }}
              placeholder="98765 43210"
            />

            <FormField
              label="Password (min 8 chars) *"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setErrorNotice('');
              }}
              placeholder="Create a strong password"
              inputProps={{ secureTextEntry: true, autoCapitalize: 'none' }}
            />
          </Animated.View>
        ) : null}

        {/* ── Step 2: Store Identity ── */}
        {step === 2 ? (
          <Animated.View
            key="step2"
            entering={transitionAnimation}
            style={styles.card}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, styles.storeIcon]}>
                <Text style={styles.sectionIconText}>2</Text>
              </View>
              <View style={styles.sectionCopy}>
                <Text style={styles.sectionTitle}>Store identity</Text>
                <Text style={styles.sectionSubtitle}>
                  Shown on your customer QR landing pages
                </Text>
              </View>
            </View>

            <FormField
              label="Business / outlet name *"
              value={business}
              onChangeText={(t) => {
                setBusiness(t);
                setErrorNotice('');
              }}
              placeholder="e.g. Brew & Bite Cafe"
              inputProps={{ autoCapitalize: 'words' }}
            />

            <CategorySelector
              categories={CATEGORIES}
              selectedCategory={category}
              onSelect={setCategory}
            />

            <FormField
              label="Outlet location / area"
              value={location}
              onChangeText={(t) => {
                setLocation(t);
                setErrorNotice('');
              }}
              placeholder="e.g. Downtown Mall, 2nd Floor"
            />
          </Animated.View>
        ) : null}

        {/* ── Step 3: Review & Confirm ── */}
        {step === 3 ? (
          <Animated.View
            key="step3"
            entering={transitionAnimation}
            style={styles.reviewWrapper}>
            <SignupReviewCard
              name={name}
              email={email}
              phone={phone}
              business={business}
              category={category}
              location={location}
              onEditStep1={() => handleSelectStep(1)}
              onEditStep2={() => handleSelectStep(2)}
            />
          </Animated.View>
        ) : null}

        {/* ── Notification Banner ── */}
        <AuthNoticeBanner error={errorNotice} notice={notice} />

        {/* ── Navigation Actions ── */}
        <View style={styles.actionsGroup}>
          {step === 1 ? (
            <AppButton
              label="Next: Store Identity"
              trailing="→"
              onPress={handleNextStep}
            />
          ) : step === 2 ? (
            <View style={styles.dualActionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to account details"
                onPress={handlePrevStep}
                style={({ pressed }) => [
                  styles.prevButton,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.prevButtonText}>← Back</Text>
              </Pressable>
              <View style={styles.primaryActionWrap}>
                <AppButton
                  label="Next: Review"
                  trailing="→"
                  onPress={handleNextStep}
                />
              </View>
            </View>
          ) : (
            <View style={styles.dualActionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to store identity"
                onPress={handlePrevStep}
                style={({ pressed }) => [
                  styles.prevButton,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.prevButtonText}>← Back</Text>
              </Pressable>
              <View style={styles.primaryActionWrap}>
                <AppButton
                  disabled={loading}
                  label={loading ? 'Sending code...' : 'Continue to Email Verification'}
                  trailing="→"
                  onPress={handleFinalSubmit}
                />
              </View>
            </View>
          )}
        </View>

        {/* ── Bottom Link ── */}
        <View style={styles.loginRow}>
          <Text style={styles.loginPrompt}>Already have an account?</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/login')}
            style={styles.loginBtn}>
            <Text style={styles.loginLink}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  signInHeaderBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  signInHeaderText: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DDE7ED',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  reviewWrapper: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  sectionIcon: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeIcon: {
    backgroundColor: '#FFF4EB',
    borderColor: '#FED7AA',
  },
  sectionIconText: {
    color: DS.navy,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionCopy: {
    flex: 1,
  },
  sectionTitle: {
    color: '#0F172A',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 14,
    fontWeight: '700',
  },
  sectionSubtitle: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 11,
  },
  actionsGroup: {
    marginTop: 4,
  },
  dualActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prevButton: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE7ED',
    borderRadius: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prevButtonText: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
  },
  primaryActionWrap: {
    flex: 1,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingTop: 6,
  },
  loginPrompt: {
    color: '#64748B',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
  },
  loginBtn: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  loginLink: {
    color: DS.orange,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
